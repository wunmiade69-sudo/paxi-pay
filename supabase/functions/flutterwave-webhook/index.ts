import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";
const FLUTTERWAVE_AUTH_URL = "https://idp.flutterwave.com/realms/flutterwave/protocol/openid-connect/token";
const FLUTTERWAVE_DEFAULT_BASE_URL = "https://f4bexperience.flutterwave.com";
function flutterwaveBaseUrl(): string { return (Deno.env.get("FLUTTERWAVE_BASE_URL") || FLUTTERWAVE_DEFAULT_BASE_URL).trim().replace(/\/$/, ""); }
function flutterwaveMode(): "live" | "sandbox" { const explicit=(Deno.env.get("FLUTTERWAVE_MODE")||"").trim().toLowerCase(); if(explicit==="sandbox"||explicit==="test") return "sandbox"; return flutterwaveBaseUrl().includes("developersandbox")?"sandbox":"live"; }
function configured(): boolean { return Boolean((Deno.env.get("FLUTTERWAVE_CLIENT_ID")||"").trim() && (Deno.env.get("FLUTTERWAVE_CLIENT_SECRET")||"").trim()); }
async function getAccessToken(): Promise<string> {
  const clientId=(Deno.env.get("FLUTTERWAVE_CLIENT_ID")||"").trim(); const clientSecret=(Deno.env.get("FLUTTERWAVE_CLIENT_SECRET")||"").trim();
  if(!clientId||!clientSecret) console.error("[flutterwave-webhook] diagnostic", { branch: "config_missing", ...diagnosticError(new Error("Flutterwave server credentials are not configured")) });
  if(!clientId||!clientSecret) throw new Error("Flutterwave server credentials are not configured");
  const response=await fetch(FLUTTERWAVE_AUTH_URL,{method:"POST",headers:{"Content-Type":"application/x-www-form-urlencoded",Accept:"application/json"},body:new URLSearchParams({client_id:clientId,client_secret:clientSecret,grant_type:"client_credentials"}).toString()});
  const text=await response.text(); let body:any={}; try{body=text?JSON.parse(text):{};}catch{}
  if(!response.ok||typeof body.access_token!=="string") console.error("[flutterwave-webhook] diagnostic", { branch: "provider_oauth_token_fetch_failed", ...diagnosticError(new Error(`Flutterwave authentication failed (${response.status})`)), details: { provider_http_status: response.status } });
  if(!response.ok||typeof body.access_token!=="string") throw new Error(`Flutterwave authentication failed (${response.status})`); return body.access_token;
}
function traceId(prefix="paxi"){return `${prefix}-${crypto.randomUUID().replace(/-/g,"")}`.slice(0,120);}
function providerHeaders(token:string,idempotencyKey?:string):Record<string,string>{return {Authorization:`Bearer ${token}`,"Content-Type":"application/json",Accept:"application/json","X-Trace-Id":traceId(),...(idempotencyKey?{"X-Idempotency-Key":idempotencyKey}:{})};}
async function requestJson(path:string,token:string,options:RequestInit={}):Promise<{response:Response;body:Record<string,any>}>{const response=await fetch(`${flutterwaveBaseUrl()}${path}`,{...options,headers:{...providerHeaders(token),...(options.headers||{})}});const text=await response.text();let body:any={};try{body=text?JSON.parse(text):{};}catch{}return {response,body};}
function normalizeTransferStatus(value:unknown):"success"|"failed"|"processing"|"reversed"|"unknown"{const status=String(value||"").toLowerCase();if(["successful","success","completed"].includes(status))return"success";if(["failed","cancelled","canceled"].includes(status))return"failed";if(["reversed","reversal"].includes(status))return"reversed";if(["new","pending","processing","queued","initiated"].includes(status))return"processing";return"unknown";}
function majorAmountToMinor(value:unknown):number|null{const numeric=typeof value==="number"?value:Number(String(value??"").trim());if(!Number.isFinite(numeric)||numeric<=0)return null;const minor=Math.round((numeric+Number.EPSILON)*100);if(!Number.isSafeInteger(minor)||Math.abs(numeric*100-minor)>0.000001)return null;return minor;}

