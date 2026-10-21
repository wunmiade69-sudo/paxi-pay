const LOCAL_ORIGIN = "http://localhost:5173";
const PRODUCTION_ORIGIN = "https://paxi-pay2.netlify.app";

function configuredAppOrigin(): string {
  return (Deno.env.get("PAXI_APP_URL") ?? "").trim().replace(/\/+$/, "");
}

export function corsHeaders(request: Request, methods = "GET, POST, OPTIONS"): Headers {
  const origin = (request.headers.get("origin") ?? "").trim();
  const appOrigin = configuredAppOrigin();
  const allowed = origin === "https://localhost" || origin === "capacitor://localhost" || origin === LOCAL_ORIGIN || origin === PRODUCTION_ORIGIN || (appOrigin !== "" && origin === appOrigin);

  const headers = new Headers({
    "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info, traceparent, tracestate, baggage",
    "Access-Control-Allow-Methods": methods,
    "Cache-Control": "no-store",
  });

  if (allowed) {
    headers.set("Access-Control-Allow-Origin", origin);
    headers.set("Vary", "Origin");
  }
  return headers;
}

export function corsJson(
  request: Request,
  body: Record<string, unknown>,
  status = 200,
  methods = "GET, POST, OPTIONS",
): Response {
  const headers = corsHeaders(request, methods);
  headers.set("Content-Type", "application/json");
  return new Response(JSON.stringify(body), { status, headers });
}
