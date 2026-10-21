import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const ALLOWED = new Set([
  "utilities-purchase",
  "utilities-status",
  "utilities-validate",
  "utilities-directory",
]);

function cors(req: Request) {
  const origin = req.headers.get("origin") || "";
  const allowed = ["https://localhost","capacitor://localhost"].includes(origin) || origin === "https://xi-pay.netlify.app" ||
    origin === "https://i-pay1.netlify.app" ||
    /^https?:\/\/localhost(?::\d+)?$/.test(origin);
  return {
    ...(allowed ? { "Access-Control-Allow-Origin": origin, Vary: "Origin" } : {}),
    "Access-Control-Allow-Headers": "authorization,apikey,content-type,x-client-info",
    "Access-Control-Allow-Methods": "POST,OPTIONS",
    "Cache-Control": "no-store",
  };
}

function json(req: Request, body: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...cors(req), "Content-Type": "application/json" },
  });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors(req) });
  if (req.method !== "POST") return json(req, { error: "Method not allowed" }, 405);

  const auth = req.headers.get("Authorization");
  if (!auth?.startsWith("Bearer ")) return json(req, { error: "Authentication required" }, 401);

  let body: any;
  try { body = await req.json(); } catch { return json(req, { error: "Invalid JSON request" }, 400); }

  const target = String(body?.target || "").trim();
  if (!ALLOWED.has(target)) return json(req, { error: "Unsupported utility operation" }, 400);

  const supabaseUrl = (Deno.env.get("SUPABASE_URL") || "").replace(/\/$/, "");
  if (!supabaseUrl) return json(req, { error: "Supabase service URL is not configured" }, 503);

  const targetBody = body?.body && typeof body.body === "object" ? body.body : {};
  const response = await fetch(`${supabaseUrl}/functions/v1/${target}`, {
    method: "POST",
    headers: {
      Authorization: auth,
      apikey: req.headers.get("apikey") || "",
      "Content-Type": "application/json",
      "x-client-info": req.headers.get("x-client-info") || "",
    },
    body: JSON.stringify(targetBody),
  });

  const text = await response.text();
  return new Response(text, {
    status: response.status,
    headers: { ...cors(req), "Content-Type": response.headers.get("Content-Type") || "application/json" },
  });
});
