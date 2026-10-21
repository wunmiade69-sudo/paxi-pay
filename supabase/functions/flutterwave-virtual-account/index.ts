import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";
import { configured, getAccessToken, flutterwaveMode, requestJson, safeProviderMessage, majorAmountToMinor } from "./_shared/flutterwave.ts";
import { decryptText } from "./_shared/paxiCrypto.ts";
import { corsHeaders, corsJson } from "./_shared/cors.ts";

function isUuid(v: unknown) { return typeof v === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(v); }
function nameParts(full: string) { const parts = full.trim().replace(/\s+/g, " ").split(" ").filter(Boolean); return { first: parts[0] || "PAXI", last: parts.slice(1).join(" ") || "Customer" }; }
function safeNarration(name: string) { return name.replace(/[^A-Za-z0-9 .&'_-]/g, " ").replace(/\s+/g, " ").trim().slice(0, 120) || "PAXI Customer"; }
async function authenticatedClient(req: Request, url: string, pub: string) {
  const authorization = req.headers.get("Authorization");
  if (!authorization?.startsWith("Bearer ")) return null;
  const client = createClient(url, pub, { auth: { persistSession: false, autoRefreshToken: false }, global: { headers: { Authorization: authorization } } });
  const { data, error } = await client.auth.getUser();
  if (error || !data.user?.id) return null;
  return { client, user: data.user, authorization };
}
async function getOrCreateCustomer(svc: ReturnType<typeof createClient>, user: any, profile: any, token: string) {
    const existing = await svc.from("paxi_provider_customers").select("provider_customer_id").eq("user_id", user.id).eq("provider", "flutterwave").maybeSingle();
    if (existing.data?.provider_customer_id) return String(existing.data.provider_customer_id);
    const email = String(user.email || "").trim();
    if (!email || !user.email_confirmed_at) throw new Error("Verify your email before requesting a receiving account");
    const legalName=String(profile.name||"").trim().replace(/\s+/g," ");
    if(legalName.split(" ").filter(Boolean).length<2)throw new Error("Your approved identity record needs your full legal name before account assignment");
    const parts = nameParts(legalName);
    const idem = `paxi-customer-${user.id.replace(/-/g, "")}`;
    const rawPhone = String(user.phone || "").replace(/\D/g, "");
    const localPhone = rawPhone.startsWith("234") ? rawPhone.slice(3) : rawPhone.replace(/^0/, "");
    const phone = localPhone && /^\d{7,15}$/.test(localPhone) ? { country_code: "234", number: localPhone } : undefined;
    const payload: any = { name: { first: parts.first, last: parts.last }, email, ...(phone ? { phone } : {}) };
    const created = await requestJson("/customers", token, { method: "POST", body: JSON.stringify(payload) }, idem);
    let providerCustomerId = String(created.body?.data?.id ?? created.body?.data?.customer_id ?? "").trim();
    if ((created.response.status === 409 || created.body?.status === "error") && !providerCustomerId) {
        const listed = await requestJson("/customers?page=1&size=50", token, { method: "GET" });
        const rows = Array.isArray(listed.body?.data) ? listed.body.data : [];
        const match = rows.find((row: any) => String(row?.email || "").trim().toLowerCase() === email.toLowerCase());
        providerCustomerId = String(match?.id ?? match?.customer_id ?? "").trim();
    }
    if (!created.response.ok && !providerCustomerId) {
        const detail = String(created.body?.message || created.body?.error?.message || "").trim();
        const validation = Array.isArray(created.body?.validation_errors) ? created.body.validation_errors.map((x: any) => String(x?.field_name || "") + ": " + String(x?.message || "")).filter(Boolean).join("; ") : "";
        throw new Error((validation || detail || `Flutterwave customer creation failed (HTTP ${created.response.status})`).slice(0, 180));
    }
    if (!providerCustomerId) throw new Error("Flutterwave customer creation returned no customer ID");
    const upsert = await svc.from("paxi_provider_customers").upsert({ user_id: user.id, provider: "flutterwave", provider_customer_id: providerCustomerId, email, metadata: { source: "release10.0" }, updated_at: new Date().toISOString() }, { onConflict: "user_id,provider" });
    if (upsert.error) {
        const winner = await svc.from("paxi_provider_customers").select("provider_customer_id").eq("user_id", user.id).eq("provider", "flutterwave").maybeSingle();
        if (winner.data?.provider_customer_id) return String(winner.data.provider_customer_id);
        throw new Error("Flutterwave customer mapping could not be saved");
    }
    return providerCustomerId;
}
async function getKycSecret(svc: ReturnType<typeof createClient>, userId: string) { const { data: submission, error } = await svc.from("kyc_submissions").select("id,id_type,legal_name,status,identity_check_status,kyc_verification_method").eq("user_id", userId).eq("status", "approved").eq("identity_check_status", "verified").eq("kyc_verification_method", "manual_review").order("created_at", { ascending: false }).limit(1).maybeSingle(); if (error || !submission) throw new Error("Complete an approved KYC verification before creating a personal bank account"); const { data: secret, error: secretError } = await svc.from("paxi_kyc_identity_secrets").select("ciphertext,iv,id_type,key_version,encryption_context").eq("submission_id", submission.id).maybeSingle(); if (secretError || !secret || String(secret.id_type)!==String(submission.id_type)) throw new Error("Your approved KYC record needs to be refreshed before bank-account provisioning"); const keyResult = await svc.rpc("paxi_get_kyc_encryption_key"); const key = String(keyResult.data || "").trim(); if (keyResult.error || !key) throw new Error("KYC provisioning security is not configured"); const idNumber = await decryptText(String(secret.ciphertext), String(secret.iv), key, String(secret.encryption_context || `paxi-kyc:${submission.id}:${submission.id_type}`)); if (!/^\d{11}$/.test(idNumber)) throw new Error("Stored KYC identity data is invalid"); return { id: submission.id, idType: String(submission.id_type), idNumber, legalName: String(submission.legal_name || "PAXI Customer") }; }
async function fetchVirtualAccount(token: string, provisioning: any): Promise<any | null> {
  if (provisioning?.provider_account_id) {
    const byId = await requestJson(`/virtual-accounts/${encodeURIComponent(String(provisioning.provider_account_id))}`, token, { method: "GET" });
    if (byId.response.ok && byId.body?.status === "success" && byId.body?.data
      && String(byId.body.data.reference ?? "") === String(provisioning.reference)
      && String(byId.body.data.customer_id ?? byId.body.data.customer?.id ?? "") === String(provisioning.provider_customer_id)) return byId.body.data;
  }
  const byRef = await requestJson(`/virtual-accounts?reference=${encodeURIComponent(String(provisioning.reference))}&page=1&size=20`, token, { method: "GET" });
  const rows = Array.isArray(byRef.body?.data) ? byRef.body.data : [];
  return rows.find((row: any) => String(row?.reference ?? "") === String(provisioning.reference) && String(row?.customer_id ?? row?.customer?.id ?? "") === String(provisioning.provider_customer_id)) ?? null;
}
async function persistVirtualAccount(svc: ReturnType<typeof createClient>, userId: string, provisioning: any, account: any, profile: any) {
  const providerAccountId = String(account?.id ?? account?.virtual_account_id ?? "").trim();
  const accountNumber = String(account?.account_number ?? account?.accountNumber ?? "").replace(/\s+/g, "");
  const bankName = String(account?.account_bank_name ?? account?.bank_name ?? account?.bank?.name ?? "Flutterwave").trim().slice(0, 160);
  const accountName = String(account?.account_name ?? account?.narration ?? profile.name ?? "PAXI Customer").trim().slice(0, 200);
  const currency = String(account?.currency ?? "NGN").toUpperCase();
  if (String(account?.reference ?? "") !== String(provisioning.reference)
      || String(account?.customer_id ?? account?.customer?.id ?? "") !== String(provisioning.provider_customer_id)
      || String(account?.account_type ?? "").toLowerCase() !== "static"
      || !["active", "enabled"].includes(String(account?.status ?? "").toLowerCase())) throw new Error("Flutterwave account ownership or active permanent-account status could not be verified");
  if (!providerAccountId || !/^\d{10}$/.test(accountNumber) || currency !== "NGN") throw new Error("Flutterwave did not return a valid NGN account number");
  const existing = await svc.from("paxi_virtual_accounts").select("id,user_id,account_number").eq("provider", "flutterwave").eq("account_number", accountNumber).maybeSingle();
  if (existing.data && existing.data.user_id !== userId) throw new Error("The provider-issued account is already assigned to another customer");
  const row = await svc.from("paxi_virtual_accounts").upsert({ user_id: userId, provider: "flutterwave", provider_customer_id: provisioning.provider_customer_id, provider_account_id: providerAccountId, provider_reference: provisioning.reference, bank_name: bankName || "Flutterwave", bank_slug: String(account?.bank_code ?? account?.bank?.code ?? "").slice(0, 100), account_name: accountName || "PAXI Customer", account_number: accountNumber, currency: "NGN", status: "active", metadata: { provider: "flutterwave", mode: flutterwaveMode(), account_type: "static", source: "release9.9" }, assigned_at: account?.created_datetime || new Date().toISOString(), updated_at: new Date().toISOString() }, { onConflict: "provider,account_number" }).select("id,provider,bank_name,bank_slug,account_name,account_number,currency,status,assigned_at").maybeSingle();
  if (row.error || !row.data) throw new Error("Flutterwave account was created but PAXI could not save the account safely");
  const provisioningUpdate = await svc.from("paxi_flutterwave_va_provisioning").update({ provider_customer_id: provisioning.provider_customer_id, provider_account_id: providerAccountId, status: "active", last_error: null, updated_at: new Date().toISOString() }).eq("id", provisioning.id);
  if (provisioningUpdate.error) throw new Error("Flutterwave account was created but PAXI could not finalize its provisioning state safely");
  return row.data;
}
async function ensureProvisioning(svc: ReturnType<typeof createClient>, userId: string) {
  const current = await svc.from("paxi_flutterwave_va_provisioning").select("*").eq("user_id", userId).eq("provider", "flutterwave").maybeSingle();
  if (current.error) throw new Error("Receiving-account provisioning state is unavailable");
  if (current.data) return current.data;
  const reference = `PAXI-VA-${userId.replace(/-/g, "").toUpperCase()}`.slice(0, 42);
  const idempotencyKey = crypto.randomUUID();
  const insert = await svc.from("paxi_flutterwave_va_provisioning").insert({ user_id: userId, provider: "flutterwave", reference, idempotency_key: idempotencyKey, status: "pending" }).select("*").maybeSingle();
  if (insert.data) return insert.data;
  const winner = await svc.from("paxi_flutterwave_va_provisioning").select("*").eq("user_id", userId).eq("provider", "flutterwave").maybeSingle();
  if (winner.error || !winner.data) throw new Error("Receiving-account provisioning could not be initialized safely");
  return winner.data;
}
async function processAssignment(svc: ReturnType<typeof createClient>, user: any, profile: any, consentVersion: string) {
  const kyc = await getKycSecret(svc, user.id);
  const consent = await svc.from("paxi_dva_consents").select("provider,consent_version,consented_at").eq("user_id", user.id).maybeSingle();
  if (!consent.data || consent.data.provider !== "flutterwave" || consent.data.consent_version !== consentVersion) throw new Error("Receiving-account consent must be recorded before provisioning");
  const token = await getAccessToken();
  const provisioning = await ensureProvisioning(svc, user.id);
  const approvedProfile={...profile,name:kyc.legalName};
  const customerId = await getOrCreateCustomer(svc, user, approvedProfile, token);
  let latest = { ...provisioning, provider_customer_id: customerId };
  if (["active", "submitting", "submission_unknown", "reconciliation_required"].includes(latest.status)) {
    const recovered = await fetchVirtualAccount(token, latest);
    if (recovered) return await persistVirtualAccount(svc, user.id, latest, recovered, approvedProfile);
    throw new Error("The original receiving-account request is being reconciled. No duplicate account request was submitted.");
  }
  const attempt = Number(provisioning.attempt_count || 0) + 1;
  const retryFields = provisioning.status === "failed" ? {
    reference: `PAXI-VA-${user.id.replace(/-/g, "").toUpperCase().slice(0,24)}-${crypto.randomUUID().slice(0,8)}`,
    idempotency_key: crypto.randomUUID()
  } : {};
  const claim = await svc.from("paxi_flutterwave_va_provisioning").update({
    ...retryFields, provider_customer_id: customerId, attempt_count: attempt,
    status: "submitting", last_error: null, updated_at: new Date().toISOString()
  }).eq("id", provisioning.id).eq("status", provisioning.status)
    .eq("idempotency_key", provisioning.idempotency_key).select("*").maybeSingle();
  if (claim.error || !claim.data) throw new Error("Another receiving-account request is in progress. Refresh to reconcile it.");
  latest = claim.data;
  const configuredBankCode = (Deno.env.get("FLUTTERWAVE_VA_BANK_CODE") || "").trim();
  const body: Record<string, unknown> = { reference: latest.reference, customer_id: customerId, amount: 0, currency: "NGN", account_type: "static", narration: safeNarration(String(kyc.legalName)), ...(configuredBankCode ? { bank_code: configuredBankCode } : {}), meta: { paxi_user_id: user.id, kyc_submission_id: kyc.id } };
  if (kyc.idType === "BVN") body.bvn = kyc.idNumber; else body.nin = kyc.idNumber;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 20000);
  let provider: { response: Response; body: Record<string, any> };
  try {
    provider = await requestJson("/virtual-accounts", token, { method: "POST", body: JSON.stringify(body), signal: controller.signal }, latest.idempotency_key);
  } catch {
    clearTimeout(timeout);
    await svc.from("paxi_flutterwave_va_provisioning").update({ status: "submission_unknown", last_error: "provider_request_unreachable", updated_at: new Date().toISOString() }).eq("id", latest.id);
    throw new Error("Flutterwave did not provide a conclusive receiving-account result. Try again to reconcile the original request.");
  }
  clearTimeout(timeout);
  const providerData = provider.body?.data;
  const referenceConflict = provider.response.status === 409 || (!provider.response.ok && /already exist|duplicate|in use/i.test(JSON.stringify(provider.body ?? {})));
  if (referenceConflict) {
    const recovered = await fetchVirtualAccount(token, latest);
    if (recovered) return await persistVirtualAccount(svc, user.id, latest, recovered, approvedProfile);
    await svc.from("paxi_flutterwave_va_provisioning").update({ status: "submission_unknown", last_error: "provider_reference_conflict_without_recovery", updated_at: new Date().toISOString() }).eq("id", latest.id);
    throw new Error("Flutterwave already has the provisioning reference, but PAXI could not reconcile it yet");
  }
  if (!provider.response.ok || provider.body?.status !== "success" || !providerData) {
    const definite = provider.response.status >= 400 && provider.response.status < 500 && provider.response.status !== 429;
    const nextStatus = definite ? "failed" : "submission_unknown";
    await svc.from("paxi_flutterwave_va_provisioning").update({ status: nextStatus, last_error: safeProviderMessage(provider.body, `Flutterwave account provisioning failed (${provider.response.status})`), updated_at: new Date().toISOString() }).eq("id", latest.id);
    throw new Error(definite ? safeProviderMessage(provider.body, "Flutterwave could not create your receiving account") : "Flutterwave did not provide a conclusive receiving-account result. Try again to reconcile the original request.");
  }
  try {
    return await persistVirtualAccount(svc, user.id, latest, providerData, approvedProfile);
  } catch (error) {
    await svc.from("paxi_flutterwave_va_provisioning").update({ provider_account_id: String(providerData.id ?? providerData.virtual_account_id ?? "") || null, status: "reconciliation_required", last_error: error instanceof Error ? error.message.slice(0, 180) : "local_persistence_failed", updated_at: new Date().toISOString() }).eq("id", latest.id);
    throw new Error("Flutterwave created the receiving account, but PAXI needs to reconcile the account before displaying it");
  }
}
async function requeryDeposits(userClient: ReturnType<typeof createClient>, svc: ReturnType<typeof createClient>, accountId: string) {
  const claim = await userClient.rpc("paxi_claim_flutterwave_dva_requery", { p_account_id: accountId });
  if (claim.error) throw new Error("Could not prepare receiving-account requery");
  const result = claim.data as Record<string, unknown>;
  if (result?.rate_limited === true) return result;
  const token = await getAccessToken();
  const vaId = String(result?.provider_account_id || "");
  if (!vaId) throw new Error("Flutterwave account reference is unavailable");
  const listed = await requestJson(`/charges?virtual_account_id=${encodeURIComponent(vaId)}&status=succeeded&page=1&size=50`, token, { method: "GET" });
  if (!listed.response.ok || listed.body?.status !== "success") throw new Error(safeProviderMessage(listed.body, "Flutterwave could not load recent deposits"));
  const charges = Array.isArray(listed.body?.data) ? listed.body.data : [];
  let credited = 0, ignored = 0, duplicates = 0;
  for (const row of charges) {
    const chargeId = String(row?.id ?? "").trim(); if (!chargeId) continue;
    const detail = await requestJson(`/charges/${encodeURIComponent(chargeId)}`, token, { method: "GET" });
    if (!detail.response.ok || detail.body?.status !== "success" || !detail.body?.data) throw new Error("A recent bank transfer could not be verified with Flutterwave");
    const charge = detail.body.data;
    const status = String(charge?.status ?? "").toLowerCase(); if (!["succeeded","successful","success","completed"].includes(status)) continue;
    const amount = majorAmountToMinor(charge?.amount?.value ?? charge?.amount); if (amount === null || String(charge?.currency ?? "NGN").toUpperCase() !== "NGN") continue;
    const verifiedAccountId = String(charge?.virtual_account_id ?? charge?.virtual_account?.id ?? charge?.meta?.virtual_account_id ?? "");
    const verifiedCustomerId = String(charge?.customer?.id ?? charge?.customer_id ?? "");
    const verifiedAccountRef = String(charge?.virtual_account_reference ?? charge?.meta?.virtual_account_reference ?? "");
    if ((verifiedAccountId && verifiedAccountId !== vaId)
      || (verifiedCustomerId && verifiedCustomerId !== String(result?.provider_customer_id ?? ""))
      || (!verifiedAccountId && !verifiedCustomerId && verifiedAccountRef !== String(result?.provider_reference ?? ""))) { ignored++; continue; }
    const prior = await svc.from("paxi_virtual_account_events").select("provider_reference,amount_minor,currency")
      .eq("provider", "flutterwave").eq("provider_transaction_code", chargeId).maybeSingle();
    if (prior.error) throw new Error("Deposit reconciliation history is unavailable");
    const providerReference = String(prior.data?.provider_reference ?? charge?.reference ?? charge?.flw_ref ?? charge?.flwRef ?? charge?.tx_ref ?? `charge-${chargeId}`).trim().slice(0,100);
    const accountReference = String(charge?.meta?.virtual_account_reference ?? charge?.virtual_account_reference ?? result?.provider_reference ?? charge?.tx_ref ?? "").trim().slice(0,42);
    const providerCustomerId = String(charge?.customer?.id ?? charge?.customer_id ?? row?.customer?.id ?? row?.customer_id ?? result?.provider_customer_id ?? "").trim().slice(0,160);
    const senderBank = String(charge?.customer?.bank_name ?? charge?.payment_method?.bank_name ?? charge?.sender?.bank_name ?? "").trim();
    const senderName = String(charge?.customer?.name ?? charge?.sender?.name ?? "").trim();
    const creditedResult = await svc.rpc("paxi_credit_flutterwave_dva_payment", {
      p_provider_event_id: `charge:${chargeId}:requery`,
      p_provider_transaction_code: chargeId,
      p_provider_reference: providerReference,
      p_virtual_account_id: vaId,
      p_virtual_account_reference: accountReference || null,
      p_provider_customer_id: providerCustomerId || null,
      p_amount_minor: amount,
      p_currency: "NGN",
      p_sender_bank: senderBank || null,
      p_sender_name: senderName || null,
      p_provider_metadata: { source: "manual_requery", provider: "flutterwave", charge_status: status, charge_id: chargeId, verified_from_provider: true }
    });
    if (creditedResult.error) throw new Error("A verified deposit could not be applied to the PAXI ledger");
    const applied = creditedResult.data as any;
    if (applied?.ok === true && applied?.status === "credited" && applied?.ignored !== true) {
      if (applied.duplicate === true) duplicates++; else credited++;
    } else ignored++;
  }
  return { ok: true, rate_limited: false, credited, ignored, duplicates, scanned: charges.length, recent_only: true, more_may_exist: charges.length === 50, message: credited ? `${credited} bank transfer${credited === 1 ? "" : "s"} added to your wallet.` : "No new confirmed bank transfers were found." };
}

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return new Response(null, { status:204, headers: corsHeaders(request, "GET, POST, OPTIONS") });
  if (!["GET","POST"].includes(request.method)) return corsJson(request,{error:"Method not allowed"},405,"GET, POST, OPTIONS");
  const url=Deno.env.get("SUPABASE_URL")??"";
  const pub=Deno.env.get("SUPABASE_ANON_KEY")??Deno.env.get("SUPABASE_PUBLISHABLE_KEY")??"";
  const service=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")??"";
  if(!url||!pub||!service||!configured()) return corsJson(request,{error:"Flutterwave server configuration is incomplete"},503,"GET, POST, OPTIONS");
  const actor=await authenticatedClient(request,url,pub);
  if(!actor) return corsJson(request,{error:"Authentication required"},401,"GET, POST, OPTIONS");
  const svc=createClient(url,service,{auth:{persistSession:false,autoRefreshToken:false}});
  const {data:profile,error:profileError}=await svc.from("profiles").select("id,name,email,account_status,kyc_status").eq("id",actor.user.id).maybeSingle();
  if(profileError||!profile) return corsJson(request,{error:"Account profile is unavailable"},503,"GET, POST, OPTIONS");
  if(profile.account_status!=="active") return corsJson(request,{error:"Account is not active"},403,"GET, POST, OPTIONS");
  if(profile.kyc_status!=="verified") return corsJson(request,{error:"Complete KYC verification before requesting a personal bank account"},403,"GET, POST, OPTIONS");
  if(request.method==="GET"){
    const {data,error}=await actor.client.rpc("paxi_list_flutterwave_virtual_accounts");
    if(error)return corsJson(request,{error:"Could not load your Flutterwave receiving account"},503,"GET, POST, OPTIONS");
    return corsJson(request,{ok:true,provider:"flutterwave",accounts:Array.isArray(data)?data:[]},200,"GET, POST, OPTIONS");
  }
  let payload:Record<string,unknown>={};
  try{payload=await request.json();}catch{return corsJson(request,{error:"Invalid JSON request"},400,"GET, POST, OPTIONS");}
  const action=String(payload.action||"assign");
  if(action==="requery"){
    const accountId=String(payload.account_id||"");
    if(!isUuid(accountId))return corsJson(request,{error:"Invalid receiving account"},400,"GET, POST, OPTIONS");
    try{const result=await requeryDeposits(actor.client,svc,accountId);return corsJson(request,result,result?.rate_limited?429:200,"GET, POST, OPTIONS");}catch(error){return corsJson(request,{error:error instanceof Error?error.message.slice(0,180):"Could not check recent bank transfers"},422,"GET, POST, OPTIONS");}
  }
  if(action!=="assign")return corsJson(request,{error:"Unsupported action"},400,"GET, POST, OPTIONS");
  const consentVersion=String(payload.consent_version||"").trim();
  if(payload.consent!==true||!consentVersion)return corsJson(request,{error:"Express consent is required before creating a personal receiving account"},400,"GET, POST, OPTIONS");
  const consent=await actor.client.rpc("paxi_record_dva_consent",{p_provider:"flutterwave",p_consent_version:consentVersion});
  if(consent.error)return corsJson(request,{error:"Could not record receiving-account consent"},400,"GET, POST, OPTIONS");
  try{const account=await processAssignment(svc,actor.user,profile,consentVersion);return corsJson(request,{ok:true,provider:"flutterwave",status:"active",account,message:"Your personal NGN receiving account is ready."},200,"GET, POST, OPTIONS");}
  catch(error){return corsJson(request,{ok:false,provider:"flutterwave",error:error instanceof Error?error.message.slice(0,180):"Could not create your personal bank account"},422,"GET, POST, OPTIONS");}
});
