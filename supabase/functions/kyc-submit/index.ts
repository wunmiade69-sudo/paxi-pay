import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";
import { encryptText } from "./_shared/paxiCrypto.ts";
import { corsHeaders, corsJson } from "./_shared/cors.ts";
import { boundedForm, photoBytes, digest, fingerprint, PHOTO_BUCKET, PHOTO_KEYS } from "./_shared/photos.ts";
const text=(v:unknown,max:number)=>typeof v==="string"?v.trim().replace(/\s+/g," ").slice(0,max):"";
const uuid=(v:string)=>/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(v);
Deno.serve(async req=>{
  if(req.method==='OPTIONS')return new Response(null,{status:204,headers:corsHeaders(req,"POST, OPTIONS")});
  const reply=(error:string,status:number)=>corsJson(req,{error},status,"POST, OPTIONS");
  if(req.method!=='POST')return reply('Method not allowed',405);
  const auth=req.headers.get('Authorization'),url=Deno.env.get('SUPABASE_URL')??'',pub=Deno.env.get('SUPABASE_ANON_KEY')??Deno.env.get('SUPABASE_PUBLISHABLE_KEY')??'',secret=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')??'';
  if(!auth?.startsWith('Bearer ')||!url||!pub||!secret)return reply('Authentication required',401);
  const userClient=createClient(url,pub,{auth:{persistSession:false,autoRefreshToken:false},global:{headers:{Authorization:auth}}});
  const {data:authData,error:authError}=await userClient.auth.getUser();const user=authData.user;
  if(authError||!user)return reply('Authentication required',401);
  const service=createClient(url,secret,{auth:{persistSession:false,autoRefreshToken:false}});
  const {data:allowed,error:rateError}=await service.rpc('paxi_rate_limit_consume',{p_subject_user_id:user.id,p_operation:'kyc_submit_edge',p_limit:5,p_window_seconds:3600});
  if(rateError||allowed!==true)return reply('Too many attempts. Try again later.',429);
  let form:FormData;try{form=await boundedForm(req)}catch(error){return reply(error instanceof Error?error.message:'Invalid photo submission',400)}
  const legalName=text(form.get('legalName'),120),address=text(form.get('address'),240),idType=text(form.get('idType'),8).toUpperCase(),idNumber=String(form.get('idNumber')??'').replace(/[\s-]+/g,''),dob=text(form.get('dob'),16),requestId=text(form.get('requestId'),40);
  if(legalName.split(' ').length<2||address.length<8||!['BVN','NIN'].includes(idType)||!/^\d{11}$/.test(idNumber)||!/^\d{4}-\d{2}-\d{2}$/.test(dob)||!uuid(requestId)||form.get('photoConsent')!=='manual-photos-v1')return reply('Complete your identity details, photos and consent',400);
  const date=new Date(dob+'T00:00:00Z'),today=new Date(),adult=new Date(Date.UTC(today.getUTCFullYear()-18,today.getUTCMonth(),today.getUTCDate()));
  if(!Number.isFinite(date.getTime())||date.toISOString().slice(0,10)!==dob||date>adult||today.getUTCFullYear()-date.getUTCFullYear()>120)return reply('Enter a valid adult date of birth',400);
  const photos:Record<string,{bytes:Uint8Array,sha256:string}>={};
  try{for(const kind of PHOTO_KEYS){const bytes=await photoBytes(form.get(kind));photos[kind]={bytes,sha256:await digest(bytes)}}}catch(error){return reply(error instanceof Error?error.message:'Choose three clear photos',400)}
  if(new Set(Object.values(photos).map(p=>p.sha256)).size!==3)return reply('Use a different photo for your portrait, NIN front and NIN back',400);
  const {data:key,error:keyError}=await service.rpc('paxi_get_kyc_encryption_key');const encryptionKey=String(key||'').trim();
  if(keyError||!encryptionKey)return reply('KYC provisioning security is not configured',503);
  const manifest:Record<string,any>={};for(const kind of PHOTO_KEYS)manifest[kind]={path:`${user.id}/manual/${requestId}/${kind}-${photos[kind].sha256}.jpg`,sha256:photos[kind].sha256,mime:'image/jpeg',size:photos[kind].bytes.length};
  const requestFingerprint=await fingerprint(JSON.stringify({legalName,address,idType,idNumber,dob,manifest}),encryptionKey);
  const existing=await service.from('paxi_kyc_photo_evidence').select('submission_id,user_id,request_fingerprint').eq('request_id',requestId).maybeSingle();
  if(existing.error)return reply('Photo verification is not configured yet. Please try again later.',503);
  if(existing.data){if(existing.data.user_id!==user.id||existing.data.request_fingerprint!==requestFingerprint)return reply('This request reference belongs to different submission details',409);return corsJson(req,{ok:true,submission_id:existing.data.submission_id,reused:true},200,"POST, OPTIONS")}
  try{
    for(const kind of PHOTO_KEYS){const {error}=await service.storage.from(PHOTO_BUCKET).upload(manifest[kind].path,photos[kind].bytes,{contentType:'image/jpeg',upsert:false,cacheControl:'0'});
      if(error){if(String(error.statusCode)!=='409')throw error;const {data,error:readError}=await service.storage.from(PHOTO_BUCKET).download(manifest[kind].path);if(readError||!data||await digest(new Uint8Array(await data.arrayBuffer()))!==photos[kind].sha256)throw new Error('Photo conflict');}}
    const aad=`paxi-kyc-photo:${user.id}:${requestId}:${idType}`,encrypted=await encryptText(idNumber,encryptionKey,aad);
    const {data:submissionId,error}=await service.rpc('paxi_submit_kyc_photos',{p_user_id:user.id,p_request_id:requestId,p_request_fingerprint:requestFingerprint,p_legal_name:legalName,p_dob:dob,p_address:address,p_id_type:idType,p_id_number:idNumber,p_documents:manifest,p_ciphertext:encrypted.ciphertext,p_iv:encrypted.iv,p_encryption_context:aad});
    if(error){if(/already in progress|different submission/i.test(String(error.message)))return reply('A KYC submission is already in progress. Refresh your status before trying again.',409);throw error;}
    return corsJson(req,{ok:true,submission_id:submissionId,status:'pending'},200,"POST, OPTIONS");
  }catch(error){console.error('kyc_photo_submit_failed',{code:String((error as any)?.code||'unknown')});return reply('Submission could not be confirmed. Retry without changing your details or photos.',503);}
  // Never delete photos after an uncertain database response: the transaction may have committed.
});
