const fs=require('fs'),path=require('path'),vm=require('vm'),assert=require('assert/strict');
const source=fs.readFileSync(path.join(__dirname,'../site/assets/PaymentSafety.r195.js'),'utf8').replace(/^export /gm,''),ctx=vm.createContext({Error});vm.runInContext(source,ctx);
(async()=>{
 for(const value of ['08012345678','+234 801 234 5678','2348012345678','002348012345678','(080) 1234-5678'])assert.equal(ctx.normalizeMobile(value),'08012345678');
 for(const value of ['+12025550123','invalid08012345678','080123','23408012345678'])assert.equal(ctx.normalizeMobile(value),'');
 let calls=0;const args={transferId:'transfer-1',pin:'1234'};const invoke=async response=>{const client={functions:{invoke:async()=>{calls++;return response}}};return ctx.initiateBankTransfer(client,args)};
 const http=(status,body)=>({error:{context:{status,clone:()=>({json:async()=>body})}}});
 for(const response of [http(503,{ok:true,status:'submission_unknown',transfer_id:'transfer-1'}),http(502,{}),{data:{ok:true,status:'completed',transfer_id:'someone-else'}},{data:{ok:true,status:'mystery'}}]){const result=await invoke(response);assert.equal(result.status,'submission_unknown');assert.equal(result.transfer_id,'transfer-1');assert.equal(result.resubmit_allowed,false)}
 for(const [response,code,pattern] of [[http(401,{error:'Authentication required'}),'SESSION_EXPIRED',/session expired/],[http(403,{error:'Permission required'}),undefined,/not permitted/],[http(403,{error_code:'risk_step_up_required'}),'AAL2_REQUIRED',/Additional/],[http(403,{error:'Additional authentication required'}),'AAL2_REQUIRED',/Additional/],[http(400,{error_code:'invalid_pin'}),undefined,/PIN was not accepted/]])await assert.rejects(invoke(response),e=>e.code===code&&pattern.test(e.message));
 const complete=await invoke({data:{ok:true,status:'completed',transfer_id:'transfer-1',paxi_reference:'PAXI-TEST'}});assert.equal(complete.status,'completed');
 const network=await ctx.initiateBankTransfer({functions:{invoke:async()=>{throw Error('lost connection')}}},args);assert.equal(network.status,'submission_unknown');
 const before=calls;await assert.rejects(ctx.initiateBankTransfer({functions:{invoke:async()=>{calls++}}},{...args,pin:'1'}));assert.equal(calls,before);
 const sheet=fs.readFileSync(fs.readdirSync(path.join(__dirname,'../site/assets')).filter(n=>n.startsWith('TransferSheet-')).map(n=>path.join(__dirname,'../site/assets',n))[0],'utf8');
 const start=sheet.indexOf('async function W(t)'),end=sheet.indexOf('function G()',start),body=sheet.slice(start,end);let submitted=0,release;
 const guardContext=vm.createContext({paymentBusy:{current:false},C(){},a:{execute:async()=>{submitted++;await new Promise(r=>release=r);return{ok:true,tx:{status:'completed'}}}},H(){},T(){},P(){},M:{current:{shake(){}}},b(){}});vm.runInContext(body,guardContext);
 const first=guardContext.W('1234');await guardContext.W('1234');assert.equal(submitted,1);release();await first;assert.equal(guardContext.paymentBusy.current,false);
 guardContext.a.execute=async()=>{throw Error('fixture')};await assert.rejects(guardContext.W('1234'));assert.equal(guardContext.paymentBusy.current,false);
 console.log('PASS: Nigerian own-number normalization, invalid/foreign-number refusal; bank HTTP uncertainty, malformed response, cross-reference refusal, expired session, MFA, permission denial, invalid PIN and transport loss. No requests made.');
})().catch(e=>{console.error(e);process.exitCode=1});
