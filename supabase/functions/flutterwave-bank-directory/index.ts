import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";
import { configured, getAccessToken, flutterwaveMode, requestJson, safeProviderMessage } from "./_shared/flutterwave.ts";
import { corsHeaders, corsJson } from "./_shared/cors.ts";

async function authUser(request: Request, url: string, pub: string) {
  const auth = request.headers.get("Authorization");
  if (!auth?.startsWith("Bearer ")) return null;
  const userClient = createClient(url, pub, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: auth } },
  });
  const { data, error } = await userClient.auth.getUser();
  if (error || !data.user?.id) return null;
  return { user: data.user };
}

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: corsHeaders(request, "GET, OPTIONS") });
  if (request.method !== "GET") return corsJson(request, { error: "Method not allowed" }, 405);
  const url = Deno.env.get("SUPABASE_URL") ?? "";
  const pub = Deno.env.get("SUPABASE_ANON_KEY") ?? Deno.env.get("SUPABASE_PUBLISHABLE_KEY") ?? "";
  const service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
  if (!url || !pub || !service || !configured()) return corsJson(request, { error: "Flutterwave server configuration is incomplete" }, 503);
  const actor = await authUser(request, url, pub);
  if (!actor) return corsJson(request, { error: "Authentication required" }, 401);
  const svc = createClient(url, service, { auth: { persistSession: false, autoRefreshToken: false } });

  const { data: cached, error: cachedError } = await svc.from("paxi_bank_directory")
    .select("id,code,name,slug,active,currency,bank_type,provider_bank_id,metadata,synced_at")
    .eq("provider", "flutterwave").eq("currency", "NGN").eq("bank_type", "nuban").eq("active", true).eq("is_deleted", false)
    .order("name", { ascending: true }).limit(1000);
  if (cachedError) return corsJson(request, { error: "Bank directory is unavailable" }, 503);
  const newest = (cached ?? []).reduce((v, row) => Math.max(v, Date.parse(String(row.synced_at ?? "")) || 0), 0);
  if ((cached?.length ?? 0) > 0 && newest > Date.now() - 10 * 60 * 1000) {
    console.info("[flutterwave-bank-directory] success", { status: 200, source: "cache", bank_count: cached.length });
    return corsJson(request, { ok: true, source: "cache", provider: "flutterwave", banks: cached });
  }

  const rl = await svc.rpc("paxi_rate_limit_consume", { p_subject_user_id: actor.user.id, p_operation: "flutterwave_bank_directory_sync", p_limit: 6, p_window_seconds: 3600 });
  if (rl.error || rl.data !== true) return corsJson(request, { error: "Bank directory rate limit exceeded" }, 429);

  try {
    const token = await getAccessToken();
    const rows: any[] = [];
    for (let page = 1; page <= 20; page += 1) {
      const { response, body } = await requestJson(`/banks?country=NG&page=${page}&size=100`, token, { method: "GET" });
      if (!response.ok || body.status !== "success" || !Array.isArray(body.data)) throw new Error(safeProviderMessage(body, `Flutterwave bank directory unavailable (${response.status})`));
      rows.push(...body.data);
      if (body.data.length < 100) break;
    }
    const seen = new Set<string>();
    const normalized = rows.filter((bank) => {
      const code = String(bank?.code ?? bank?.bank_code ?? "").trim();
      const name = String(bank?.name ?? bank?.bank_name ?? "").trim();
      const currency = String(bank?.currency ?? "NGN").toUpperCase();
      if (!code || !name || currency !== "NGN" || seen.has(code)) return false;
      seen.add(code); return true;
    }).map((bank) => ({
      provider: "flutterwave",
      provider_bank_id: null,
      code: String(bank.code ?? bank.bank_code).trim().slice(0, 40),
      name: String(bank.name ?? bank.bank_name).trim().slice(0, 160),
      slug: typeof bank.slug === "string" ? bank.slug.slice(0, 160) : null,
      longcode: typeof bank.longcode === "string" ? bank.longcode.slice(0, 80) : null,
      gateway: typeof bank.gateway === "string" ? bank.gateway.slice(0, 80) : null,
      country: "Nigeria",
      currency: "NGN",
      bank_type: "nuban",
      active: true,
      is_deleted: false,
      metadata: { flutterwave_bank_id: bank.id ?? null, bank_type: bank.type ?? null },
      provider_updated_at: typeof bank.updated_at === "string" ? bank.updated_at : typeof bank.updatedAt === "string" ? bank.updatedAt : null,
      synced_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    }));
    if (!normalized.length) return corsJson(request, { error: "Flutterwave returned no active Nigerian banks" }, 502);
    const deactivate = await svc.from("paxi_bank_directory").update({ active: false, synced_at: new Date().toISOString(), updated_at: new Date().toISOString() }).eq("provider", "flutterwave").eq("currency", "NGN").eq("bank_type", "nuban");
    if (deactivate.error) return corsJson(request, { error: "Bank directory cache could not be refreshed" }, 503);
    const upsert = await svc.from("paxi_bank_directory").upsert(normalized, { onConflict: "provider,code" });
    if (upsert.error) return corsJson(request, { error: "Bank directory cache could not be updated" }, 503);
    const { data: fresh, error: freshError } = await svc.from("paxi_bank_directory")
      .select("id,code,name,slug,active,currency,bank_type,provider_bank_id,metadata,synced_at")
      .eq("provider", "flutterwave").eq("currency", "NGN").eq("bank_type", "nuban").eq("active", true).eq("is_deleted", false)
      .order("name", { ascending: true }).limit(1000);
    if (freshError) return corsJson(request, { error: "Bank directory is unavailable" }, 503);
    console.info("[flutterwave-bank-directory] success", { status: 200, source: "provider", bank_count: (fresh ?? []).length });
    return corsJson(request, { ok: true, source: "provider", mode: flutterwaveMode(), banks: fresh ?? [] });
  } catch (error) {
    return corsJson(request, { error: error instanceof Error ? error.message.slice(0, 180) : "Bank directory request failed" }, 502);
  }
});
