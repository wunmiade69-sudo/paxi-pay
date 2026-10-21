import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";
import { verifyCustomer, rizpayConfigured } from "../_shared/rizpayProvider.ts";

function cors(req: Request) {
  const origin = req.headers.get("origin") || "";
  const app = (Deno.env.get("PAXI_APP_URL") || "").replace(/\/$/, "");
  const native = ["https://localhost", "capacitor://localhost"].includes(origin);
  const allowed = native || origin === app || (!app && /^https?:\/\/localhost(?::\d+)?$/.test(origin));
  return { ...(allowed ? { "Access-Control-Allow-Origin": origin, Vary: "Origin" } : {}), "Access-Control-Allow-Headers": "authorization,apikey,content-type,x-client-info", "Access-Control-Allow-Methods": "POST,OPTIONS", "Cache-Control": "no-store" };
}
function json(req: Request, body: Record<string, unknown>, status = 200) { return new Response(JSON.stringify(body), { status, headers: { ...cors(req), "Content-Type": "application/json" } }); }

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
  const category = String(body?.category || "").toLowerCase();
  if (!["electricity", "cable"].includes(category)) return json(req, { error: "Customer verification is only required for electricity and cable" }, 400);
  const input = body?.customer && typeof body.customer === "object" ? body.customer : {};
  const productId = String(input.product_id || "").trim();
  if (!productId) return json(req, { error: "A live provider product is required" }, 400);

  const userClient = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false }, global: { headers: { Authorization: auth } } });
  const { data: userData, error: userError } = await userClient.auth.getUser();
  if (userError || !userData.user?.id) return json(req, { error: "Authentication required" }, 401);
  const serviceClient = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: allowed } = await serviceClient.rpc("paxi_rate_limit_consume", { p_subject_user_id: userData.user.id, p_operation: `utility_validation_${category}`, p_limit: 20, p_window_seconds: 60 });
  if (allowed !== true) return json(req, { error: "Too many validation attempts" }, 429);

  try {
    const result = await verifyCustomer(category as any, productId, input);
    if (!result.verified) return json(req, { ok: false, verified: false, error: "Provider could not verify the customer" }, 422);
    if (String(result.productId || productId) !== productId) return json(req, { ok: false, verified: false, error: "Provider verification did not match the selected service" }, 422);

    const customer = (result.customer || {}) as Record<string, unknown>;
    if (category === "electricity") {
      const returnedMeter = String(customer.meter_number || "").replace(/\D/g, "");
      const requestedMeter = String(input.meter_number || "").replace(/\D/g, "");
      if (!returnedMeter || returnedMeter !== requestedMeter) return json(req, { ok: false, verified: false, error: "Provider verification did not match the meter" }, 422);
      const returnedType = String(customer.meter_type || "").toLowerCase();
      const requestedType = String(input.meter_type || "prepaid").toLowerCase();
      if (returnedType && returnedType !== requestedType) return json(req, { ok: false, verified: false, error: "The selected meter type does not match the verified meter" }, 422);
    } else {
      const returnedSmart = String(customer.smart_number || "").replace(/\D/g, "");
      const requestedSmart = String(input.smart_number || "").replace(/\D/g, "");
      if (!returnedSmart || returnedSmart !== requestedSmart) return json(req, { ok: false, verified: false, error: "Provider verification did not match the smart card" }, 422);
    }

    return json(req, { ok: true, verified: true, customer: result.customer, price: result.price, provider: "rizpay", product_id: productId });
  } catch (error) {
    return json(req, { ok: false, verified: false, error: error instanceof Error ? error.message : "Provider verification failed" }, 502);
  }
});
