import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";
import { getPurchase, requeryPurchase, rizpayBaseUrl, rizpayConfigured } from "../_shared/rizpayProvider.ts";

function cors(req: Request) {
  const origin = req.headers.get("origin") || "";
  const app = (Deno.env.get("PAXI_APP_URL") || "").replace(/\/$/, "");
  const native = ["https://localhost", "capacitor://localhost"].includes(origin);
  const allowed = native || origin === app || (!app && /^https?:\/\/localhost(?::\d+)?$/.test(origin));
  return { ...(allowed ? { "Access-Control-Allow-Origin": origin, Vary: "Origin" } : {}), "Access-Control-Allow-Headers": "authorization,apikey,content-type,x-client-info", "Access-Control-Allow-Methods": "POST,OPTIONS", "Cache-Control": "no-store" };
}
function purchaseView(row: any) { return row ? { ...row, purchase_id: row.id, total_minor: Number(row.amount_minor) + Number(row.fee_minor) - Number(row.reward_amount_minor || 0) - Number(row.discount_minor || 0) } : null; }
function json(req: Request, body: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { ...cors(req), "Content-Type": "application/json" } });
}
async function safeEqual(left: string, right: string) {
  const digest = async (value: string) => new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value)));
  const [a, b] = await Promise.all([digest(left), digest(right)]);
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i];
  return diff === 0;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors(req) });
  if (req.method !== "POST") return json(req, { error: "Method not allowed" }, 405);
  if (!rizpayConfigured()) return json(req, { error: "RizPay provider is not configured" }, 503);

  const url = Deno.env.get("SUPABASE_URL") || "";
  const key = Deno.env.get("SUPABASE_ANON_KEY") || Deno.env.get("SUPABASE_PUBLISHABLE_KEY") || "";
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
  const auth = req.headers.get("Authorization");
  const cronSecret = req.headers.get("x-paxi-cron-secret") ?? "";
  if (!url || !key || !serviceKey) return json(req, { error: "Authentication required" }, 401);

  let body: any;
  try { body = await req.json(); } catch { return json(req, { error: "Invalid JSON request" }, 400); }
  const id = String(body?.purchase_id || "").trim();
  if (!id) return json(req, { error: "Invalid utility purchase reference" }, 400);

  const serviceClient = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
  let cronAuthorized = false;
  if (cronSecret) {
    const { data: expectedSecret } = await serviceClient.rpc("paxi_get_cron_secret");
    cronAuthorized = typeof expectedSecret === "string" && expectedSecret.length > 0 && await safeEqual(cronSecret, expectedSecret);
    if (!cronAuthorized) return json(req, { error: "Authentication required" }, 401);
  }

  let userId: string | null = null;
  if (!cronAuthorized) {
    if (!auth?.startsWith("Bearer ")) return json(req, { error: "Authentication required" }, 401);
    const userClient = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false }, global: { headers: { Authorization: auth } } });
    const { data: userData, error: userError } = await userClient.auth.getUser();
    if (userError || !userData.user?.id) return json(req, { error: "Authentication required" }, 401);
    userId = userData.user.id;
  }

  const purchaseQuery = serviceClient.from("paxi_utility_purchases")
    .select("id,user_id,provider,provider_reference,provider_transaction_id,status,paxi_reference,amount_minor,fee_minor,reward_amount_minor,discount_minor,fee_waived_minor,coupon_id,coupon_code,currency,reconciliation_attempts,last_reconciliation_at")
    .eq("id", id);
  const { data: purchase } = userId ? await purchaseQuery.eq("user_id", userId).maybeSingle() : await purchaseQuery.maybeSingle();
  if (!purchase) return json(req, { error: "Utility purchase not found" }, 404);

  if (!["submitting", "processing", "submission_unknown"].includes(String(purchase.status))) {
    const { data: current } = await serviceClient.from("paxi_utility_purchases").select("id,transaction_id,category,provider,paxi_reference,provider_reference,provider_transaction_id,amount_minor,fee_minor,reward_type,reward_amount_minor,currency,status,provider_status,provider_metadata,recipient_last4,failure_reason,submission_unknown_reason,reconciliation_attempts,last_reconciliation_at,created_at,completed_at").eq("id", id).eq("user_id", purchase.user_id).maybeSingle();
    return json(req, { ok: true, purchase: purchaseView(current), reconciliation_required: false, resubmit_allowed: false });
  }
  if (purchase.provider !== "rizpay") return json(req, { error: "Purchase provider does not match" }, 409);
  const claim = await serviceClient.rpc("paxi_claim_utility_reconciliation", { p_purchase_id: id, p_min_interval_seconds: 60 });
  if (claim.error || claim.data?.eligible !== true) return json(req, { ok: true, status: purchase.status, rate_limited: true, reconciliation_required: true, resubmit_allowed: false });
  let providerTransactionId = String(purchase.provider_transaction_id || "").trim();
  let providerByReference: any = null;
  if (!providerTransactionId) {
    try {
      const url = new URL(`${rizpayBaseUrl()}/account/transactions`);
      url.searchParams.set("reference", String(purchase.provider_reference || ""));
      url.searchParams.set("per_page", "1");
      const response = await fetch(url, { headers: { Authorization: `Bearer ${Deno.env.get("RIZPAY_API_KEY") || ""}`, Accept: "application/json" } });
      const bodyText = await response.text();
      const body = bodyText ? JSON.parse(bodyText) : {};
      if (!response.ok) throw new Error("RizPay reference lookup failed");
      providerByReference = Array.isArray(body?.data) ? body.data.find((row: any) =>
        String(row?.attributes?.external_reference || row?.attributes?.reference || "") === String(purchase.provider_reference)) ?? null : null;
      if (providerByReference?.id) providerTransactionId = String(providerByReference.id);
    } catch {
      providerByReference = null;
    }
  }
  if (!providerTransactionId) return json(req, { ok: true, status: purchase.status, paxi_reference: purchase.paxi_reference, reconciliation_required: true, resubmit_allowed: false, message: "The original provider reference has not been found yet; no duplicate purchase will be attempted." });


  try {
    let result: any;
    if (providerByReference?.id) {
      const attrs = providerByReference.attributes || {};
      const raw = String(attrs.status || "").toLowerCase();
      const status = ["successful", "success", "completed", "delivered"].includes(raw) ? "successful" : ["failed", "cancelled", "canceled", "declined"].includes(raw) ? "failed" : ["reversed", "refunded"].includes(raw) ? "reversed" : ["pending", "processing", "queued", "initiated", "ongoing"].includes(raw) ? "pending" : "unknown";
      const amount = Number(attrs?.price?.product_amount ?? attrs.amount);
      result = {
        providerTransactionId: String(providerByReference.id),
        providerReference: String(attrs.external_reference || attrs.reference || "").trim(),
        status,
        amountMinor: Number.isFinite(amount) ? Math.round(amount * 100) : null,
        currency: String(attrs.currency || attrs?.price?.currency || "NGN").toUpperCase(),
        metadata: { provider: "rizpay", provider_status: attrs.status || null, reference: attrs.reference || null, external_reference: attrs.external_reference || null, price: attrs.price || null, token: attrs.token || null, units: attrs.units || attrs.kwh || null, customer: attrs.customer || null, customer_name: attrs.customer?.customer_name || attrs.customer?.name || null, address: attrs.customer?.address || null, account_type: attrs.customer?.account_type || attrs.customer?.accountType || null, meter_type: attrs.customer?.meter_type || attrs.meter_type || null, token_units: attrs.token_units || attrs.token_unit || attrs.units || attrs.kwh || attrs.units_issued || attrs.energy_units || attrs.result?.token_units || attrs.result?.units || null, token_tax: attrs.token_tax || attrs.tokenTax || attrs.price?.token_tax || attrs.tax?.token_tax || attrs.tax || attrs.price?.tax_amount || null },
      };
    } else {
      result = await getPurchase(providerTransactionId);
      // RizPay status may be asynchronous; requery once and read the status again.
      if (result.status === "pending") {
        await requeryPurchase(providerTransactionId).catch(() => null);
        result = await getPurchase(providerTransactionId).catch(() => result);
      }
    }

    if (result.providerReference !== purchase.provider_reference || !result.providerTransactionId
      || (purchase.provider_transaction_id && result.providerTransactionId !== purchase.provider_transaction_id)
      || result.amountMinor !== Number(purchase.amount_minor) || result.currency !== purchase.currency)
      throw new Error("Provider evidence does not match the original purchase");
    const applied = await serviceClient.rpc("paxi_apply_utility_provider_status", {
      p_purchase_id: id,
      p_provider_status: result.status === "successful" ? "success" : result.status,
      p_provider_reference: result.providerReference || purchase.provider_reference,
      p_provider_id: result.providerTransactionId,
      p_provider_event_id: `rizpay:${result.providerTransactionId}:${result.status}:requery`,
      p_amount_minor: result.amountMinor,
      p_currency: result.currency,
      p_provider_metadata: result.metadata,
    });
    if (applied.error) throw new Error("Utility reconciliation could not be applied");

    const { data: current } = await serviceClient.from("paxi_utility_purchases").select("id,transaction_id,category,provider,paxi_reference,provider_reference,provider_transaction_id,amount_minor,fee_minor,reward_type,reward_amount_minor,currency,status,provider_status,provider_metadata,recipient_last4,failure_reason,submission_unknown_reason,reconciliation_attempts,last_reconciliation_at,created_at,completed_at").eq("id", id).eq("user_id", purchase.user_id).maybeSingle();
    return json(req, {
      ok: true,
      ...(applied.data || {}),
      purchase: purchaseView(current),
      provider: "rizpay",
      metadata: result.metadata,
      reconciliation_required: !["successful", "failed", "reversed"].includes(result.status),
      resubmit_allowed: false,
    });
  } catch {
    await serviceClient.rpc("paxi_mark_utility_submission_unknown", { p_purchase_id: id, p_reason: "provider_requery_unavailable", p_metadata: { provider: "rizpay" } });
    return json(req, {
      ok: true,
      status: "submission_unknown",
      paxi_reference: purchase.paxi_reference,
      reconciliation_required: true,
      resubmit_allowed: false,
      message: "Provider status is still uncertain; no duplicate purchase will be attempted until the original provider outcome is reconciled.",
    }, 202);
  }
});
