import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";
import { PDFDocument, StandardFonts, rgb } from "https://esm.sh/pdf-lib@1.17.1";
function cors(req: Request) {
 const origin=req.headers.get('origin')||'',app=(Deno.env.get('PAXI_APP_URL')||'').replace(/\/$/,'');
 const allowed=['https://localhost','capacitor://localhost'].includes(origin)||origin===app||(!app&&/^https?:\/\/localhost(?::\d+)?$/.test(origin));
 return {...(allowed?{'Access-Control-Allow-Origin':origin,Vary:'Origin'}:{}),'Access-Control-Allow-Headers':'authorization,apikey,content-type,x-client-info','Access-Control-Allow-Methods':'POST,OPTIONS','Cache-Control':'no-store'};
}
function json(req: Request,body: Record<string,unknown>,status=200){return new Response(JSON.stringify(body),{status,headers:{...cors(req),'Content-Type':'application/json'}})}
const safe=(value: unknown)=>String(value??'').normalize('NFKD').replace(/₦/g,'NGN ').replace(/[−–—]/g,'-').replace(/[^\x20-\x7e]/g,' ').replace(/\s+/g,' ').trim();
const human=(value: unknown)=>safe(value).replace(/_/g,' ').replace(/\b\w/g,c=>c.toUpperCase());
const money=(value: unknown)=>{const n=Number(value);if(!Number.isSafeInteger(n)||n<0)throw new Error('Invalid receipt amount');return 'NGN '+(n/100).toLocaleString('en-NG',{minimumFractionDigits:2,maximumFractionDigits:2})};
export function receiptRows(receipt: any){
 const m=receipt.metadata||{},u=receipt.utility||{},r=u.recipient_metadata||{},p=u.provider_metadata||{},info={...p,...r,...m},complete=['completed','confirmed','success','successful'].includes(String(receipt.status).toLowerCase()),incoming=receipt.direction==='incoming';
 const pending=['pending','processing','created','initiated','submitting','funds_held','submission_unknown','unknown','reconciling','awaiting_provider','awaiting_authorization','provider_unknown','failed_pending_release'].includes(String(receipt.status).toLowerCase());
 const status=complete?'Confirmed':['submission_unknown','provider_unknown','reconciling','failed_pending_release'].includes(receipt.status)?'Reconciling':human(receipt.status||'unknown');
 const waiver=Number(m.fee_waived_minor||0),fee=Number(receipt.fee_minor||0),discount=Number(m.discount_minor||0),reward=Number(m.reward_amount_minor||0);
 const label=complete?(incoming?'Wallet credit':'Wallet debit'):pending?(incoming?'Expected wallet credit':'Expected wallet debit'):'Transaction total';
 const date=new Date(receipt.created_at);const time=Number.isNaN(date.getTime())?'Unavailable':date.toLocaleString('en-NG',{timeZone:'Africa/Lagos',year:'numeric',month:'short',day:'numeric',hour:'2-digit',minute:'2-digit',second:'2-digit',timeZoneName:'short'});
 const rows: [string,string][]=[['Type',m.operation_type?'Savings '+human(m.operation_type):human(receipt.type)],['Status',status],['PAXI reference',safe(receipt.reference)],['Date & time',safe(time)],['Amount',money(receipt.amount_minor)],['Service fee',money(fee+waiver)]];
 if(waiver)rows.push(['Fee waiver','-'+money(waiver)]);if(discount)rows.push(['Discount','-'+money(discount)]);if(reward)rows.push(['Reward applied','-'+money(reward)]);rows.push([label,money(receipt.total_minor)]);
 const add=(key:string,value:unknown)=>{if(value!==null&&value!==undefined&&String(value).trim())rows.push([key,safe(value)])};
 add('Savings goal',m.goal_name);if(!m.goal_name)add(incoming?'From':'To',receipt.counterparty_name);add('Bank',m.bank_name);add('Account',m.account_last4?'**** '+m.account_last4:null);
 add('Biller',u.biller_name||info.network||info.disco);add('Product',u.product_name||info.plan||info.bundle);add('Phone',info.phone||info.phone_number||info.msisdn);add('Meter',info.meter_number||info.meter);add('Meter type',info.meter_type||info.account_type);add('Smartcard / IUC',info.smartcard_number||info.iuc);add('Provider reference',u.provider_reference||info.provider_reference);
 const token=info.token||info.electricity_token||info.units_token;
 if(complete&&(u.category||receipt.type)==='electricity'&&String(info.meter_type||info.account_type||'prepaid').toLowerCase()!=='postpaid'&&token){add('Prepaid token',token);add('Energy units',info.units||info.token_units||info.kwh)}
 add('Description',receipt.description);
 return {rows,complete,notice:complete?'':'This transaction record does not confirm a completed payment.'};
}
export async function generatePdf(receipt: any){
 const model=receiptRows(receipt),pdf=await PDFDocument.create();pdf.setTitle('PAXI '+safe(receipt.reference));pdf.setAuthor('PAXI Pay');pdf.setCreationDate(new Date());
 const regular=await pdf.embedFont(StandardFonts.Helvetica),bold=await pdf.embedFont(StandardFonts.HelveticaBold);let page:any,y=0;
 const start=()=>{page=pdf.addPage([595.28,841.89]);page.drawRectangle({x:0,y:747.89,width:595.28,height:94,color:rgb(.04,.17,.19)});page.drawText('PAXI',{x:44,y:793,size:25,font:bold,color:rgb(1,1,1)});page.drawText(model.complete?'Transaction receipt':'Transaction record',{x:44,y:770,size:11,font:regular,color:rgb(.78,.90,.85)});page.drawText('paxisupport@gmail.com',{x:44,y:35,size:9,font:regular,color:rgb(.35,.44,.46)});y=715;};
 const wrap=(value:string,font:any,size:number,width:number)=>{const text=safe(value);let line='',lines:string[]=[];for(const word of text.split(' ')){const next=line?line+' '+word:word;if(font.widthOfTextAtSize(next,size)<=width){line=next;continue}if(line)lines.push(line);line='';for(const char of word){if(font.widthOfTextAtSize(line+char,size)>width){lines.push(line);line=''}line+=char;}}if(line||!lines.length)lines.push(line);return lines;};
 start();
 if(model.notice){for(const line of wrap(model.notice,bold,10,507)){page.drawText(line,{x:44,y,size:10,font:bold,color:rgb(.57,.32,.08)});y-=15}y-=16;}
 for(const [label,value] of model.rows){
  const lines=wrap(value,regular,11,323);if(y<105)start();
  page.drawText(safe(label),{x:44,y,size:9,font:bold,color:rgb(.35,.44,.46)});
  for(const line of lines){if(y<80){start();page.drawText(safe(label)+' (continued)',{x:44,y,size:8,font:bold,color:rgb(.35,.44,.46)})}page.drawText(line,{x:228,y,size:11,font:regular,color:rgb(.08,.19,.23)});y-=15;}
  y-=15;page.drawLine({start:{x:44,y},end:{x:551,y},thickness:.5,color:rgb(.86,.90,.89)});y-=15;
 }
 return pdf.save();
}
Deno.serve(async(req)=>{
 if(req.method==='OPTIONS')return new Response(null,{status:204,headers:cors(req)});if(req.method!=='POST')return json(req,{error:'Method not allowed'},405);
 const url=Deno.env.get('SUPABASE_URL')||'',key=Deno.env.get('SUPABASE_ANON_KEY')||Deno.env.get('SUPABASE_PUBLISHABLE_KEY')||'',auth=req.headers.get('Authorization')||'';
 if(!url||!key||!auth.startsWith('Bearer '))return json(req,{error:'Authentication required'},401);
 let body:any;try{body=await req.json()}catch{return json(req,{error:'Invalid request'},400)}const reference=String(body?.reference||'').trim();if(!reference||reference.length>120)return json(req,{error:'Invalid transaction reference'},400);
 const client=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false},global:{headers:{Authorization:auth}}});
 const {data:user,error:userError}=await client.auth.getUser();if(userError||!user.user?.id)return json(req,{error:'Authentication required'},401);
 const {data,error}=await client.rpc('paxi_get_server_receipt',{p_transaction_reference:reference});const receipt=Array.isArray(data)?data[0]:data;
 if(error||!receipt)return json(req,{error:'Receipt not available'},404);
 try{const pdf=await generatePdf(receipt);const name='PAXI-Receipt-'+String(receipt.reference).replace(/[^A-Za-z0-9_-]/g,'').slice(0,100)+'.pdf';return new Response(pdf,{status:200,headers:{...cors(req),'Content-Type':'application/pdf','Content-Disposition':'attachment; filename="'+name+'"'}})}catch{return json(req,{error:'Could not prepare the receipt. Please try again.'},503)}
});
