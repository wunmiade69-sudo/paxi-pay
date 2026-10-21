import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";
import { listAllCatalogueDetailed, rizpayConfigured, rizpayMode } from "../_shared/rizpayProvider.ts";

const CATEGORIES = ["airtime", "data", "electricity", "cable"] as const;
function cors(req: Request) {
  const origin = req.headers.get("origin") || "";
  const app = (Deno.env.get("PAXI_APP_URL") || "").replace(/\/$/, "");
  const native = ["https://localhost", "capacitor://localhost"].includes(origin);
  const allowed = native || origin === app || (!app && /^https?:\/\/localhost(?::\d+)?$/.test(origin));
  return { ...(allowed ? { "Access-Control-Allow-Origin": origin, Vary: "Origin" } : {}), "Access-Control-Allow-Headers": "authorization,apikey,content-type,x-client-info", "Access-Control-Allow-Methods": "GET,POST,OPTIONS", "Cache-Control": "no-store" };
}
function json(req: Request, body: Record<string, unknown>, status = 200) { return new Response(JSON.stringify(body), { status, headers: { ...cors(req), "Content-Type": "application/json" } }); }
function billerCode(category: string, attrs: Record<string, any>) {
  if (category === "airtime" || category === "data") return String(attrs.network || "").trim().toUpperCase();
  if (category === "cable") return String(attrs.service || "").trim().toUpperCase();
  const s = String(attrs.distributor || "").trim();
  const m = s.match(/\b(IKEDC|EKEDC|AEDC|KEDC|JEDC|IBEDC|KAEDC|EEDC|PhED|BEDC|ABA|YEDC)\b/i);
  return (m?.[1] || s).trim();
}
function billerName(category: string, attrs: Record<string, any>) {
  if (category === "airtime" || category === "data") return String(attrs.network || attrs.display_name || "Network").trim();
  if (category === "cable") return String(attrs.service || attrs.display_name || "Cable provider").trim();
  return String(attrs.distributor || attrs.display_name || "Electricity provider").trim();
}
function moneyMinor(value: unknown) { const n = Number(value); return Number.isFinite(n) ? Math.round(n * 100) : 0; }
function parseRequest(req: Request) {
  return (async () => {
    if (req.method === "GET") { const url = new URL(req.url); return { category: url.searchParams.get("category")?.toLowerCase() || "", refresh: url.searchParams.get("refresh") !== "false" }; }
    try { const body = await req.json(); return { category: String(body?.category || "").toLowerCase(), refresh: body?.refresh !== false }; }
    catch { return { category: "", refresh: true }; }
  })();
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors(req) });
  if (!["GET", "POST"].includes(req.method)) return json(req, { error: "Method not allowed" }, 405);
  if (!rizpayConfigured()) return json(req, { ok: false, provider_connected: false, error: "RizPay provider is not configured" }, 503);
  const url = Deno.env.get("SUPABASE_URL") || "", anonKey = Deno.env.get("SUPABASE_ANON_KEY") || Deno.env.get("SUPABASE_PUBLISHABLE_KEY") || "", serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
  const auth = req.headers.get("Authorization");
  if (!url || !anonKey || !serviceKey || !auth?.startsWith("Bearer ")) return json(req, { error: "Authentication required" }, 401);
  const userClient = createClient(url, anonKey, { auth: { persistSession: false, autoRefreshToken: false }, global: { headers: { Authorization: auth } } });
  const serviceClient = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: userData, error: userError } = await userClient.auth.getUser();
  if (userError || !userData.user?.id) return json(req, { error: "Authentication required" }, 401);
  const { category: requested } = await parseRequest(req);
  const categories = requested && CATEGORIES.includes(requested as any) ? [requested as typeof CATEGORIES[number]] : [...CATEGORIES];
  const syncStartedAt = new Date().toISOString();
  const categoryResults: Record<string, unknown>[] = [];

  for (const category of categories) {
    const result = await listAllCatalogueDetailed(category);
    if (result.items.length > 0) {
      for (const product of result.items) {
        const attrs = product.attributes || {};
        const code = billerCode(category, attrs);
        if (!code) continue;
        const name = billerName(category, attrs);
        const { data: biller, error: billerError } = await serviceClient.from("paxi_utility_billers").upsert({
          provider: "rizpay", provider_biller_code: code, name, category, status: "active",
          metadata: { provider: "rizpay", source_product_type: product.type, network: attrs.network || null, distributor: attrs.distributor || null, service: attrs.service || null },
          last_synced_at: syncStartedAt, updated_at: syncStartedAt,
        }, { onConflict: "provider,category,provider_biller_code" }).select("id").single();
        if (billerError || !biller?.id) throw new Error("Unable to sync RizPay biller catalogue");

        const price = attrs.price || {};
        const basis = String(price.basis || "").toLowerCase();
        const amount = basis === "fixed" ? price.amount : price.min_amount;
        const priceMinor = moneyMinor(amount);
        if (!priceMinor || priceMinor <= 0) continue;
        const row = {
          biller_id: biller.id, provider: "rizpay", provider_product_code: product.id, category,
          product_name: String(attrs.display_name || attrs.package || attrs.bundle_size || name),
          description: String(attrs.bundle_type || attrs.description || "").trim() || null,
          volume: attrs.bundle_size ? String(attrs.bundle_size) : null,
          duration_days: (String(attrs.duration || "").match(/(\d+)/)?.[1] ? Number(String(attrs.duration).match(/(\d+)/)[1]) : null),
          price_minor: priceMinor, status: "active", metadata: {
            provider: "rizpay", product_type: product.type, network: attrs.network || null, distributor: attrs.distributor || null, service: attrs.service || null,
            bundle_type: attrs.bundle_type || null, min_amount: attrs.min_amount || price.min_amount || null, max_amount: attrs.max_amount || price.max_amount || null,
            price_basis: basis || null, reference_price: attrs.reference_price || null, updated_at: attrs.updated_at || null,
          }, last_synced_at: syncStartedAt, updated_at: syncStartedAt,
        };
        const { error: productError } = await serviceClient.from("paxi_utility_products").upsert(row, { onConflict: "provider,provider_product_code" });
        if (productError) throw new Error("Unable to sync RizPay product catalogue");
      }
    }
    // Never deactivate the previous live catalogue after a partial provider outage.
    // Only a complete selector sweep can prove a catalogue snapshot is authoritative.
    if (result.complete && result.items.length > 0) {
      await serviceClient.from("paxi_utility_products").update({ status: "inactive", updated_at: new Date().toISOString() }).eq("provider", "rizpay").eq("category", category).lt("last_synced_at", syncStartedAt);
      await serviceClient.from("paxi_utility_billers").update({ status: "inactive", updated_at: new Date().toISOString() }).eq("provider", "rizpay").eq("category", category).lt("last_synced_at", syncStartedAt);
    }
    categoryResults.push({ category, provider: "rizpay", complete: result.complete, failed_selectors: result.failedSelectors, products_received: result.items.length });
  }

  const { data: billers } = await serviceClient.rpc("paxi_list_utility_billers", { p_category: requested || null });
  const { data: products } = await serviceClient.rpc("paxi_list_utility_products", { p_biller_id: null, p_category: requested || null });
  return json(req, { ok: true, provider: "rizpay", mode: rizpayMode(), synced_at: syncStartedAt, categories: categoryResults, billers: Array.isArray(billers) ? billers : [], products: Array.isArray(products) ? products : [] });
});
