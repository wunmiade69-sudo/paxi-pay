import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";
import { checkKillSwitch } from "../_shared/killSwitch.ts";
import {
  getLiveProduct,
  nigerianPhone,
  purchase as rizPurchase,
  RizPayProviderError,
  verifyCustomer,
  rizpayConfigured,
} from "../_shared/rizpayProvider.ts";

const productionAppOrigin = "https://xi-pay.netlify.app";

function cors(req: Request) {
  const origin = req.headers.get("origin") || "";
  const app = (Deno.env.get("PAXI_APP_URL") || "").replace(/\/$/, "");
  const native = ["https://localhost", "capacitor://localhost"].includes(origin);
  const allowed = native || origin === productionAppOrigin
    || Boolean(app && origin === app)
    || /^https?:\/\/localhost(?::\d+)?$/.test(origin);
  return { ...(allowed ? { "Access-Control-Allow-Origin": origin, Vary: "Origin" } : {}), "Access-Control-Allow-Headers": "authorization,apikey,content-type,x-client-info", "Access-Control-Allow-Methods": "POST,OPTIONS", "Access-Control-Max-Age": "600", "Cache-Control": "no-store" };
}
function json(req: Request, body: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { ...cors(req), "Content-Type": "application/json" } });
}
class PreflightError extends Error {}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors(req) });
  if (req.method !== "POST") return json(req, { error: "Method not allowed" }, 405);
  if (!rizpayConfigured()) return json(req, { error: "RizPay provider is not configured" }, 503);

  const url = Deno.env.get("SUPABASE_URL") || "";
  const key = Deno.env.get("SUPABASE_ANON_KEY") || Deno.env.get("SUPABASE_PUBLISHABLE_KEY") || "";
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
  const auth = req.headers.get("Authorization");
  if (!url || !key || !serviceKey || !auth?.startsWith("Bearer ")) return json(req, { error: "Authentication required" }, 401);

  let body: any;
  try { body = await req.json(); } catch { return json(req, { error: "Invalid JSON request" }, 400); }
  const purchaseId = String(body?.purchase_id || "").trim();
  const pin = String(body?.pin || "");
  const recipient = body?.recipient && typeof body.recipient === "object" ? body.recipient : null;
  if (!purchaseId || !/^\d{4}$/.test(pin) || !recipient) return json(req, { error: "Invalid utility purchase authorization" }, 400);

  const userClient = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false }, global: { headers: { Authorization: auth } } });
  const { data: userData, error: userError } = await userClient.auth.getUser();
  if (userError || !userData.user?.id) return json(req, { error: "Authentication required" }, 401);
  const serviceClient = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const killSwitchResponse = await checkKillSwitch(serviceClient, { operation:"utility", userId:userData.user.id, correlationId:req.headers.get("x-request-id") ?? undefined, metadata:{ purchase_id: purchaseId } });
  if(killSwitchResponse) return killSwitchResponse;

  const { data: purchaseRow, error: purchaseError } = await serviceClient.from("paxi_utility_purchases")
    .select("id,user_id,transaction_id,biller_id,product_id,category,provider,paxi_reference,provider_reference,amount_minor,fee_minor,recipient_kind,recipient_last4,recipient_digest,recipient_metadata,status,hold_id")
    .eq("id", purchaseId).eq("user_id", userData.user.id).maybeSingle();
  if (purchaseError || !purchaseRow) return json(req, { error: "Utility purchase not found" }, 404);

  // Send the JWT explicitly to PostgREST for the authorization RPC. This avoids
  // relying on the Edge Function client's session state when verifying the
  // transaction PIN; auth.uid() must resolve to the customer making the payment.
  const authorizationResponse = await fetch(`${url}/rest/v1/rpc/paxi_authorize_utility_purchase`, {
    method: "POST",
    headers: { Authorization: auth, apikey: key, "Content-Type": "application/json" },
    body: JSON.stringify({
      p_purchase_id: purchaseId,
      p_pin: pin,
      p_recipient: recipient,
    }),
  });
  let authorizationPayload: any = null;
  try { authorizationPayload = await authorizationResponse.json(); } catch { /* handled below */ }
  const authorization = authorizationPayload;
  const authorizationError = authorizationResponse.ok
    ? null
    : { message: String(authorizationPayload?.message || authorizationPayload?.error || `Authorization RPC failed (${authorizationResponse.status})`) };
  if (authorizationError) {
    const rawMessage = String(authorizationError.message || "").trim();
    const safeMessages = new Set([
      "Utility purchase authorization failed",
      "Utility purchase is not awaiting authorization",
      "Recipient details are required",
      "Recipient details changed; restart the purchase",
      "Selected provider is not available",
      "Utility provider is no longer available; restart the purchase",
      "Utility product is no longer available; restart the purchase",
      "Utility product price changed; restart the purchase",
      "Airtime coupon is not available",
      "Airtime coupon value changed; restart the purchase",
      "Airtime coupon is no longer eligible for this purchase",
      "Promo code is no longer available",
      "Promo code is not valid for this service",
      "This promo code has reached its usage limit",
      "You have already used this promo code the maximum number of times",
      "Promo code changed; restart the purchase",
      "Utility pricing changed; restart the purchase",
      "Utility product price changed; restart the purchase",
      "Utility product is no longer available; restart the purchase",
      "Utility provider is no longer available; restart the purchase",
      "Promotion must leave an amount payable from your wallet",
      "Insufficient available balance",
      "Wallet is not active",
      "Utility purchase authorization failed",
    ]);
    const errorMessage = safeMessages.has(rawMessage) ? rawMessage : "Utility purchase authorization failed";
    return json(req, { ok: false, error: errorMessage }, 409);
  }
  const authorizationResult = authorization as Record<string, unknown>;
  if (authorizationResult.ok !== true) {
    return json(req, { ok: false, error_code: authorizationResult.error_code, status: authorizationResult.status,
      error: authorizationResult.error_code === "invalid_pin" ? "Your transaction PIN was not accepted. Check it and try again, or wait if it is locked." : "Utility purchase was not authorized" }, 200);
  }
  if (authorizationResult.duplicate === true) {
    return json(req, {
      ok: true,
      duplicate: true,
      purchase_id: purchaseId,
      paxi_reference: authorizationResult.paxi_reference || purchaseRow.paxi_reference,
      provider_reference: authorizationResult.provider_reference || purchaseRow.provider_reference,
      status: authorizationResult.status,
      reconciliation_required: ["submitting", "submission_unknown", "processing"].includes(String(authorizationResult.status)),
      resubmit_allowed: false,
    }, 202);
  }
  if (authorizationResult.status !== "funds_held") {
    return json(req, { ok: false, error: "Utility purchase was not authorized" }, 409);
  }

  const { data: claim, error: claimError } = await serviceClient.rpc("paxi_claim_utility_submission", { p_purchase_id: purchaseId });
  if (claimError) return json(req, { error: "Utility provider submission could not be claimed" }, 409);
  const claimResult = claim as Record<string, unknown>;
  if (claimResult.status !== "submitting" || claimResult.claimed !== true) {
    return json(req, {
      ok: true,
      duplicate: true,
      purchase_id: purchaseId,
      paxi_reference: claimResult.paxi_reference || purchaseRow.paxi_reference,
      provider_reference: claimResult.provider_reference || purchaseRow.provider_reference,
      status: claimResult.status,
      reconciliation_required: ["submitting", "submission_unknown", "processing"].includes(String(claimResult.status)),
      resubmit_allowed: false,
    }, 202);
  }

  const persistVerifiedRecipient = async (patch: Record<string, unknown>) => {
    const current = purchaseRow.recipient_metadata && typeof purchaseRow.recipient_metadata === "object" ? purchaseRow.recipient_metadata : {};
    const merged = Object.fromEntries(Object.entries({ ...current, ...patch }).filter(([, value]) => value !== undefined && value !== null && String(value).trim() !== ""));
    const { error } = await serviceClient.from("paxi_utility_purchases")
      .update({ recipient_metadata: merged })
      .eq("id", purchaseId)
      .eq("user_id", userData.user.id);
    if (error) throw new PreflightError("Verified customer details could not be saved");
    purchaseRow.recipient_metadata = merged;
  };

  const failBeforeProvider = async (message: string) => {
    const result = await serviceClient.rpc("paxi_fail_utility_purchase", {
      p_purchase_id: purchaseId,
      p_reason: message.slice(0, 180),
      p_metadata: { provider: "rizpay", stage: "preflight" },
    });
    return json(req, {
      ok: false,
      purchase_id: purchaseId,
      paxi_reference: purchaseRow.paxi_reference,
      status: result.data?.status || "failed",
      error: message,
      reconciliation_required: result.data?.status === "failed_pending_release",
      resubmit_allowed: result.data?.status === "failed",
    }, 409);
  };

  try {
    if (String(purchaseRow.provider).toLowerCase() !== "rizpay") throw new PreflightError("Selected provider is not available");

    const { data: biller, error: billerError } = await serviceClient.from("paxi_utility_billers")
      .select("id,provider,provider_biller_code,name,category,status")
      .eq("id", purchaseRow.biller_id).maybeSingle();
    if (billerError || !biller || String(biller.status) !== "active" || String(biller.provider).toLowerCase() !== "rizpay") {
      throw new PreflightError("This utility provider is no longer available");
    }

    const { data: product, error: productError } = await serviceClient.from("paxi_utility_products")
      .select("id,provider,provider_product_code,category,product_name,metadata,status,price_minor")
      .eq("id", purchaseRow.product_id).maybeSingle();
    if (productError || !product || String(product.status) !== "active" || String(product.provider).toLowerCase() !== "rizpay") {
      throw new PreflightError("The selected provider product is no longer available");
    }
    if (String(product.category) !== String(purchaseRow.category)) throw new PreflightError("The selected product does not match the purchase");

    const phoneCandidate = String(recipient.phone || userData.user.phone || "").trim();
    if (!nigerianPhone(phoneCandidate)) throw new PreflightError("Enter a valid Nigerian mobile number before paying");
    const providerInput: Record<string, unknown> = {
      phone_number: phoneCandidate,
      amount_minor: Number(purchaseRow.amount_minor),
      external_reference: purchaseRow.provider_reference,
      paxi_reference: purchaseRow.paxi_reference,
    };

    const selector = String(biller.provider_biller_code || "").trim().toUpperCase();
    const network = purchaseRow.category === "data" ? selector : String(purchaseRow.recipient_metadata?.network || product.metadata?.network || selector).trim().toUpperCase();
    if (purchaseRow.category === "airtime" || purchaseRow.category === "data") {
      if (!["MTN", "AIRTEL", "GLO", "9MOBILE"].includes(network)) throw new PreflightError("The selected mobile network is not available");
      providerInput.network = network;
    }

    if (purchaseRow.category === "electricity") {
      const meterNumber = String(recipient.meter_number || "").replace(/\D/g, "");
      const meterType = String(recipient.meter_type || "prepaid").toLowerCase();
      if (!/^\d{8,13}$/.test(meterNumber)) throw new PreflightError("Enter a valid meter number before paying");
      if (!["prepaid", "postpaid"].includes(meterType)) throw new PreflightError("Select a valid meter type");
      providerInput.meter_number = String(recipient.meter_number || "").replace(/\D/g, "");
      providerInput.meter_type = meterType;
      providerInput.amount_minor = Number(purchaseRow.amount_minor);

      const verification = await verifyCustomer("electricity", String(product.provider_product_code), { meter_number: meterNumber, meter_type: meterType });
      if (!verification.verified || String(verification.productId || product.provider_product_code) !== String(product.provider_product_code)) throw new PreflightError("The electricity meter could not be verified");
      const customer = (verification.customer || {}) as Record<string, unknown>;
      if (String(customer.meter_number || "").replace(/\D/g, "") !== meterNumber) throw new PreflightError("The verified meter does not match the payment");
      const detectedType = String(customer.meter_type || "").toLowerCase();
      if (detectedType && detectedType !== meterType) throw new PreflightError("The verified meter type does not match the payment");
      const min = Number((verification.price as Record<string, unknown> | null)?.min_amount);
      const max = Number((verification.price as Record<string, unknown> | null)?.max_amount);
      const requested = Number(purchaseRow.amount_minor) / 100;
      if (Number.isFinite(min) && requested < min) throw new PreflightError(`Electricity amount is below the provider minimum of ₦${min.toLocaleString("en-NG")}`);
      if (Number.isFinite(max) && requested > max) throw new PreflightError(`Electricity amount is above the provider maximum of ₦${max.toLocaleString("en-NG")}`);
      await persistVerifiedRecipient({
        meter_number: meterNumber,
        meter_type: meterType,
        customer_name: customer.customer_name ?? customer.name,
        address: customer.address,
        distributor: customer.distributor,
        verified_customer: customer,
        verified_at: new Date().toISOString(),
      });
    }

    if (purchaseRow.category === "cable") {
      const smartNumber = String(recipient.smartcard_number || "").replace(/\D/g, "");
      const service = String(product.metadata?.service || purchaseRow.recipient_metadata?.service || selector).trim().toUpperCase();
      if (!/^\d{6,14}$/.test(smartNumber)) throw new PreflightError("Enter a valid smart-card number before paying");
      if (!["DSTV", "GOTV", "STARTIMES"].includes(service)) throw new PreflightError("The selected Cable TV service is not available");
      providerInput.smart_number = String(recipient.smartcard_number || "").replace(/\D/g, "");
      providerInput.service = service;

      const verification = await verifyCustomer("cable", String(product.provider_product_code), { smart_number: smartNumber });
      if (!verification.verified || String(verification.productId || product.provider_product_code) !== String(product.provider_product_code)) throw new PreflightError("The Cable TV account could not be verified");
      const customer = (verification.customer || {}) as Record<string, unknown>;
      if (String(customer.smart_number || "").replace(/\D/g, "") !== smartNumber) throw new PreflightError("The verified smart-card does not match the payment");
      const verifiedAmount = Number((verification.price as Record<string, unknown> | null)?.amount);
      const bookedAmount = Number(purchaseRow.amount_minor) / 100;
      if (Number.isFinite(verifiedAmount) && Math.round(verifiedAmount * 100) !== Number(purchaseRow.amount_minor)) throw new PreflightError("The Cable TV package price changed. Review the current package again");
      await persistVerifiedRecipient({
        smartcard_number: smartNumber,
        customer_name: customer.customer_name ?? customer.name,
        current_bouquet: customer.current_bouquet,
        due_date: customer.due_date,
        verified_customer: customer,
        verified_at: new Date().toISOString(),
      });
      providerInput.amount_minor = bookedAmount * 100;
    }

    // Data and Cable TV are fixed-price catalogue products. Re-read the live
    // product immediately before submission so an old catalogue price cannot
    // be charged without a fresh review.
    if (purchaseRow.category === "data" || purchaseRow.category === "cable") {
      const liveProduct = await getLiveProduct(purchaseRow.category as any, String(product.provider_product_code), selector);
      if (!liveProduct) throw new PreflightError("The selected provider product is no longer available");
      const livePrice = Number(liveProduct.attributes?.price?.amount);
      if (!Number.isFinite(livePrice) || Math.round(livePrice * 100) !== Number(purchaseRow.amount_minor)) {
        throw new PreflightError("The provider price changed. Please review the current product again");
      }
    }

    // Only this call can create the provider transaction. Any network/5xx
    // uncertainty is treated as unknown and must never be retried automatically.
    // If the outcome is uncertain, no duplicate purchase will be attempted.
    const result = await rizPurchase(purchaseRow.category as any, String(product.provider_product_code), providerInput);
    if (!result.providerTransactionId || !result.providerReference || result.currency !== "NGN" || !["successful", "pending", "failed", "reversed", "unknown"].includes(result.status)) {
      throw new RizPayProviderError("RizPay returned incomplete transaction evidence", { ambiguous: true });
    }
    if (result.providerReference !== String(purchaseRow.provider_reference)) throw new RizPayProviderError("RizPay external reference mismatch", { ambiguous: true });
    if (result.amountMinor !== null && Number(result.amountMinor) !== Number(purchaseRow.amount_minor)) throw new RizPayProviderError("RizPay amount mismatch", { ambiguous: true });
    if (result.totalDebitMinor !== null && Number(result.totalDebitMinor) < Number(purchaseRow.amount_minor)) throw new RizPayProviderError("RizPay debit evidence is invalid", { ambiguous: true });

    const applied = await serviceClient.rpc("paxi_apply_utility_provider_status", {
      p_purchase_id: purchaseId,
      p_provider_status: result.status === "successful" ? "success" : result.status,
      p_provider_reference: result.providerReference,
      p_provider_id: result.providerTransactionId,
      p_provider_event_id: `rizpay:${result.providerTransactionId}:${result.status}`,
      p_amount_minor: result.amountMinor,
      p_currency: result.currency,
      p_provider_metadata: { ...result.metadata, provider_fee_minor: result.providerFeeMinor, total_debit_minor: result.totalDebitMinor },
    });
    if (applied.error) throw new RizPayProviderError("Financial state could not be finalized after provider submission", { ambiguous: true });

    return json(req, {
      ok: true,
      purchase_id: purchaseId,
      paxi_reference: purchaseRow.paxi_reference,
      provider_reference: purchaseRow.provider_reference,
      provider_transaction_id: result.providerTransactionId,
      status: result.status === "successful" ? "completed" : result.status === "pending" ? "processing" : result.status,
      provider: "rizpay",
      metadata: result.metadata,
      reconciliation_required: result.status === "unknown",
    });
  } catch (error) {
    if (error instanceof PreflightError) return await failBeforeProvider(error.message);
    if (error instanceof RizPayProviderError && !error.ambiguous) return await failBeforeProvider(error.message);
    await serviceClient.rpc("paxi_mark_utility_submission_unknown", {
      p_purchase_id: purchaseId,
      p_reason: error instanceof RizPayProviderError ? "provider_ambiguous_error" : "provider_submission_uncertain",
      p_metadata: { provider: "rizpay", provider_error: error instanceof Error ? error.message.slice(0, 160) : "unknown" },
    });
    return json(req, {
      ok: true,
      purchase_id: purchaseId,
      paxi_reference: purchaseRow.paxi_reference,
      status: "submission_unknown",
      reconciliation_required: true,
      resubmit_allowed: false,
      message: "Provider outcome is uncertain. Your held funds remain protected while the original provider reference is reconciled.",
    }, 202);
  }
});
