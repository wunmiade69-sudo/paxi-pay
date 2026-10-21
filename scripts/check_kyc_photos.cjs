const fs=require('fs'),vm=require('vm'),assert=require('assert/strict'),{stripTypeScriptTypes}=require('node:module'),path=require('path');
const root=path.resolve(__dirname,'..');
const bytes=[0,1,2].map(i=>fs.readFileSync(path.resolve(root,'scripts/fixtures/kyc',i+'.jpg')));
const source=name=>fs.readFileSync(path.join(root,name),'utf8');
const clean=s=>stripTypeScriptTypes(s.replace(/^import .*;\n/gm,'').replace(/export /g,''));
function host({authenticated=true,allowed=true,existing=null,dbError=false,uploadError=false}={}){
 let handler;const calls=[],uploads=[];
 const chain=data=>({select(){return this},eq(){return this},maybeSingle:async()=>data});
 const service={rpc:async(name,args)=>{calls.push([name,args]);return name==='paxi_rate_limit_consume'?{data:allowed}:name==='paxi_get_kyc_encryption_key'?{data:'test-encryption-key'}:{data:'submission-1'}},from:()=>chain({data:existing,error:dbError?{code:'missing_table'}:null}),storage:{from:bucket=>({upload:async(key,data,options)=>{uploads.push({bucket,key,data,options});return{error:uploadError?{code:'network'}:null}}})}};
 const context={Request,Response,Headers,Blob,File,FormData,Uint8Array,TextEncoder,crypto,AbortController,setTimeout,clearTimeout,console,createClient:(url,key)=>key==='pub'?{auth:{getUser:async()=>({data:{user:authenticated?{id:'11111111-1111-4111-8111-111111111111'}:null}})}}:service,encryptText:async(value,key,aad)=>{calls.push(['encrypt',{aad}]);return{ciphertext:'encrypted',iv:'iv'}},corsHeaders:()=>({}),corsJson:(req,body,status)=>new Response(JSON.stringify(body),{status}),Deno:{env:{get:key=>({'SUPABASE_URL':'https://test.supabase.co',SUPABASE_ANON_KEY:'pub',SUPABASE_SERVICE_ROLE_KEY:'server'})[key]},serve:fn=>handler=fn}};
 vm.createContext(context);vm.runInContext(clean(source('supabase/functions/kyc-submit/_shared/photos.ts'))+'\n'+clean(source('supabase/functions/kyc-submit/index.ts')),context);
 const form=({missing=false,same=false,invalid=false}={})=>{const f=new FormData();for(const[key,value]of Object.entries({legalName:'Example Applicant',dob:'2000-01-01',address:'Synthetic Test Street',idType:'NIN',idNumber:'00000000001',requestId:'44444444-4444-4444-8444-444444444444',photoConsent:'manual-photos-v1'}))f.set(key,value);for(let i=0;i<3;i++){const key=['selfie','nin_front','nin_back'][i];if(missing&&i===2)continue;f.set(key,new File([invalid&&i===0?'not an image':bytes[same?0:i]],key+'.jpg',{type:'image/jpeg'}));}return f};
 return{calls,uploads,context,form,run:body=>handler(new Request('https://test',{method:'POST',headers:{Authorization:'Bearer test'},body:body||form()}))};
}
(async()=>{
 let app=host(),res=await app.run();assert.equal(res.status,200);assert.equal(app.uploads.length,3);assert(app.uploads.every(p=>p.bucket==='paxi-kyc-photos'&&p.options.upsert===false));
 const staged=app.calls.find(([name])=>name==='paxi_submit_kyc_photos')[1];assert.equal(staged.p_user_id,'11111111-1111-4111-8111-111111111111');assert.equal(staged.p_encryption_context,'paxi-kyc-photo:'+staged.p_user_id+':44444444-4444-4444-8444-444444444444:NIN');
 for(const options of [{missing:true},{same:true},{invalid:true}]){app=host();res=await app.run(app.form(options));assert.equal(res.status,400);assert.equal(app.uploads.length,0);}
 app=host({authenticated:false});assert.equal((await app.run()).status,401);assert.equal(app.calls.length,0);
 app=host({allowed:false});assert.equal((await app.run()).status,429);assert.equal(app.uploads.length,0);
 app=host({dbError:true});assert.equal((await app.run()).status,503);assert.equal(app.uploads.length,0);
 app=host({existing:{submission_id:'submission-1',user_id:staged.p_user_id,request_fingerprint:staged.p_request_fingerprint}});res=await app.run();assert.equal(res.status,200);assert.equal(app.uploads.length,0);assert.equal((await res.json()).reused,true);
 app=host({existing:{submission_id:'submission-1',user_id:'another-user',request_fingerprint:staged.p_request_fingerprint}});assert.equal((await app.run()).status,409);assert.equal(app.uploads.length,0);
 app=host({uploadError:true});assert.equal((await app.run()).status,503);assert(!app.calls.some(([name])=>name==='paxi_submit_kyc_photos'));
 app=host();await assert.rejects(()=>app.context.photoBytes(new File([bytes[0]],'file.svg',{type:'image/svg+xml'})),/JPEG/);
 const huge=new File([new Uint8Array(4*1024*1024+1)],'big.jpg',{type:'image/jpeg'});await assert.rejects(()=>app.context.photoBytes(huge),/4 MB/);
 const large=new Request('https://test',{method:'POST',headers:{'content-type':'multipart/form-data; boundary=x'},body:new Uint8Array(3*4*1024*1024+65537)});await assert.rejects(()=>app.context.boundedForm(large),/size limit/);
 const kyc=source('site/assets/'+fs.readdirSync(path.join(root,'site/assets')).find(f=>f.startsWith('Kyc-')&&f.endsWith('.js')));assert(kyc.includes('photo.submit(performSubmit)'));assert(kyc.includes('...photo.getPayload()'));assert(kyc.includes('photo.clearAfterSuccess()'));
 console.log('PASS: authenticated bounded multipart, three distinct JPEGs, owner-scoped private immutable uploads, protected identity context, same-request recovery, conflict rejection, fail-closed configuration and upload failures; no real identity data or network calls.');
})().catch(e=>{console.error(e);process.exitCode=1});
