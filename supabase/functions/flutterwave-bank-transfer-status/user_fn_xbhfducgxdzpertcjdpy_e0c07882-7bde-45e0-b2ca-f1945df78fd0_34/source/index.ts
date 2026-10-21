import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";
import { configured, getAccessToken, flutterwaveMode, requestJson, normalizeTransferStatus, amountValue, majorAmountToMinor } from "../_shared/flutterwave.ts";

function cors(req: Request) {
  const origin = req.headers.get("origin") ?? "";
  const app = (Deno.env.get("PAXI_APP_URL") ?? "").replace(/\/$/, "");
  const native = ["https://localhost", "capacitor://localhost"].includes(origin);
  const allowed = native || origin === "http://localhost:5173" || origin === "https://paxi-pay2.netlify.app" || (app && origin === app) ? origin : "";
  return { ...(allowed ? { "Access-Control-Allow-Origin": allowed, Vary: "Origin" } : {}), "Access-Control-Allow-Headers": "authorization,apikey,content-type,x-client-info", "Access-Control-Allow-Methods": "POST,OPTIONS", "Cache-Control": "no-store" };
}
function json(req: Request, body: Record<string, unknown>, status = 200) { return new Response(JSON.stringify(body), { status, headers: { ...cors(req), "Content-Type": "application/json" } }); }
function isUuid(v: unknown) { return typeof v === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(v); }

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors(req) });
  if (req.method !== "POST") return json(req, { error: "Method not allowed" }, 405);

  const url = Deno.env.get("SUPABASE_URL") ?? "";
  const pub = Deno.env.get("SUPABASE_ANON_KEY") ?? Deno.env.get("SUPABASE_PUBLISHABLE_KEY") ?? "";
  const service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
  const authorization = req.headers.get("Authorization");
  if (!url || !pub || !service || !configured() || !authorization?.startsWith("Bearer ")) return json(req, { error: "Authentication required" }, 401);

  let payload: Record<string, unknown> = {};
  try { payload = await req.json(); } catch { return json(req, { error: "Invalid JSON request" }, 400); }
  const transferId = String(payload.transfer_id ?? "").trim();
  const explicitReconcile = payload.reconcile === true;
  if (!isUuid(transferId)) return json(req, { error: "Invalid transfer reference" }, 400);

  const userClient = createClient(url, pub, { auth: { persistSession: false, autoRefreshToken: false }, global: { headers: { Authorization: authorization } } });
  const serviceClient = createClient(url, service, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: userData, error: userError } = await userClient.auth.getUser();
  if (userError || !userData.user?.id) return json(req, { error: "Authentication required" }, 401);

  const { data: allowed, error: rateError } = await serviceClient.rpc("paxi_rate_limit_consume", { p_subject_user_id: userData.user.id, p_operation: "flutterwave_bank_transfer_status", p_limit: 120, p_window_seconds: 60 });
  if (rateError || allowed !== true) return json(req, { error: "Transfer status rate limit exceeded" }, 429);

  const { data: transfer, error: transferError } = await serviceClient.from("paxi_bank_transfer_attempts")
    .select("id,user_id,provider,paxi_reference,provider_reference,provider_transfer_code,amount_minor,currency,status,provider_status,recipient_account_name,recipient_bank_name,recipient_account_last4,failure_reason,submission_unknown_reason,created_at,updated_at,completed_at,last_reconciliation_at,reconciliation_attempts")
    .eq("id", transferId).eq("user_id", userData.user.id).maybeSingle();
  if (transferError || !transfer) return json(req, { error: "Transfer not found" }, 404);
  if (transfer.provider !== "flutterwave") return json(req, { error: "This transfer is not a Flutterwave transfer" }, 409);

  if (["completed", "failed", "failed_pending_release", "reversed"].includes(String(transfer.status))) {
    const { data: latest } = await userClient.rpc("paxi_bank_transfer_status", { p_transfer_id: transfer.id });
    return json(req, { ok: true, transfer: latest ?? null, reconciliation_required: false, resubmit_allowed: false });
  }

  const claim = await serviceClient.rpc("paxi_claim_bank_transfer_reconciliation", { p_transfer_id: transfer.id, p_min_interval_seconds: 60 });
  if (claim.error) return json(req, { ok: true, status: transfer.status, paxi_reference: transfer.paxi_reference, reconciliation_required: true, resubmit_allowed: false }, 202);
  const claimResult = claim.data as Record<string, unknown>;
  if (claimResult.eligible !== true) {
    const { data: latest } = await userClient.rpc("paxi_bank_transfer_status", { p_transfer_id: transfer.id });
    return json(req, { ok: true, transfer: latest ?? null, reconciliation_required: String(transfer.status) === "submission_unknown" || String(transfer.status) === "submitting" || String(transfer.status) === "processing", resubmit_allowed: false, rate_limited: claimResult.rate_limited === true });
  }

  // An uncertain submission is never POSTed again automatically. For an unknown state,
  // only an explicit user reconciliation request may continue, and even then we only
  // query the provider if a provider transfer ID already exists. No duplicate POST.
  const providerTransferCode = String(transfer.provider_transfer_code ?? "").trim();
  if (!providerTransferCode) {
    if (!explicitReconcile) {
      return json(req, { ok: true, status: "submission_unknown", paxi_reference: transfer.paxi_reference, reconciliation_required: true, resubmit_allowed: false, message: "The original Flutterwave transfer has no provider transfer ID yet. PAXI will not submit a duplicate transfer. Reconciliation is required before another provider action." }, 202);
    }
    await serviceClient.from("paxi_bank_transfer_attempts").update({ last_reconciliation_reason: "provider_transfer_id_missing_manual_reconciliation", updated_at: new Date().toISOString() }).eq("id", transfer.id);
    return json(req, { ok: true, status: "submission_unknown", paxi_reference: transfer.paxi_reference, reconciliation_required: true, resubmit_allowed: false, manual_review_required: true, message: "Flutterwave has not exposed a provider transfer ID for the original request. Do not retry the bank transfer; support/provider reconciliation is required." }, 202);
  }

  try {
    const token = await getAccessToken();
    const provider = await requestJson(`/transfers/${encodeURIComponent(providerTransferCode)}`, token, { method: "GET" });
    const data = provider.body?.data ?? {};
    const code = String(data.id ?? providerTransferCode).trim();
    const reference = String(data.reference ?? "").trim();
    const amount = majorAmountToMinor(amountValue(data));
    const currency = String(data.source_currency ?? data.destination_currency ?? "").toUpperCase();
    const rawStatus = String(data.status ?? "");
    const normalized = normalizeTransferStatus(rawStatus);
    const acceptable = provider.response.ok && provider.body?.status === "success" && /^trf_[A-Za-z0-9_-]+$/.test(code) && reference === String(transfer.provider_reference) && amount !== null && amount === Number(transfer.amount_minor) && currency === String(transfer.currency) && normalized !== "unknown";
    if (!acceptable) {
      await serviceClient.rpc("paxi_mark_bank_transfer_submission_unknown", { p_transfer_id: transfer.id, p_reason: provider.response.ok ? "provider_verify_ambiguous" : "provider_verify_unavailable", p_provider_metadata: { provider: "flutterwave", mode: flutterwaveMode(), http_status: provider.response.status, provider_status_raw: rawStatus || null } });
      return json(req, { ok: true, status: "submission_unknown", paxi_reference: transfer.paxi_reference, reconciliation_required: true, resubmit_allowed: false }, 202);
    }
    const applied = await serviceClient.rpc("paxi_apply_flutterwave_bank_transfer_status", {
      p_transfer_id: transfer.id,
      p_provider_status: normalized,
      p_provider_transfer_code: code,
      p_provider_reference: reference,
      p_amount_minor: amount,
      p_currency: currency,
      p_provider_event_id: `transfer:${code}:${reference}:requery:${rawStatus.toLowerCase()}`,
      p_provider_metadata: { provider: "flutterwave", mode: flutterwaveMode(), provider_status_raw: rawStatus, explicit_reconcile: explicitReconcile },
    });
    if (applied.error) throw new Error("Flutterwave transfer status could not be applied");
    const { data: latest } = await userClient.rpc("paxi_bank_transfer_status", { p_transfer_id: transfer.id });
    return json(req, { ok: true, ...(applied.data as Record<string, unknown>), transfer: latest ?? null, provider: "flutterwave", reconciliation_required: !["success", "failed", "reversed"].includes(normalized), resubmit_allowed: false });
  } catch {
    await serviceClient.rpc("paxi_mark_bank_transfer_submission_unknown", { p_transfer_id: transfer.id, p_reason: "provider_requery_unavailable", p_provider_metadata: { provider: "flutterwave", mode: flutterwaveMode() } });
    return json(req, { ok: true, status: "submission_unknown", paxi_reference: transfer.paxi_reference, reconciliation_required: true, resubmit_allowed: false, message: "Flutterwave status could not be confirmed. No duplicate transfer will be submitted." }, 202);
  }
});
