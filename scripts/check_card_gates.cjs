const fs=require('fs'),vm=require('vm'),path=require('path'),assert=require('assert/strict'),{stripTypeScriptTypes}=require('node:module');
const file=path.resolve(__dirname,'../supabase/functions/card-api/index.ts');
let handler,providerCalls=0,clientCount=0;const user={auth:{getUser:async()=>({data:{user:{id:'customer'}}})}};const service={from:()=>({select(){return this},eq(){return this},order:async()=>({data:[]})})};
const context={Request,Response,Headers,AbortController,setTimeout,clearTimeout,console,Date,fetch:async()=>{providerCalls++;throw Error('Provider should not be called')},createClient:()=>++clientCount%2===1?user:service,Deno:{env:{get:name=>name==='CARD_PROVIDER'?'flutterwave':name==='FLW_VIRTUAL_CARDS_ENABLED'?'true':'configured'},serve:fn=>handler=fn}};
vm.createContext(context);vm.runInContext(stripTypeScriptTypes(fs.readFileSync(file,'utf8').replace(/\bimport(?=\s|["'\{*])[^;]*;/g,''),{mode:'transform'}),context);
(async()=>{
 let response=await handler(new Request('https://test',{method:'OPTIONS',headers:{Origin:'https://localhost'}}));assert.equal(response.headers.get('Access-Control-Allow-Origin'),'https://localhost');
 response=await handler(new Request('https://test',{method:'POST',headers:{Authorization:'Bearer test','Content-Type':'application/json'},body:JSON.stringify({action:'list'})}));let body=await response.json();assert.equal(body.provider_configured,false);assert.equal(body.funding_configured,false);assert.equal(body.card_management_configured,true);
 for(const action of ['issue_virtual','fund']){response=await handler(new Request('https://test',{method:'POST',headers:{Authorization:'Bearer test','Content-Type':'application/json'},body:JSON.stringify({action})}));assert.equal(response.status,503);body=await response.json();assert.equal(body.code,'CARD_ONBOARDING_REQUIRED')}
 assert.equal(providerCalls,0);console.log('PASS: native card preflight, disabled issuance/funding flags and no new provider calls; existing card management capability preserved.');
})().catch(error=>{console.error(error);process.exitCode=1});