function json(body: Record<string, unknown>, status = 200) { return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } }); }
function encodeBase64(bytes: Uint8Array) { let text = ""; for (const b of bytes) text += String.fromCharCode(b); return btoa(text); }
async function hmacBase64(secret: string, payload: string) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return encodeBase64(new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(payload))));
}
function constantTimeEqual(a: string, b: string) { if (!a || !b || a.length !== b.length) return false; let result = 0; for (let i = 0; i < a.length; i++) result |= a.charCodeAt(i) ^ b.charCodeAt(i); return result === 0; }
function str(v: unknown) { return typeof v === "string" ? v.trim() : String(v ?? "").trim(); }

function diagnosticError(error: unknown) {
  const e = error as { code?: unknown; message?: unknown; details?: unknown };
  return {
    code: typeof e?.code === "string" ? e.code.slice(0, 80) : null,
    message: typeof e?.message === "string" ? e.message.slice(0, 240) : null,
    details: typeof e?.details === "string" ? e.details.slice(0, 500) : null,
  };
}
function diagnosticContext(req: Request) {
  return { header_names: Array.from(req.headers.keys()).sort(), user_agent_present: req.headers.has("user-agent") };
}
function log503(branch: string, req: Request, error: unknown = null, details: Record<string, unknown> = {}) {
  console.error("[flutterwave-webhook] 503", { branch, ...diagnosticError(error), details: { ...diagnosticContext(req), ...details } });
}

async function transferWebhook(serviceClient: ReturnType<typeof createClient>, data: Record<string, any>, event: string) {
  const webhookTransferId = str(data.id);
  if (!/^trf_[A-Za-z0-9_-]+$/.test(webhookTransferId)) return { ok: true, ignored: true, reason: "invalid_transfer_id" };

  // Re-query the payout before changing PAXI's financial state.
  const token = await getAccessToken();
  const verifiedResponse = await requestJson(`/transfers/${encodeURIComponent(webhookTransferId)}`, token, { method: "GET" });
  if (!verifiedResponse.response.ok || !verifiedResponse.body?.data || typeof verifiedResponse.body.data !== "object") {
    console.error("[flutterwave-webhook] diagnostic", { branch: "transaction_lookup_failed", ...diagnosticError(new Error("Flutterwave transfer verification failed")), details: { resource: "transfer" } });
    throw new Error("Flutterwave transfer verification failed");
  }
  const verified = verifiedResponse.body.data as Record<string, any>;
  const code = str(verified.id || webhookTransferId);
  const reference = str(verified.reference || verified.meta?.reference || data.reference);
  const amount = majorAmountToMinor(verified.amount?.value ?? verified.amount);
  const currency = str(verified.source_currency || verified.destination_currency || verified.currency).toUpperCase();
  const normalized = normalizeTransferStatus(verified.status);
  if (!/^trf_[A-Za-z0-9_-]+$/.test(code) || !reference || amount === null || currency !== "NGN" || normalized === "unknown") return { ok: true, ignored: true, reason: "invalid_verified_transfer_evidence" };

  const { data: transfer, error } = await serviceClient.from("paxi_bank_transfer_attempts").select("id,provider_reference,amount_minor,currency,status,provider").eq("provider", "flutterwave").eq("provider_reference", reference).maybeSingle();
  if (error) console.error("[flutterwave-webhook] diagnostic", { branch: "transaction_lookup_failed", ...diagnosticError(error), details: { resource: "paxi_bank_transfer_attempts", provider: "flutterwave" } });
  if (error || !transfer) return { ok: true, ignored: true, reason: "transfer_not_found" };
  if (amount !== Number(transfer.amount_minor) || currency !== transfer.currency) return { ok: true, ignored: true, reason: "amount_or_currency_mismatch" };

  const providerEventId = str(data.webhook_id || data.id || `transfer:${code}:${event}`);
  const applied = await serviceClient.rpc("paxi_apply_flutterwave_bank_transfer_status", {
    p_transfer_id: transfer.id,
    p_provider_status: normalized,
    p_provider_transfer_code: code,
    p_provider_reference: reference,
    p_amount_minor: amount,
    p_currency: currency,
    p_provider_event_id: providerEventId,
    p_provider_metadata: { provider: "flutterwave", webhook_event: event, webhook_id: data.webhook_id ?? null, mode: flutterwaveMode(), webhook_received_at: new Date().toISOString(), verified_from_provider: true },
  });
  if (applied.error) console.error("[flutterwave-webhook] diagnostic", { branch: "rpc_failed", ...diagnosticError(applied.error), details: { rpc: "paxi_apply_flutterwave_bank_transfer_status" } });
  if (applied.error) throw new Error("Bank transfer webhook state application failed");
  return { ok: true, processed: true, status: (applied.data as any)?.status ?? normalized, transfer_id: transfer.id };
}

