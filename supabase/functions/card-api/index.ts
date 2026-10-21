import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

function cors(req:Request){const origin=req.headers.get("origin")||"";const app=String(Deno.env.get("PAXI_APP_URL")||"").replace(/\/$/,"");const allowed=["https://localhost","capacitor://localhost","https://xi-pay.netlify.app"].includes(origin)||Boolean(app&&app===origin);return {...(allowed?{"Access-Control-Allow-Origin":origin}:{}),Vary:"Origin","Access-Control-Allow-Headers":"authorization,apikey,content-type,x-client-info","Access-Control-Allow-Methods":"POST,OPTIONS"};}
const json=(req:Request,b:Record<string,unknown>,s=200)=>new Response(JSON.stringify(b),{status:s,headers:{...cors(req),"Content-Type":"application/json","Cache-Control":"no-store"}});
const env=(n:string,fallback="")=>String(Deno.env.get(n)||fallback).trim();
const configured=()=>env("CARD_PROVIDER").toLowerCase()==="flutterwave"&&!!env("FLW_SECRET_KEY")&&env("FLW_VIRTUAL_CARDS_ENABLED").toLowerCase()==="true";
function providerBase(){return env("FLW_CARD_BASE_URL","https://api.flutterwave.com/v3").replace(/\/$/,"")}

async function provider(path:string,options:RequestInit={}){
  const controller=new AbortController();
  const timer=setTimeout(()=>controller.abort(),20000);
  try {
    const r=await fetch(`${providerBase()}${path}`,{...options,signal:controller.signal,headers:{Authorization:`Bearer ${env("FLW_SECRET_KEY")}`,"Content-Type":"application/json",...(options.headers||{})}});
    const text=await r.text();
    let body:any={};
    try{body=text?JSON.parse(text):{}}catch{
      const err:any=new Error("Card provider returned an invalid response"); err.ambiguous=true; throw err;
    }
    if(!r.ok||body.status==="failed") {
      const err:any=new Error(String(body.message||`Card provider request failed (${r.status})`).slice(0,180));
      err.httpStatus=r.status;
      err.providerBody=body;
      err.providerReference=String(body?.data?.id||body?.data?.reference||"");
      err.ambiguous=!r.ok && (r.status===408||r.status===409||r.status===425||r.status===429||r.status>=500);
      throw err;
    }
    return {...body,__httpStatus:r.status};
  } catch (error) {
    const caught:any = error;
    if(caught?.name==="AbortError") { const err:any=new Error("Card provider request timed out"); err.ambiguous=true; throw err; }
    throw error;
  } finally { clearTimeout(timer); }
}
function safeProviderCard(raw:any){const d=raw?.data||raw||{};return {provider_card_id:String(d.id||d.card_id||""),brand:d.brand||d.card_type||"virtual",last4:String(d.last4||d.last_four_digits||"").slice(-4)||null,exp_month:d.exp_month?Number(d.exp_month):null,exp_year:d.exp_year?Number(d.exp_year):null,status:String(d.status||"active").toLowerCase()==="blocked"?"blocked":"active",masked_number:d.masked_number||d.card_number_masked||null}}
Deno.serve(async req=>{if(req.method==="OPTIONS")return new Response(null,{status:204,headers:cors(req)});if(req.method!=="POST")return json(req,{error:"Method not allowed"},405);
 const url=env("SUPABASE_URL"),anon=env("SUPABASE_ANON_KEY")||env("SUPABASE_PUBLISHABLE_KEY"),service=env("SUPABASE_SERVICE_ROLE_KEY"),auth=req.headers.get("Authorization");if(!url||!anon||!service||!auth?.startsWith("Bearer "))return json(req,{error:"Authentication required"},401);
 const userClient=createClient(url,anon,{auth:{persistSession:false,autoRefreshToken:false},global:{headers:{Authorization:auth}}}),serviceClient=createClient(url,service,{auth:{persistSession:false,autoRefreshToken:false}});const {data:who,error:authError}=await userClient.auth.getUser();if(authError||!who.user?.id)return json(req,{error:"Authentication required"},401);let body:any;try{body=await req.json()}catch{return json(req,{error:"Invalid JSON request"},400)}const action=String(body.action||"");
 if(action==="list"){const {data,error}=await serviceClient.from("paxi_cards").select("id,provider,provider_card_id,card_type,brand,last4,exp_month,exp_year,status,created_at,updated_at").eq("user_id",who.user.id).order("created_at",{ascending:false});if(error)return json(req,{error:"Could not load cards"},500);return json(req,{ok:true,cards:data||[],provider_configured:false,card_management_configured:configured(),funding_configured:false});}
 // Issuance/funding used an unverified provider contract and random retry keys.
 // Existing card records and protected management remain available; do not submit new funding.
 if(action==="issue_virtual"||action==="fund")return json(req,{ok:false,code:"CARD_ONBOARDING_REQUIRED",error:"New card issuance and funding are not available yet. Existing cards are retained."},503);
 if(["issue_virtual","details","freeze","unfreeze","terminate","fund"].includes(action)&&!configured())return json(req,{error:"Virtual card provider is not configured"},503);
 const cardId=String(body.card_id||"");const {data:card,error:cardError}=await serviceClient.from("paxi_cards").select("*").eq("id",cardId).eq("user_id",who.user.id).maybeSingle();if(cardError||!card)return json(req,{error:"Card not found"},404);
 if(action==="details"){const pin=String(body.pin||"");if(!/^\d{4}$/.test(pin))return json(req,{error:"Enter your transaction PIN"},400);const {data:pinOk,error}=await userClient.rpc("paxi_try_verify_transaction_pin",{p_user_id:who.user.id,p_pin:pin});if(error||pinOk!==true)return json(req,{error:"Incorrect transaction PIN"},403);const result=await provider(`/virtual-cards/${encodeURIComponent(card.provider_card_id)}`);const d=result?.data||{};return json(req,{ok:true,card:{number:d.card_number||d.number||null,cvv:d.cvv||d.cvv2||null,expiry:d.expiry||`${d.exp_month||card.exp_month||""}/${d.exp_year||card.exp_year||""}`,name:d.name||d.cardholder_name||null,status:d.status||card.status}});}
 if(action==="freeze"||action==="unfreeze"){const next=action==="freeze"?"blocked":"active";const result=await provider(`/virtual-cards/${encodeURIComponent(card.provider_card_id)}/${next==="blocked"?"block":"unblock"}`,{method:"POST",body:JSON.stringify({})});const c=safeProviderCard(result);const {data:row,error}=await serviceClient.from("paxi_cards").update({status:next,updated_at:new Date().toISOString(),metadata:card.metadata||{}}).eq("id",card.id).select("id,provider,card_type,brand,last4,exp_month,exp_year,status,created_at,updated_at").single();if(error)return json(req,{error:"Card status could not be saved"},500);return json(req,{ok:true,card:row});}
 if(action==="terminate"){await provider(`/virtual-cards/${encodeURIComponent(card.provider_card_id)}`,{method:"DELETE"});const {data:row,error}=await serviceClient.from("paxi_cards").update({status:"terminated",updated_at:new Date().toISOString()}).eq("id",card.id).select("id,status").single();if(error)return json(req,{error:"Card termination could not be recorded"},500);return json(req,{ok:true,card:row});}
 return json(req,{error:"Unsupported card action"},400);
});