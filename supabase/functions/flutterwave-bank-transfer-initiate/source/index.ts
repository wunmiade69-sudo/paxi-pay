import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";
import { checkKillSwitch } from "../_shared/killSwitch.ts";
import { configured, getAccessToken, flutterwaveMode, requestJson, safeProviderMessage, normalizeTransferStatus, amountValue, majorAmountToMinor } from "../_shared/flutterwave.ts";
import { decryptText } from "../_shared/paxiCrypto.ts";
import { corsHeaders, corsJson } from "../_shared/cors.ts";

function json(req: Request, body: Record<string, unknown>, status = 200) {
  return corsJson(req, body, status, "POST, OPTIONS");
}
function isUuid(value: string) { return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value); }

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: corsHeaders(request, "POST, OPTIONS") });
  if (request.method !== "POST") return json(request, { error: "Method not allowed" }, 405);
  const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
  const publicKey = Deno.env.get("SUPABASE_ANON_KEY") ?? Deno.env.get("SUPABASE_PUBLISHABLE_KEY") ?? "";
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
  const authorization = request.headers.get("Authorization");
  if (!supabaseUrl || !publicKey || !serviceKey || !configured() || !authorization?.startsWith("Bearer ")) return json(request, { error: "Authentication required" }, 401);
  let payload: Record<string, unknown> = {};
  try { payload = await request.json(); } catch { return json(request, { error: "Invalid JSON request" }, 400); }
  const transferId = typeof payload.transfer_id === "string" ? payload.transfer_id : "";
  const pin = typeof payload.pin === "string" ? payload.pin : "";
  if (!isUuid(transferId) || !/^\d{4}$/.test(pin)) return json(request, { error: "Invalid transfer authorization" }, 400);

  const userClient = createClient(supabaseUrl, publicKey, { auth: { persistSession: false, autoRefreshToken: false }, global: { headers: { Authorization: authorization } } });
  const serviceClient = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: authData, error: authError } = await userClient.auth.getUser();
  if (authError || !authData.user?.id) return json(request, { error: "Authentication required" }, 401);
  const killSwitchResponse = await checkKillSwitch(serviceClient, {
    operation: "bank",
    userId: authData.user.id,
    correlationId: request.headers.get("x-request-id") ?? undefined,
    metadata: { provider: "flutterwave", transfer_id: transferId },
  });
  if (killSwitchResponse) return killSwitchResponse;

  const { data: authorized, error: authorizeError } = await userClient.rpc("paxi_authorize_bank_transfer", { p_transfer_id: transferId, p_pin: pin });
  if (authorizeError) {
    const code = String(authorizeError.code || "");
    return json(request, { error: authorizeError.message.slice(0, 180) }, code === "42501" ? 403 : 400);
  }
  const authResult = authorized as Record<string, unknown>;
  if (authResult.ok === false) return json(request, { ok: false, status: authResult.status, error_code: authResult.error_code, message: authResult.message, transfer_id: transferId, paxi_reference: authResult.paxi_reference ?? null }, String(authResult.error_code) === "risk_step_up_required" ? 403 : 200);
  const currentStatus = String(authResult.status || "");
  if (["completed", "failed", "failed_pending_release", "reversed", "submission_unknown", "processing", "submitting"].includes(currentStatus)) {
    return json(request, { ok: true, status: currentStatus, duplicate: true, resubmit_allowed: false, reconciliation_required: ["submission_unknown", "submitting", "processing"].includes(currentStatus), transfer_id: transferId, paxi_reference: authResult.paxi_reference ?? null });
  }

  const { data: transfer, error: transferError } = await serviceClient.from("paxi_bank_transfer_attempts")
    .select("id,user_id,paxi_reference,provider_reference,provider_recipient_code,recipient_id,amount_minor,fee_minor,total_minor,currency,status,recipient_bank_code,recipient_account_name,recipient_bank_name,recipient_account_last4,idempotency_key,provider")
    .eq("id", transferId).eq("user_id", authData.user.id).maybeSingle();
  if (transferError || !transfer || transfer.provider !== "flutterwave") return json(request, { error: "Flutterwave transfer could not be loaded" }, 500);

  const claim = await serviceClient.rpc("paxi_claim_bank_transfer_submission", { p_transfer_id: transferId });
  if (claim.error) return json(request, { error: "Transfer submission could not be claimed" }, 502);
  const claimResult = claim.data as Record<string, unknown>;
  if (claimResult.claimed !== true) return json(request, { ok: true, status: claimResult.status ?? transfer.status, duplicate: true, resubmit_allowed: false, reconciliation_required: claimResult.status === "submission_unknown", transfer_id: transferId, paxi_reference: transfer.paxi_reference });

  const encryptionKey = (Deno.env.get("PAXI_BANK_ACCOUNT_ENCRYPTION_KEY") ?? "").trim();
  if (!encryptionKey) {
    await serviceClient.rpc("paxi_mark_bank_transfer_submission_unknown", { p_transfer_id: transferId, p_reason: "bank_recipient_encryption_not_configured", p_provider_metadata: { provider: "flutterwave" } });
    return json(request, { ok: true, status: "submission_unknown", transfer_id: transferId, paxi_reference: transfer.paxi_reference, reconciliation_required: true }, 503);
  }
  const { data: recipientSecret } = await serviceClient.from("paxi_bank_recipient_secrets").select("ciphertext,iv,key_version,user_id").eq("recipient_id", transfer.recipient_id).eq("user_id", authData.user.id).maybeSingle();
  if (!recipientSecret) {
    await serviceClient.rpc("paxi_mark_bank_transfer_submission_unknown", { p_transfer_id: transferId, p_reason: "bank_recipient_secret_missing", p_provider_metadata: { provider: "flutterwave" } });
    return json(request, { ok: true, status: "submission_unknown", transfer_id: transferId, paxi_reference: transfer.paxi_reference, reconciliation_required: true }, 503);
  }
  let accountNumber = "";
  try { accountNumber = await decryptText(String(recipientSecret.ciphertext), String(recipientSecret.iv), encryptionKey, `paxi-bank-recipient:${transfer.recipient_id}`); } catch {
    await serviceClient.rpc("paxi_mark_bank_transfer_submission_unknown", { p_transfer_id: transferId, p_reason: "bank_recipient_secret_decrypt_failed", p_provider_metadata: { provider: "flutterwave" } });
    return json(request, { ok: true, status: "submission_unknown", transfer_id: transferId, paxi_reference: transfer.paxi_reference, reconciliation_required: true }, 503);
  }
  if (!/^\d{10}$/.test(accountNumber)) {
    await serviceClient.rpc("paxi_mark_bank_transfer_submission_unknown", { p_transfer_id: transferId, p_reason: "bank_recipient_secret_invalid", p_provider_metadata: { provider: "flutterwave" } });
    return json(request, { ok: true, status: "submission_unknown", transfer_id: transferId, paxi_reference: transfer.paxi_reference, reconciliation_required: true }, 503);
  }

  try {
    const token = await getAccessToken();
    const body = {
      action: "instant",
      payment_instruction: {
        source_currency: "NGN",
        amount: { applies_to: "destination_currency", value: Number(transfer.amount_minor) / 100 },
        recipient: { bank: { account_number: accountNumber, code: String(transfer.recipient_bank_code || "") } },
        destination_currency: "NGN",
      },
      type: "bank",
      reference: String(transfer.provider_reference),
    };
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 20000);
    let provider: { response: Response; body: Record<string, any> };
    try { provider = await requestJson("/direct-transfers", token, { method: "POST", body: JSON.stringify(body), signal: controller.signal }, String(transfer.idempotency_key)); }
    catch {
      clearTimeout(timer);
      await serviceClient.rpc("paxi_mark_bank_transfer_submission_unknown", { p_transfer_id: transferId, p_reason: "provider_request_unreachable", p_provider_metadata: { provider: "flutterwave", mode: flutterwaveMode() } });
      return json(request, { ok: true, status: "submission_unknown", transfer_id: transferId, paxi_reference: transfer.paxi_reference, reconciliation_required: true, resubmit_allowed: false }, 202);
    }
    clearTimeout(timer);
    const data = provider.body?.data ?? {};
    const code = String(data.id ?? "").trim();
    const reference = String(data.reference ?? "").trim();
    const providerAmountMajor = amountValue(data);
    const amount = majorAmountToMinor(providerAmountMajor);
    const currency = String(data.source_currency ?? data.destination_currency ?? "").toUpperCase();
    const normalizedStatus = normalizeTransferStatus(data.status);
    if (provider.response.ok && provider.body?.status === "success" && /^trf_[A-Za-z0-9_-]+$/.test(code) && reference === String(transfer.provider_reference) && Number.isSafeInteger(amount) && amount === Number(transfer.amount_minor) && currency === "NGN") {
      const applied = await serviceClient.rpc("paxi_apply_flutterwave_bank_transfer_status", {
        p_transfer_id: transferId, p_provider_status: normalizedStatus === "unknown" ? String(data.status || "") : normalizedStatus,
        p_provider_transfer_code: code, p_provider_reference: reference, p_amount_minor: amount, p_currency: "NGN",
        p_provider_event_id: `transfer:${code}:${reference}:submit`, p_provider_metadata: { mode: flutterwaveMode(), provider_status_raw: String(data.status || "") },
      });
      if (applied.error) {
        await serviceClient.rpc("paxi_mark_bank_transfer_submission_unknown", { p_transfer_id: transferId, p_reason: "provider_accepted_local_state_unavailable", p_provider_metadata: { provider: "flutterwave", provider_transfer_code: code } });
        return json(request, { ok: true, status: "submission_unknown", transfer_id: transferId, paxi_reference: transfer.paxi_reference, reconciliation_required: true, resubmit_allowed: false }, 202);
      }
      return json(request, { ...(applied.data as Record<string, unknown>), ok: true, provider: "flutterwave", provider_transfer_id: code, mode: flutterwaveMode() });
    }

    // A successful HTTP response with an incomplete or mismatched transfer cannot
    // establish rejection. Keep the hold until status reconciliation verifies it.
    if (provider.response.ok || provider.body?.status === "success") {
      await serviceClient.rpc("paxi_mark_bank_transfer_submission_unknown", { p_transfer_id: transferId, p_reason: "provider_transfer_response_mismatch", p_provider_metadata: { provider: "flutterwave", mode: flutterwaveMode(), http_status: provider.response.status } });
      return json(request, { ok: true, status: "submission_unknown", transfer_id: transferId, paxi_reference: transfer.paxi_reference, reconciliation_required: true, resubmit_allowed: false }, 202);
    }

    // A reference conflict can represent an already-created provider transfer, so it is
    // deliberately treated as uncertain. We do not send a second provider POST here.
    if (provider.response.status === 409 || provider.response.status === 408 || provider.response.status === 429 || provider.response.status >= 500) {
      await serviceClient.rpc("paxi_mark_bank_transfer_submission_unknown", { p_transfer_id: transferId, p_reason: provider.response.status === 409 ? "provider_reference_conflict" : "provider_response_uncertain", p_provider_metadata: { provider: "flutterwave", mode: flutterwaveMode(), http_status: provider.response.status, provider_message: safeProviderMessage(provider.body) } });
      return json(request, { ok: true, status: "submission_unknown", transfer_id: transferId, paxi_reference: transfer.paxi_reference, reconciliation_required: true, resubmit_allowed: false }, 202);
    }

    const failed = await serviceClient.rpc("paxi_fail_bank_transfer", { p_transfer_id: transferId, p_failure_code: "failed", p_failure_reason: "provider_transfer_rejected", p_provider_metadata: { provider: "flutterwave", mode: flutterwaveMode(), http_status: provider.response.status, provider_message: safeProviderMessage(provider.body) } });
    if (failed.error) {
      await serviceClient.rpc("paxi_mark_bank_transfer_submission_unknown", { p_transfer_id: transferId, p_reason: "provider_rejection_local_state_unavailable", p_provider_metadata: { provider: "flutterwave", http_status: provider.response.status } });
      return json(request, { ok: true, status: "submission_unknown", transfer_id: transferId, paxi_reference: transfer.paxi_reference, reconciliation_required: true }, 202);
    }
    return json(request, { ok: true, status: "failed", transfer_id: transferId, paxi_reference: transfer.paxi_reference, message: safeProviderMessage(provider.body, "Flutterwave did not accept this transfer") });
  } catch (error) {
    await serviceClient.rpc("paxi_mark_bank_transfer_submission_unknown", { p_transfer_id: transferId, p_reason: "provider_request_exception", p_provider_metadata: { provider: "flutterwave", mode: flutterwaveMode() } });
    return json(request, { ok: true, status: "submission_unknown", transfer_id: transferId, paxi_reference: transfer.paxi_reference, reconciliation_required: true, resubmit_allowed: false, detail: error instanceof Error ? error.message.slice(0, 120) : "" }, 202);
  }
});
