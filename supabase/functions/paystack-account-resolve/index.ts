import "jsr:@supabase/functions-js/edge-runtime.d.ts";
// Intentionally disabled by the owner. No provider calls or ledger writes.
Deno.serve((req) => {
 const origin=req.headers.get("origin")||"";
 const app=(Deno.env.get("PAXI_APP_URL")||"").replace(/\/$/,"");
 const allowed=["https://localhost","capacitor://localhost","https://paxi-pay2.netlify.app",app].filter(Boolean).includes(origin);
 const headers={"Content-Type":"application/json","Cache-Control":"no-store","Access-Control-Allow-Methods":"GET,POST,OPTIONS","Access-Control-Allow-Headers":"authorization,apikey,content-type,x-client-info",...(allowed?{"Access-Control-Allow-Origin":origin,Vary:"Origin"}:{})};
 if(req.method==="OPTIONS")return new Response(null,{status:204,headers});
 return new Response(JSON.stringify({ok:false,disabled:true,ignored:false,provider:"paystack",error:"Paystack is disabled. Use Flutterwave receiving accounts."}),{status:410,headers});
});

