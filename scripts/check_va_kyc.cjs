const fs=require('fs'),vm=require('vm'),assert=require('assert'),{stripTypeScriptTypes}=require('node:module'),{webcrypto}=require('crypto');
const source=fs.readFileSync('project/supabase/functions/flutterwave-virtual-account/index.ts','utf8');
const ctx={Deno:{env:{get:()=>''},serve(){}},crypto:webcrypto,AbortController,setTimeout,clearTimeout,console};vm.createContext(ctx);vm.runInContext(stripTypeScriptTypes(source.replace(/^import .*;\n/gm,'')),ctx);
const chain=result=>{const q={};for(const m of ['select','eq','order','limit'])q[m]=()=>q;q.maybeSingle=async()=>result;return q};
(async()=>{
let calls=[];ctx.requestJson=async(path,token,opts,key)=>{calls.push({path,body:JSON.parse(opts.body),key});return{response:{ok:true,status:200},body:{data:{id:'customer-1'}}}};
const svc={from:()=>({...chain({data:null}),upsert:async()=>({error:null})})};
const user={id:'11111111-1111-4111-8111-111111111111',email:'verified@example.test',email_confirmed_at:'2026-10-21'};
await ctx.getOrCreateCustomer(svc,user,{name:'Approved Legal Name',email:'edited@example.test'},'token');assert.equal(calls[0].body.email,user.email);assert.deepEqual(calls[0].body.name,{first:'Approved',last:'Legal Name'});
await assert.rejects(()=>ctx.getOrCreateCustomer(svc,{...user,email_confirmed_at:null},{name:'Approved Name'},'token'),/Verify your email/);assert.equal(calls.length,1);
await assert.rejects(()=>ctx.getOrCreateCustomer(svc,user,{name:'Nickname'},'token'),/full legal name/);assert.equal(calls.length,1);
let provisioning={id:'req',status:'pending',reference:'stable-reference',idempotency_key:'stable-key'},record={};
const mock={from:table=>table==='paxi_dva_consents'?chain({data:{provider:'flutterwave',consent_version:'v1'}}):{update:data=>{Object.assign(record,data);return chain({data:{...provisioning,...data}})}}};
ctx.getAccessToken=async()=>'token';ctx.ensureProvisioning=async()=>provisioning;ctx.getOrCreateCustomer=async(s,u,p)=>{assert.equal(p.name,'Approved Legal Name');return'customer-1'};ctx.persistVirtualAccount=async(s,u,p,a)=>a;ctx.fetchVirtualAccount=async()=>({id:'existing'});
for(const idType of ['NIN','BVN']){
 ctx.getKycSecret=async()=>({id:'kyc',idType,idNumber:'00000000001',legalName:'Approved Legal Name'});calls=[];
 ctx.requestJson=async(path,token,opts,key)=>{calls.push({path,body:JSON.parse(opts.body),key});return{response:{ok:true,status:200},body:{status:'success',data:{id:'account'}}}};
 provisioning.status='pending';await ctx.processAssignment(mock,user,{name:'Edited Nickname'},'v1');assert.equal(calls.length,1);assert.equal(calls[0].body.account_type,'static');assert.equal(calls[0].body.amount,0);assert.equal(calls[0].body.narration,'Approved Legal Name');assert.equal(calls[0].body[idType.toLowerCase()],'00000000001');assert.equal(calls[0].key,'stable-key');
 provisioning.status='active';await ctx.processAssignment(mock,user,{name:'Edited'},'v1');assert.equal(calls.length,1);
}
assert(source.includes('String(secret.id_type)!==String(submission.id_type)'));
console.log('PASS: confirmed Auth email, approved legal name, NIN/BVN static zero-amount payloads, stable request key, existing-account reuse and identity-type guard. Mocked provider only.');
})().catch(e=>{console.error(e);process.exitCode=1});
