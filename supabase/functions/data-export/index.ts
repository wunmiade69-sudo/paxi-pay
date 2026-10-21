import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";
function cors(request: Request){ const o=request.headers.get("origin")??""; const c=(Deno.env.get("PAXI_APP_URL")??"").replace(/\/$/,""); const a=["https://localhost","capacitor://localhost"].includes(o)||o==="http://localhost:5173"||(c&&o===c)?o:""; return {...(a?{"Access-Control-Allow-Origin":a,"Vary":"Origin"}:{}),"Access-Control-Allow-Headers":"authorization, apikey, content-type, x-client-info","Access-Control-Allow-Methods":"POST, OPTIONS","Cache-Control":"no-store"}; }
function csvCell(v: unknown){ const s=String(v??""); return /[",\n\r]/.test(s)?`"${s.replaceAll('"','""')}"`:s; }
function csv(rows: unknown[][]){ return rows.map(r=>r.map(csvCell).join(",")).join("\n"); }
function reply(req:Request,b:Record<string,unknown>,status=200){return new Response(JSON.stringify(b),{status,headers:{...cors(req),"Content-Type":"application/json"}})}
Deno.serve(async(req)=>{
 if(req.method==='OPTIONS') return new Response(null,{status:204,headers:cors(req)});
 if(req.method!=='POST') return reply(req,{error:'Method not allowed'},405);
 const auth=req.headers.get('Authorization'); const url=Deno.env.get('SUPABASE_URL')??''; const pub=Deno.env.get('SUPABASE_ANON_KEY')??Deno.env.get('SUPABASE_PUBLISHABLE_KEY')??''; const secret=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')??'';
 if(!auth?.startsWith('Bearer ')||!url||!pub||!secret) return reply(req,{error:'Authentication required'},401);
 const userClient=createClient(url,pub,{auth:{persistSession:false,autoRefreshToken:false},global:{headers:{Authorization:auth}}}); const {data:u,error:ue}=await userClient.auth.getUser(); if(ue||!u.user) return reply(req,{error:'Authentication required'},401);
 const admin=createClient(url,secret,{auth:{persistSession:false,autoRefreshToken:false}}); let body:Record<string,unknown>; try{body=await req.json()}catch{return reply(req,{error:'Invalid request'},400)}
 const requestId=typeof body.request_id==='string'?body.request_id.trim():''; if(!/^[0-9a-f-]{36}$/i.test(requestId)) return reply(req,{error:'Invalid export request'},400);
 const {data:reqRow,error:reqErr}=await admin.from('paxi_data_requests').select('id,reference,status,user_id,request_type').eq('id',requestId).eq('user_id',u.user.id).eq('request_type','export').maybeSingle(); if(reqErr||!reqRow) return reply(req,{error:'Export request not found'},404);
 if(reqRow.status==='ready') return reply(req,{ok:true,reference:reqRow.reference,status:'ready'});
 await admin.from('paxi_data_requests').update({status:'processing',updated_at:new Date().toISOString()}).eq('id',requestId).eq('user_id',u.user.id);
 try{
  const [profile,tx,savings,disputes,support]=await Promise.all([
    admin.from('profiles').select('id,email,name,tier,account_status,paxi_account_number,created_at,updated_at,kyc_status').eq('id',u.user.id).maybeSingle(),
    admin.from('paxi_transactions').select('id,public_reference,transaction_type,status,amount_minor,fee_minor,currency,note,created_at,completed_at,description').or(`actor_user_id.eq.${u.user.id},sender_user_id.eq.${u.user.id},recipient_user_id.eq.${u.user.id}`).order('created_at',{ascending:false}).limit(5000),
    admin.from('paxi_savings_transactions').select('id,goal_id,operation_type,status,amount_minor,fee_minor,net_amount_minor,public_reference,created_at,completed_at').eq('user_id',u.user.id).order('created_at',{ascending:false}).limit(5000),
    admin.from('paxi_transaction_disputes').select('id,complaint_reference,transaction_reference,claim_type,status,narrative,created_at,updated_at,resolved_at,resolution_code').eq('user_id',u.user.id).order('created_at',{ascending:false}).limit(1000),
    admin.from('paxi_support_cases').select('id,reference,category,subject,status,created_at,updated_at,resolved_at').eq('user_id',u.user.id).order('created_at',{ascending:false}).limit(1000)
  ]);
  if(profile.error||tx.error||savings.error||disputes.error||support.error) throw new Error('export_query_failed');
  const rows: unknown[][]=[['PAXI account data export','','','','','']];
  rows.push(['Profile','ID','Email','Name','Tier','Status','PAXI Account Number','KYC Status','Created At']);
  const p=profile.data; rows.push(['profile',p?.id,p?.email,p?.name,p?.tier,p?.account_status,p?.paxi_account_number,p?.kyc_status,p?.created_at]);
  rows.push([]); rows.push(['Transactions','ID','Reference','Type','Status','Amount Minor','Fee Minor','Currency','Note','Created At','Completed At']);
  for(const r of tx.data??[]) rows.push(['transaction',r.id,r.public_reference,r.transaction_type,r.status,r.amount_minor,r.fee_minor,r.currency,r.note,r.created_at,r.completed_at]);
  rows.push([]); rows.push(['Savings','ID','Goal ID','Operation','Status','Amount Minor','Fee Minor','Net Amount Minor','Reference','Created At','Completed At']);
  for(const r of savings.data??[]) rows.push(['savings',r.id,r.goal_id,r.operation_type,r.status,r.amount_minor,r.fee_minor,r.net_amount_minor,r.public_reference,r.created_at,r.completed_at]);
  rows.push([]); rows.push(['Disputes','ID','Complaint Reference','Transaction Reference','Claim Type','Status','Narrative','Created At','Updated At','Resolved At','Resolution']);
  for(const r of disputes.data??[]) rows.push(['dispute',r.id,r.complaint_reference,r.transaction_reference,r.claim_type,r.status,r.narrative,r.created_at,r.updated_at,r.resolved_at,r.resolution_code]);
  rows.push([]); rows.push(['Support','ID','Reference','Category','Subject','Status','Created At','Updated At','Resolved At']);
  for(const r of support.data??[]) rows.push(['support',r.id,r.reference,r.category,r.subject,r.status,r.created_at,r.updated_at,r.resolved_at]);
  const text=csv(rows); const path=`${u.user.id}/${reqRow.reference}.csv`; const {error:up}=await admin.storage.from('paxi-data-exports').upload(path,new TextEncoder().encode(text),{contentType:'text/csv',upsert:true}); if(up) throw new Error('export_upload_failed');
  await admin.from('paxi_data_requests').update({status:'ready',updated_at:new Date().toISOString()}).eq('id',requestId).eq('user_id',u.user.id);
  const {data:signed,error:sErr}=await admin.storage.from('paxi-data-exports').createSignedUrl(path,900); if(sErr||!signed?.signedUrl) return reply(req,{ok:true,reference:reqRow.reference,status:'ready'});
  return reply(req,{ok:true,reference:reqRow.reference,status:'ready',signed_url:signed.signedUrl,expires_in:900});
 }catch(e){ await admin.from('paxi_data_requests').update({status:'cancelled',updated_at:new Date().toISOString()}).eq('id',requestId).eq('user_id',u.user.id); return reply(req,{error:'The data export could not be prepared. Please request a new export.'},500); }
});