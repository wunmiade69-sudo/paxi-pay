import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";
import { webhookSignature, constantTimeEqual } from "../_shared/rizpayProvider.ts";

function json(b: Record<string, unknown>, s = 200) {
  return new Response(JSON.stringify(b), { status: s, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });
}
function cleanText(value: unknown, max = 240) { return typeof value === "string" ? value.trim().slice(0, max) : ""; }
function normalizedStatus(transaction: Record<string, any>, eventType: string) {
  const raw = cleanText(transaction.status || eventType.replace(/^transaction\./i, ""), 64).toLowerCase();
  if (["successful", "success", "completed", "complete"].includes(raw)) return "success";
  if (["failed", "failure", "declined", "rejected", "error"].includes(raw)) return "failed";
  if (["reversed", "reverse", "reversal"].includes(raw)) return "reversed";
  if (["pending", "processing", "queued", "initiated", "ongoing"].includes(raw)) return raw;
  return raw || "unknown";
}
async function sha256Hex(value: string) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  const secret = (Deno.env.get("RIZPAY_WEBHOOK_SECRET") || "").trim();
  if (!secret) return json({ error: "Webhook secret not configured" }, 503);

  const ts = cleanText(req.headers.get("X-RizPay-Timestamp") || req.headers.get("x-rizpay-timestamp"), 40);
  const signature = (cleanText(req.headers.get("X-RizPay-Signature") || req.headers.get("x-rizpay-signature"), 240)).replace(/^sha256=/, "");
  if (!/^\d{10}$/.test(ts) || !/^[a-fA-F0-9]{64}$/.test(signature)) return json({ error: "Missing webhook signature headers" }, 401);

  const age = Math.abs(Math.floor(Date.now() / 1000) - Number(ts));
  if (!Number.isFinite(age) || age > 300) return json({ error: "Webhook timestamp expired" }, 401);

  const raw = await req.text();
  const expected = await webhookSignature(ts,raw,secret);
  if (!constantTimeEqual(expected, signature.toLowerCase())) return json({ error: "Invalid webhook signature" }, 401);

  let body: Record<string, any>;
  try { body = JSON.parse(raw); } catch { return json({ error: "Invalid webhook body" }, 400); }

  const eventId = cleanText(body?.id, 160);
  const eventType = cleanText(body?.type, 120);
  if (!["transaction.pending", "transaction.successful", "transaction.failed", "transaction.reversed"].includes(eventType)) return json({ ok: true, ignored: true, reason: "unsupported_event" });
  const transaction = (body?.data?.object && typeof body.data.object === "object") ? body.data.object : (body?.data && typeof body.data === "object" ? body.data : body);
  const providerId = cleanText(transaction?.id, 160);
  const providerRef = cleanText(transaction?.reference || transaction?.external_reference, 160);
  const providerStatus = normalizedStatus(transaction, eventType);
  const rawAmount = transaction?.amount ?? transaction?.price?.product_amount;
  const parsedAmount = Number(rawAmount);
  const amountMinor = Number.isFinite(parsedAmount) && parsedAmount > 0 ? Math.round(parsedAmount * 100) : null;
  const currency = cleanText(transaction?.currency || "NGN", 8).toUpperCase();
  const providerRizpayReference = cleanText(transaction?.rizpay_reference, 160);
  const token = cleanText(transaction?.token, 1024);
  const units = transaction?.units ?? transaction?.kwh ?? null;
  const rawTransactionStatus = cleanText(transaction?.status, 64);
  const metadata = {
    provider: "rizpay",
    event_id: eventId,
    ...(eventType ? { event_type: eventType } : {}),
    ...(providerRizpayReference ? { rizpay_reference: providerRizpayReference } : {}),
    ...(token ? { token } : {}),
    ...(units !== null && units !== undefined && units !== "" ? { units } : {}),
    ...(rawTransactionStatus ? { raw_status: rawTransactionStatus } : {}),
  };

  if (!eventId || !providerId || !providerRef) return json({ error: "Invalid webhook payload" }, 400);

  const url = Deno.env.get("SUPABASE_URL") || "";
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
  if (!url || !serviceKey) return json({ error: "Server configuration incomplete" }, 503);
  const supabase = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });

  let existing: any = null;
  try {
    const found = await supabase.from("paxi_rizpay_webhook_events").select("event_id,processing_status").eq("event_id", eventId).maybeSingle();
    if (found.error) throw found.error;
    existing = found.data;
  } catch {
    return json({ error: "Webhook audit lookup failed" }, 503);
  }
  if (existing && ["processed", "ignored"].includes(existing.processing_status)) return json({ ok: true, duplicate: true, event_id: eventId, status: existing.processing_status });

  const payloadHash = await sha256Hex(raw);
  if (!existing) {
    const inserted = await supabase.from("paxi_rizpay_webhook_events").insert({
      event_id: eventId,
      event_type: eventType || "unknown",
      provider_transaction_id: providerId,
      merchant_reference: providerRef,
      signature_verified: true,
      processing_status: "received",
      payload_sha256: payloadHash,
      metadata,
    });
    if (inserted.error && inserted.error.code !== "23505") return json({ error: "Webhook audit write failed" }, 503);
    if (inserted.error?.code === "23505") {
      const duplicate = await supabase.from("paxi_rizpay_webhook_events").select("event_id,processing_status").eq("event_id", eventId).maybeSingle();
      if (duplicate.data && ["processed", "ignored"].includes(duplicate.data.processing_status)) return json({ ok: true, duplicate: true, event_id: eventId, status: duplicate.data.processing_status });
    }
  }

  try {
    let query = supabase.from("paxi_utility_purchases").select("id,provider_reference,provider_transaction_id,amount_minor,currency").eq("provider", "rizpay").limit(1);
    query = query.eq("provider_transaction_id", providerId);
    let { data: purchase } = await query.maybeSingle();
    if (!purchase) {
      const byReference = await supabase.from("paxi_utility_purchases").select("id,provider_reference,provider_transaction_id,amount_minor,currency").eq("provider", "rizpay").eq("provider_reference", providerRef).limit(1).maybeSingle();
      purchase = byReference.data;
    }

    if (!purchase) {
      await supabase.from("paxi_rizpay_webhook_events").update({ processing_status: "ignored", error_message: "No matching utility purchase", processed_at: new Date().toISOString() }).eq("event_id", eventId);
      return json({ ok: true, ignored: true, event_id: eventId, reason: "purchase_not_found" });
    }

    if (providerRef !== purchase.provider_reference || (purchase.provider_transaction_id && providerId !== purchase.provider_transaction_id)
      || !Number.isSafeInteger(amountMinor) || amountMinor !== Number(purchase.amount_minor) || currency !== purchase.currency)
      throw new Error("Provider webhook evidence does not match original purchase");
    const applied = await supabase.rpc("paxi_apply_utility_provider_status", {
      p_purchase_id: purchase.id,
      p_provider_status: providerStatus,
      p_provider_reference: providerRef || purchase.provider_reference,
      p_provider_id: providerId,
      p_provider_event_id: eventId,
      p_amount_minor: amountMinor,
      p_currency: currency,
      p_provider_metadata: metadata,
    });
    if (applied.error) throw new Error("Webhook state application failed");

    await supabase.from("paxi_rizpay_webhook_events").update({ processing_status: "processed", processed_at: new Date().toISOString(), error_message: null, metadata: { ...metadata, applied_status: applied.data?.status || providerStatus } }).eq("event_id", eventId);
    return json({ ok: true, processed: true, event_id: eventId, status: applied.data?.status || providerStatus });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Webhook processing failed";
    await supabase.from("paxi_rizpay_webhook_events").update({ processing_status: "failed", error_message: message.slice(0, 500) }).eq("event_id", eventId);
    return json({ error: "Webhook processing failed", event_id: eventId }, 503);
  }
});
