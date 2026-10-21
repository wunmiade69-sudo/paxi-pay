const fs=require('fs'),path=require('path'),vm=require('vm'),assert=require('assert/strict'),{stripTypeScriptTypes}=require('node:module');
const root=path.join(__dirname,'../supabase/functions');
function walk(d){return fs.readdirSync(d,{withFileTypes:true}).flatMap(x=>x.isDirectory()?walk(path.join(d,x.name)):[path.join(d,x.name)]);}
function host(file,client,extra={}){let handler;const src=stripTypeScriptTypes(fs.readFileSync(file,'utf8').replace(/\bimport(?=\s|["'\{*])[^;]*;/g,''),{mode:'transform'}).replace(/^export /gm,'');const ctx={Request,Response,Headers,URL,URLSearchParams,AbortController,setTimeout,clearTimeout,crypto:globalThis.crypto,console,atob,btoa,createClient:client,$:client,X:{},Deno:{env:{get:()=> 'configured'},serve:h=>handler=h},rizpayConfigured:()=>true,...extra};vm.createContext(ctx);vm.runInContext(src,ctx);return {run:r=>handler(r)};}
(async()=>{
 const user={auth:{getUser:async()=>({data:{user:{id:'customer-1'}}})}};
 const terminal={id:'purchase-1',user_id:'customer-1',provider:'rizpay',status:'completed',amount_minor:10000,fee_minor:100,reward_amount_minor:50,discount_minor:25};
 let clients=0;const service={from:()=>({select(){return this},eq(){return this},maybeSingle:async()=>({data:terminal})})};
 const status=host(walk(path.join(root,'utilities-status')).find(p=>p.endsWith('/index.ts')),()=>++clients===1?service:user);
 let response=await status.run(new Request('https://test',{method:'POST',headers:{Authorization:'Bearer test','Content-Type':'application/json'},body:JSON.stringify({purchase_id:'purchase-1'})}));
 const out=await response.json();assert.equal(out.purchase.purchase_id,'purchase-1');assert.equal(out.purchase.total_minor,10025);
 const admin=host(path.join(root,'admin-gateway/index.ts'),()=>user);const token='header.'+btoa(JSON.stringify({aal:'aal1',session_id:'10000000-0000-4000-8000-000000000001'}))+'.signature';
 response=await admin.run(new Request('https://test',{method:'POST',headers:{Authorization:'Bearer '+token,Origin:'https://localhost','Content-Type':'application/json'},body:JSON.stringify({operation:'manual_adjustment'})}));
 assert.equal(response.status,403);assert.equal((await response.json()).code,'MFA_REQUIRED');
 const names=fs.readdirSync(root).filter(n=>n.startsWith('paystack-'));
 for(const name of names){
  const code=fs.readFileSync(path.join(root,name,'index.ts'),'utf8');assert(!code.includes('fetch('));assert(!code.includes('.rpc('));
  response=await host(path.join(root,name,'index.ts')).run(new Request('https://test',{method:'POST',body:'{}'}));
  const result=await response.json();assert.equal(result.disabled,true);assert.equal(result.provider,'paystack');
 }
 for(const name of ['ninja-kyc','ninja-webhook','verify-kyc']){
  response=await host(path.join(root,name,'index.ts')).run(new Request('https://test',{method:'POST',body:'{}'}));assert.equal(response.status,410);
 }
 let providerCalls=0,submissionClaims=0;
 const purchasingUser={auth:{getUser:async()=>({data:{user:{id:'customer-1'}}})}};
 const purchasingService={from:()=>({select(){return this},eq(){return this},maybeSingle:async()=>({data:{id:'purchase-1',user_id:'customer-1',provider:'rizpay',status:'created'}})}),rpc:async()=>{submissionClaims++;throw Error('Unexpected submission claim')}};
 let purchasingClients=0;
 const purchasing=host(path.join(root,'utilities-purchase/source/index.ts'),()=>++purchasingClients===1?purchasingUser:purchasingService,{checkKillSwitch:async()=>null,fetch:async()=>new Response(JSON.stringify({ok:false,error_code:'invalid_pin',status:'authorization_failed'}),{status:200}),rizPurchase:async()=>{providerCalls++;throw Error('Unexpected provider purchase')}});
 response=await purchasing.run(new Request('https://test',{method:'POST',headers:{Authorization:'Bearer test','Content-Type':'application/json'},body:JSON.stringify({purchase_id:'purchase-1',pin:'9999',recipient:{phone:'08012345678'}})}));
 const pinRejection=await response.json();assert.equal(pinRejection.ok,false);assert.equal(pinRejection.error_code,'invalid_pin');assert.equal(providerCalls,0);assert.equal(submissionClaims,0);
 console.log(`PASS: Rizpay response shape, rejected PIN stops provider submission, admin MFA, ${names.length} disabled Paystack handlers and 3 retired automated-KYC handlers.`);
})().catch(e=>{console.error(e);process.exitCode=1});
