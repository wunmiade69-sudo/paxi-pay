import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import {createClient} from "npm:@supabase/supabase-js@2";
import {corsHeaders,corsJson} from "./_shared/cors.ts";
const SOURCES=new Set(['security','savings','utility','transaction']);
const uuid=(value:unknown)=>typeof value==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
const clean=(value:unknown,max=300)=>String(value??'').trim().slice(0,max);
export function isRetiredFunding(tx:any){const m=tx.metadata||{};return tx.transaction_type==='deposit'&&(m.provider==='paystack'||typeof m.paystack_reference==='string'||/paystack/i.test(String(m.source||'')));}
function txRoute(reference:unknown){return typeof reference==='string'&&reference.trim().length>0&&reference.length<=120?'/transactions/'+encodeURIComponent(reference):'/history';}
function securityRoute(kind:string){return /kyc|tier|verification/.test(kind)?'/kyc':/support|dispute/.test(kind)?'/support':'/security';}
export function feedItems(security:any[],savings:any[],utility:any[],transactions:any[]){
 const items:any[]=[];
 for(const r of security)items.push({source:'security',id:r.id,title:clean(r.title||'Account security',100),message:clean(r.message),route:securityRoute(String(r.kind||'')),icon:'fa-shield-halved',created_at:r.created_at,read_at:r.read_at||null});
 for(const r of savings)items.push({source:'savings',id:r.id,title:clean(r.title||'Savings update',100),message:clean(r.body),route:uuid(r.savings_transaction_id)?'/savings/transactions/'+r.savings_transaction_id:uuid(r.goal_id)?'/savings/'+r.goal_id:'/savings',icon:'fa-piggy-bank',created_at:r.created_at,read_at:r.read_at||null});
 // Payments use their canonical transaction, avoiding duplicate utility alerts.
 const purchaseIds=new Set(transactions.map(r=>r.metadata?.purchase_id).filter(Boolean));
 for(const r of utility){if(purchaseIds.has(r.purchase_id))continue;const state=/fail/.test(r.notification_type)?'failed':/complete|success/.test(r.notification_type)?'completed':'update';items.push({source:'utility',id:r.id,title:state==='update'?'Payment update':'Payment '+state,message:state==='update'?'Open your payment history for the latest status.':'View the payment details in History.',route:txRoute(r.metadata?.public_reference),icon:'fa-receipt',created_at:r.created_at,read_at:null});}
 const titles:any={deposit:'Money received',bank_transfer:'Bank transfer',p2p_transfer:'PAXI transfer',airtime:'Airtime payment',data:'Data payment',electricity:'Electricity payment',cable:'TV subscription',savings:'Savings transfer',reversal:'Payment reversal',adjustment:'Account adjustment',fee:'Transaction fee'};
 for(const r of transactions){if(isRetiredFunding(r))continue;const status=String(r.status||'pending'),label=titles[r.transaction_type]||'Payment update';items.push({source:'transaction',id:r.id+':'+status,title:label,message:status==='completed'?'Completed. View your receipt.':status==='failed'?'Payment failed. Open the transaction for details.':status==='reversed'?'Reversed. View the transaction details.':'Your transaction is being processed. Open it for the latest status.',route:txRoute(r.public_reference),icon:r.transaction_type==='deposit'?'fa-arrow-down':'fa-receipt',created_at:r.completed_at||r.updated_at||r.created_at,read_at:null});}
 return items.filter(r=>Number.isFinite(Date.parse(r.created_at))).sort((a,b)=>Date.parse(b.created_at)-Date.parse(a.created_at));
}
Deno.serve(async req=>{
 if(req.method==='OPTIONS')return new Response(null,{status:204,headers:corsHeaders(req,'GET, POST, OPTIONS')});
 if(!['GET','POST'].includes(req.method))return corsJson(req,{ok:false,error:'Method not allowed'},405,'GET, POST, OPTIONS');
 const auth=req.headers.get('Authorization'),url=Deno.env.get('SUPABASE_URL')||'',pub=Deno.env.get('SUPABASE_ANON_KEY')||Deno.env.get('SUPABASE_PUBLISHABLE_KEY')||'',secret=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')||'';
 if(!auth?.startsWith('Bearer ')||!url||!pub||!secret)return corsJson(req,{ok:false,error:'Sign in to view notifications.'},401,'GET, POST, OPTIONS');
 const userClient=createClient(url,pub,{auth:{persistSession:false,autoRefreshToken:false},global:{headers:{Authorization:auth}}});
 const {data:actor,error:authError}=await userClient.auth.getUser();
 if(authError||!uuid(actor.user?.id)||actor.user?.is_anonymous)return corsJson(req,{ok:false,error:'Sign in to view notifications.'},401,'GET, POST, OPTIONS');
 const owner=actor.user.id,svc=createClient(url,secret,{auth:{persistSession:false,autoRefreshToken:false}});
 const rate=await svc.rpc('paxi_rate_limit_consume',{p_subject_user_id:owner,p_operation:'customer_notifications',p_limit:90,p_window_seconds:60});
 if(rate.error||rate.data!==true)return corsJson(req,{ok:false,error:'Please wait a moment before refreshing.'},429,'GET, POST, OPTIONS');
 try{
  const responses=await Promise.all([
   svc.from('paxi_security_notifications').select('id,kind,title,message,read_at,created_at').eq('user_id',owner).order('created_at',{ascending:false}).limit(100),
   svc.from('paxi_savings_notifications').select('id,title,body,goal_id,savings_transaction_id,read_at,created_at').eq('user_id',owner).order('created_at',{ascending:false}).limit(100),
   svc.from('paxi_utility_notifications').select('id,purchase_id,notification_type,metadata,created_at').eq('user_id',owner).order('created_at',{ascending:false}).limit(100),
   userClient.rpc('paxi_transaction_history',{p_limit:100,p_offset:0}),
   svc.from('paxi_utility_purchases').select('id,transaction_id').eq('user_id',owner).order('created_at',{ascending:false}).limit(100)
  ]);
  if(responses.some(r=>r.error))throw new Error('source_unavailable');
  const transactions=(responses[3].data||[]).map((tx:any)=>({...tx,metadata:{purchase_id:(responses[4].data||[]).find((p:any)=>p.transaction_id===tx.id)?.id}}));
  const all=feedItems(responses[0].data||[],responses[1].data||[],responses[2].data||[],transactions),items=all.slice(0,100);
  if(req.method==='POST'){
   const reader=req.body?.getReader();if(!reader)return corsJson(req,{ok:false,error:'Choose notifications to mark as read.'},400,'GET, POST, OPTIONS');
   let size=0;const chunks:Uint8Array[]=[];
   while(true){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>32768){await reader.cancel();return corsJson(req,{ok:false,error:'Too many notifications in this request.'},413,'GET, POST, OPTIONS')}chunks.push(value)}
   let body;try{const bytes=new Uint8Array(size);let pos=0;for(const chunk of chunks){bytes.set(chunk,pos);pos+=chunk.length}body=JSON.parse(new TextDecoder().decode(bytes))}catch{return corsJson(req,{ok:false,error:'Invalid notification request.'},400,'GET, POST, OPTIONS')}
   if(body.action!=='mark_read'||!Array.isArray(body.items)||!body.items.length||body.items.length>100)return corsJson(req,{ok:false,error:'Choose up to 100 notifications.'},400,'GET, POST, OPTIONS');
   const owned=new Set(items.map(r=>r.source+':'+r.id)),seen=new Set();const receipts=[];
   for(const item of body.items){const key=item.source+':'+item.id;if(!SOURCES.has(item.source)||typeof item.id!=='string'||!owned.has(key))return corsJson(req,{ok:false,error:'Refresh your notifications before updating this item.'},409,'GET, POST, OPTIONS');if(seen.has(key))continue;seen.add(key);receipts.push({user_id:owner,source:item.source,notification_id:item.id,read_at:new Date().toISOString()})}
   const written=await svc.from('paxi_notification_reads').upsert(receipts,{onConflict:'user_id,source,notification_id',ignoreDuplicates:true});
   if(written.error)throw new Error('read_update_failed');
   return corsJson(req,{ok:true,marked:receipts.map(r=>({source:r.source,id:r.notification_id}))},200,'GET, POST, OPTIONS');
  }
  const reads=await svc.from('paxi_notification_reads').select('source,notification_id,read_at').eq('user_id',owner).in('notification_id',items.length?items.map(r=>r.id):['__empty__']);
  if(reads.error)throw new Error('read_state_unavailable');
  const readMap=new Map((reads.data||[]).map(r=>[r.source+':'+r.notification_id,r.read_at]));
  const result=items.map(r=>({...r,read_at:readMap.get(r.source+':'+r.id)||r.read_at}));
  return corsJson(req,{ok:true,items:result,unread_count:result.filter(r=>!r.read_at).length,has_more:all.length>100},200,'GET, POST, OPTIONS');
 }catch{console.error('customer_notifications_failed');return corsJson(req,{ok:false,error:'Notifications are unavailable. Please try again.'},503,'GET, POST, OPTIONS')}
});
