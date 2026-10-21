// Optional local developer checks. Android and CI builds do not require Node.js.
const fs=require('fs'),path=require('path'),vm=require('vm'),assert=require('assert/strict');
const {stripTypeScriptTypes}=require('node:module');
const root=path.join(__dirname,'../supabase/functions');
function walk(d){return fs.readdirSync(d,{withFileTypes:true}).flatMap(x=>x.isDirectory()?walk(path.join(d,x.name)):[path.join(d,x.name)]);}
function js(s){return stripTypeScriptTypes(s.replace(/\bimport(?=\s|["'\{*])[^;]*;/g,''),{mode:'transform'}).replace(/^export /gm,'');}
let count=0;for(const file of walk(root).filter(x=>x.endsWith('.ts'))){new vm.Script(js(fs.readFileSync(file,'utf8')),{filename:file});count++;}
function load(file,extra={}){const ctx={Request,Response,Headers,URL,URLSearchParams,AbortController,setTimeout,clearTimeout,crypto:globalThis.crypto,console,atob,btoa,Deno:{env:{get:k=>k==='PAXI_APP_URL'?'https://paxi-pay2.netlify.app':'test'},serve:()=>{}},...extra};vm.createContext(ctx);vm.runInContext(js(fs.readFileSync(file,'utf8')),ctx);return ctx;}
function service(result){let calls=0;return {rpc:async()=>{calls++;return {data:result}},from:()=>({select(){return this},eq(){return this},maybeSingle:async()=>({data:null})}),get calls(){return calls}};}
(async()=>{
 const vaFiles=walk(path.join(root,'flutterwave-virtual-account'));
 const va=load(vaFiles.find(x=>x.endsWith('/index.ts'))),cors=load(vaFiles.find(x=>x.endsWith('/cors.ts')));
 for(const origin of ['https://localhost','capacitor://localhost','https://paxi-pay2.netlify.app'])assert.equal(cors.corsHeaders(new Request('https://test',{headers:{origin}})).get('Access-Control-Allow-Origin'),origin);
 assert.equal(cors.corsHeaders(new Request('https://test',{headers:{origin:'https://evil.example'}})).get('Access-Control-Allow-Origin'),null);
 va.requestJson=async()=>({response:{ok:true},body:{status:'success',data:[{reference:'wrong'}]}});
 assert.equal(await va.fetchVirtualAccount('token',{reference:'correct'}),null);
 let persisted=false;
 await assert.rejects(va.persistVirtualAccount({from:()=>{persisted=true;throw Error()}},'user',{reference:'ref',provider_customer_id:'cus_good'},{id:'van_1',account_number:'1234567890',currency:'NGN',reference:'ref',customer_id:'cus_bad',account_type:'static',status:'active'},{}));assert.equal(persisted,false);
 const user={rpc:async()=>({data:{provider_account_id:'van_1',provider_customer_id:'cus_1',provider_reference:'va_ref'}})};
 va.getAccessToken=async()=>'token';va.majorAmountToMinor=n=>Number(n)*100;
 const provider=(customer)=>async url=>({response:{ok:true},body:{status:'success',data:url.includes('?')?[{id:'chg_1'}]:{id:'chg_1',status:'succeeded',currency:'NGN',amount:100,reference:'charge-ref',customer:{id:customer}}}});
 va.requestJson=provider('cus_1');
 for(const [result,credit] of [[{ok:true,ignored:true,duplicate:false},0],[{ok:true,status:'credited',duplicate:true},0],[{ok:true,status:'credited',duplicate:false},1],[{ok:false},0]])assert.equal((await va.requeryDeposits(user,service(result),'uuid')).credited,credit);
 va.requestJson=provider('cus_OTHER');const svc=service({ok:true,status:'credited'});assert.equal((await va.requeryDeposits(user,svc,'uuid')).credited,0);assert.equal(svc.calls,0);
 console.log(`PASS: ${count} TypeScript files parse; native origins, account matching, ownership, duplicate/ignored counting, and cross-customer reconciliation.`);
})().catch(e=>{console.error(e);process.exitCode=1});
