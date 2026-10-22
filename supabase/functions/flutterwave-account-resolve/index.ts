import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";
import { configured, getAccessToken, flutterwaveMode, requestJson, safeProviderMessage } from "./_shared/flutterwave.ts";
import { encryptText } from "./_shared/paxiCrypto.ts";
import { corsHeaders, corsJson } from "./_shared/cors.ts";

function isUuid(value: string) { return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value); }

async function hmacHex(secret: string, value: string) {
  if (!secret) throw new Error("Bank account hashing is not configured");
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const bytes = new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(value)));
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: corsHeaders(request, "POST, OPTIONS") });
  if (request.method !== "POST") return corsJson(request, { error: "Method not allowed" }, 405, "POST, OPTIONS");
  const url = Deno.env.get("SUPABASE_URL") ?? "";
  const pub = Deno.env.get("SUPABASE_ANON_KEY") ?? Deno.env.get("SUPABASE_PUBLISHABLE_KEY") ?? "";
  const service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
  const auth = request.headers.get("Authorization");
  if (!url || !pub || !service || !configured() || !auth?.startsWith("Bearer ")) return corsJson(request, { error: "Authentication required" }, 401, "POST, OPTIONS");
  const userClient = createClient(url, pub, { auth: { persistSession: false, autoRefreshToken: false }, global: { headers: { Authorization: auth } } });
  const { data: userData, error: userError } = await userClient.auth.getUser();
  if (userError || !userData.user?.id) return corsJson(request, { error: "Authentication required" }, 401, "POST, OPTIONS");
  let payload: Record<string, unknown> = {};
  try { payload = await request.json(); } catch { return corsJson(request, { error: "Invalid JSON request" }, 400, "POST, OPTIONS"); }
  const bankId = typeof payload.bank_id === "string" ? payload.bank_id : "";
  const accountNumber = String(payload.account_number ?? "").replace(/\s+/g, "");
  if (!isUuid(bankId) || !/^\d{10}$/.test(accountNumber)) return corsJson(request, { error: "Enter a valid bank and 10-digit account number" }, 400, "POST, OPTIONS");
  const svc = createClient(url, service, { auth: { persistSession: false, autoRefreshToken: false } });
  const rl = await svc.rpc("paxi_rate_limit_consume", { p_subject_user_id: userData.user.id, p_operation: "flutterwave_account_resolve", p_limit: 20, p_window_seconds: 3600 });
  if (rl.error || rl.data !== true) return corsJson(request, { error: "Account verification rate limit exceeded" }, 429, "POST, OPTIONS");
  const { data: bank, error: bankError } = await svc.from("paxi_bank_directory").select("id,code,name,active,currency,bank_type,provider,metadata").eq("id", bankId).eq("provider", "flutterwave").eq("active", true).eq("currency", "NGN").eq("bank_type", "nuban").maybeSingle();
  if (bankError || !bank) return corsJson(request, { error: "That bank is not currently supported" }, 422, "POST, OPTIONS");

  try {
    const token = await getAccessToken();
    const provider = await requestJson("/banks/account-resolve", token, {
      method: "POST",
      body: JSON.stringify({ account: { code: String(bank.code), number: accountNumber }, currency: "NGN" }),
    });
    const data = provider.body?.data ?? {};
    const providerAccount = String(data.account_number ?? "").replace(/\s+/g, "");
    const accountName = String(data.account_name ?? "").trim().replace(/\s+/g, " ");
    if (!provider.response.ok || provider.body?.status !== "success" || providerAccount !== accountNumber || accountName.length < 2 || accountName.length > 200) {
      return corsJson(request, { error: safeProviderMessage(provider.body, "The bank account could not be verified") }, 422, "POST, OPTIONS");
    }
    const hashSecret = (Deno.env.get("PAXI_BANK_ACCOUNT_HASH_SECRET") ?? "").trim();
    const accountHash = await hmacHex(hashSecret, accountNumber);
    const recipientIdentity = `${userData.user.id}:${bank.id}:${accountHash}:${flutterwaveMode()}`;
    const recipientCode = `flw-direct-${await hmacHex(hashSecret, recipientIdentity)}`;
    const record = await svc.rpc("paxi_record_flutterwave_bank_recipient", {
      p_user_id: userData.user.id,
      p_bank_id: bank.id,
      p_bank_code: String(bank.code),
      p_bank_name: String(bank.name),
      p_account_number_hash: accountHash,
      p_account_number_last4: accountNumber.slice(-4),
      p_verified_account_name: accountName,
      p_provider_recipient_code: recipientCode,
      p_provider_domain: flutterwaveMode(),
      p_provider_metadata: { provider: "flutterwave", mode: flutterwaveMode(), verification_status: "verified", verified_at: new Date().toISOString(), transfer_flow: "direct_transfers", provider_bank_id: bank.metadata?.flutterwave_bank_id ?? null },
    });
    if (record.error || !record.data) return corsJson(request, { code: "RECIPIENT_SAVE_FAILED", error: "The account was verified, but could not be saved. Try again. No transfer was made." }, 503, "POST, OPTIONS");

    const encryptionKey = (Deno.env.get("PAXI_BANK_ACCOUNT_ENCRYPTION_KEY") ?? "").trim();
    if (!encryptionKey) return corsJson(request, { code: "BANK_SECURITY_UNAVAILABLE", error: "Bank transfers are temporarily unavailable. Contact support if this continues." }, 503, "POST, OPTIONS");
    const encrypted = await encryptText(accountNumber, encryptionKey, `paxi-bank-recipient:${record.data}`);
    const secretWrite = await svc.from("paxi_bank_recipient_secrets").upsert({ recipient_id: record.data, user_id: userData.user.id, ciphertext: encrypted.ciphertext, iv: encrypted.iv, key_version: "v1", updated_at: new Date().toISOString() }, { onConflict: "recipient_id" });
    if (secretWrite.error) return corsJson(request, { code: "RECIPIENT_SECURITY_FAILED", error: "The verified account could not be saved securely. Try again. No transfer was made." }, 503, "POST, OPTIONS");

    return corsJson(request, { ok: true, verified: true, provider: "flutterwave", recipient_id: record.data, bank_id: bank.id, bank_code: String(bank.code), bank_name: String(bank.name), account_name: accountName, account_number_last4: accountNumber.slice(-4), provider_domain: flutterwaveMode() }, 200, "POST, OPTIONS");
  } catch (error) {
    return corsJson(request, { error: error instanceof Error ? error.message.slice(0, 180) : "The bank account could not be verified" }, 502, "POST, OPTIONS");
  }
});