async function chargeWebhook(serviceClient: ReturnType<typeof createClient>, data: Record<string, any>, event: string, webhookId: string) {
  const chargeId = str(data.id);
  if (!chargeId) return { ok: true, ignored: true, reason: "invalid_charge_id" };

  // Flutterwave recommends re-querying the charge before giving value to a customer.
  // The verified charge response, not the webhook payload, is used for status/amount/reference.
  const token = await getAccessToken();
  const verifiedResponse = await requestJson(`/charges/${encodeURIComponent(chargeId)}`, token, { method: "GET" });
  if (!verifiedResponse.response.ok || !verifiedResponse.body?.data || typeof verifiedResponse.body.data !== "object") {
    console.error("[flutterwave-webhook] diagnostic", { branch: "transaction_lookup_failed", ...diagnosticError(new Error("Flutterwave charge verification failed")), details: { resource: "charge" } });
    throw new Error("Flutterwave charge verification failed");
  }
  const verified = verifiedResponse.body.data as Record<string, any>;
  const status = str(verified.status).toLowerCase();
  const amount = majorAmountToMinor(verified.amount?.value ?? verified.amount);
  const currency = str(verified.currency).toUpperCase();
  if (!['succeeded','successful','success','completed'].includes(status) || amount === null || currency !== "NGN") {
    return { ok: true, ignored: true, reason: "verified_charge_not_successful" };
  }

  // `reference` on a v4 charge identifies the individual charge, not the static
  // virtual-account provisioning record. Keep it as the provider transaction
  // reference so multiple deposits to the same reusable account remain distinct.
  const prior = await serviceClient.from("paxi_virtual_account_events").select("provider_reference")
    .eq("provider", "flutterwave").eq("provider_transaction_code", chargeId).maybeSingle();
  if (prior.error) throw new Error("Deposit reconciliation history is unavailable");
  const providerReference = str(prior.data?.provider_reference || verified.reference || verified.flw_ref || verified.flwRef || verified.tx_ref || `charge-${chargeId}`).slice(0, 100);
  const webhookVirtualAccountId = str(data.virtual_account_id || data.virtual_account?.id || data.meta?.virtual_account_id || data.meta?.virtualAccountId);
  const verifiedVirtualAccountId = str(verified.virtual_account_id || verified.virtual_account?.id || verified.meta?.virtual_account_id || verified.meta?.virtualAccountId || verified.customer?.meta?.virtual_account_id);
  const virtualAccountId = verifiedVirtualAccountId || webhookVirtualAccountId;
  // Current Flutterwave v4 PWBT charge webhooks do not expose the static
  // virtual-account provisioning reference; they do expose customer.id. PAXI
  // therefore maps the charge to the customer's stored static account by
  // provider_customer_id. Older payloads can still supply tx_ref/meta as a
  // virtual-account reference fallback.
  const virtualAccountReference = str(verified.virtual_account_reference || data.virtual_account_reference || verified.meta_data?.virtual_account_reference || data.meta_data?.virtual_account_reference || verified.meta?.virtual_account_reference || data.meta?.virtual_account_reference || verified.tx_ref || data.tx_ref).slice(0, 42);
  const providerCustomerId = str(verified.customer?.id || verified.customer_id || data.customer?.id || data.customer_id);
  const senderBank = str(verified.customer?.bank_name || verified.payment_method_details?.bank_name || verified.sender?.bank_name || data.customer?.bank_name || data.payment_method?.bank_name || data.sender?.bank_name).slice(0, 160);
  const senderName = str(verified.customer?.name || verified.sender?.name || data.customer?.name || data.sender?.name).slice(0, 200);
  const eventId = webhookId || `charge:${chargeId}:${event}`;

  const applied = await serviceClient.rpc("paxi_credit_flutterwave_dva_payment", {
    p_provider_event_id: eventId,
    p_provider_transaction_code: chargeId,
    p_provider_reference: providerReference,
    p_virtual_account_id: virtualAccountId || null,
    p_virtual_account_reference: virtualAccountReference || null,
    p_provider_customer_id: providerCustomerId || null,
    p_amount_minor: amount,
    p_currency: currency,
    p_sender_bank: senderBank || null,
    p_sender_name: senderName || null,
    p_provider_metadata: {
      provider: "flutterwave",
      webhook_event: event,
      webhook_id: webhookId || null,
      mode: flutterwaveMode(),
      charge_status: status,
      charge_id: chargeId,
      verified_from_provider: true,
      verified_reference: providerReference,
      verified_amount_minor: amount,
      verified_currency: currency,
      raw_tx_ref: verified.tx_ref ?? data.tx_ref ?? null,
    },
  });
  if (applied.error) console.error("[flutterwave-webhook] diagnostic", { branch: "rpc_failed", ...diagnosticError(applied.error), details: { rpc: "paxi_credit_flutterwave_dva_payment" } });
  if (applied.error) throw new Error("DVA deposit webhook state application failed");
  const result = applied.data as any;
  return { ok: true, processed: result?.status === "credited" && result?.ignored !== true,
    ignored: result?.ignored === true, duplicate: result?.duplicate === true,
    status: result?.status ?? (result?.ignored ? "ignored" : "unconfirmed"), reason: result?.reason ?? null,
    deposit_id: result?.deposit_id ?? null };
}

Deno.serve(async (req) => {
  console.error("[flutterwave-webhook] request_entry", diagnosticContext(req));
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  if (!configured()) log503("config_missing", req);
  if (!configured()) return json({ error: "Flutterwave server configuration is incomplete" }, 503);
  const secret = (Deno.env.get("FLUTTERWAVE_WEBHOOK_SECRET_HASH") || "").trim();
  if (!secret) log503("webhook_secret_missing", req);
  if (!secret) return json({ error: "Flutterwave webhook secret is not configured" }, 503);

  const raw = await req.text();
  const supplied = (req.headers.get("flutterwave-signature") || req.headers.get("Flutterwave-Signature") || "").trim();
  if (!supplied) return json({ error: "Missing webhook signature" }, 401);
  const expected = await hmacBase64(secret, raw);
  if (!constantTimeEqual(expected, supplied)) return json({ error: "Invalid webhook signature" }, 401);

  let body: Record<string, any>;
  try { body = JSON.parse(raw); } catch { return json({ error: "Invalid JSON webhook" }, 400); }
  const event = str(body.type || body.event || body.event_type);
  const webhookId = str(body.webhook_id || body.id) || "";
  const data = body.data && typeof body.data === "object" ? body.data as Record<string, any> : {};
  const url = Deno.env.get("SUPABASE_URL") || "";
  const service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
  if (!url || !service) log503("supabase_config_missing", req);
  if (!url || !service) return json({ error: "Server configuration incomplete" }, 503);
  const serviceClient = createClient(url, service, { auth: { persistSession: false, autoRefreshToken: false } });

  try {
    if (event.startsWith("transfer.")) {
      return json(await transferWebhook(serviceClient, data, event));
    }
    if (event === "charge.completed" || event === "charge.success" || event === "charge.succeeded") {
      return json(await chargeWebhook(serviceClient, data, event, webhookId));
    }
    return json({ ok: true, ignored: true, event });
  } catch {
    console.error("[flutterwave-webhook] diagnostic", { branch: "unexpected_error", details: diagnosticContext(req) });
    // Return 5xx for authenticated but temporarily unprocessable events so the provider can retry.
    return json({ error: "Webhook processing failed" }, 503);
  }
});
