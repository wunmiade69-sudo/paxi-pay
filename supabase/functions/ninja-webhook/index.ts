import "jsr:@supabase/functions-js/edge-runtime.d.ts";
Deno.serve(async () => new Response(JSON.stringify({
  ok:false,
  retired:true,
  error:"Legacy Ninja KYC webhook has been retired."
}),{status:410,headers:{"Content-Type":"application/json","Cache-Control":"no-store"}}));