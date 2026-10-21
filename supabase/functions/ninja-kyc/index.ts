import "jsr:@supabase/functions-js/edge-runtime.d.ts";
Deno.serve(async () => new Response(JSON.stringify({
  ok:false,
  retired:true,
  error:"Legacy Ninja KYC has been retired. Submit KYC through the current manual-review flow."
}),{status:410,headers:{"Content-Type":"application/json","Cache-Control":"no-store"}}));