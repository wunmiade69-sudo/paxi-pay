import "jsr:@supabase/functions-js/edge-runtime.d.ts";
Deno.serve(async (_req) => new Response(JSON.stringify({
  error: "Automated KYC is retired. PAXI uses manual compliance review."
}), { status: 410, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } }));