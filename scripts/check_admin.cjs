const fs=require('fs'),path=require('path'),vm=require('vm'),assert=require('assert/strict'),{stripTypeScriptTypes}=require('node:module');
const root=path.resolve(__dirname,'..'),admin='10000000-0000-4000-8000-000000000001',record='20000000-0000-4000-8000-000000000001';
function token(aal='aal2',session=admin){return 'header.'+Buffer.from(JSON.stringify({aal,session_id:session})).toString('base64url')+'.signature'}
function host({allowed=true,valid=true,kind='p2p_transfer'}={}){
 const calls=[];let handler;
 const user={auth:{getUser:async()=>({data:{user:{id:admin}}})}};
 const service={rpc:async(name,args)=>{calls.push([name,args]);if(name==='paxi_admin_authorize')return {data:allowed};if(name==='paxi_admin_validate_session')return {data:valid};if(name==='paxi_rate_limit_consume')return {data:true};if(name==='paxi_admin_context')return {data:{enabled:true,role:'ANALYST',permissions:['view_financial','view_audit']}};if(name==='paxi_admin_transaction_queue')return {data:[{id:record,status:'submission_unknown'}]};return {data:{ok:true}}},from:name=>({select(){return this},eq(){return this},maybeSingle:async()=>({data:{id:record,transaction_type:kind}}),insert:async()=>({data:null})})};
 let clients=0;const context={Request,Response,Headers,URL,crypto,console,atob,Date,Set,$:()=>++clients===1?user:service,X:{},Deno:{env:{get:()=> 'configured'},serve:fn=>handler=fn}};
 vm.createContext(context);vm.runInContext(stripTypeScriptTypes(fs.readFileSync(path.join(root,'supabase/functions/admin-gateway/index.ts'),'utf8').replace(/\bimport(?=\s|["'\{*])[^;]*;/g,''),{mode:'transform'}),context);
 return {calls,run:(operation,params={},jwt=token(),origin='https://xi-pay.netlify.app')=>handler(new Request('https://test',{method:'POST',headers:{authorization:'Bearer '+jwt,Origin:origin,'Content-Type':'application/json'},body:JSON.stringify({operation,...params})}))};
}
(async()=>{
 let app=host(),response=await app.run('admin_transaction_queue',{},token('aal1'));assert.equal(response.status,403);assert.equal((await response.json()).code,'MFA_REQUIRED');assert.equal(app.calls.length,0);
 app=host({valid:false});response=await app.run('admin_transaction_queue');assert.equal(response.status,401);assert.equal((await response.json()).code,'SESSION_EXPIRED');assert(!app.calls.some(c=>c[0]==='paxi_admin_transaction_queue'));
 app=host({allowed:false});response=await app.run('admin_team_set_role',{target_user_id:record,role:'SUPER_ADMIN',enabled:true});assert.equal(response.status,403);assert(!app.calls.some(c=>c[0]==='paxi_admin_set_team_role'));
 app=host();response=await app.run('admin_context',{},token('aal1'));assert.equal(response.status,200);assert.equal((await response.json()).result.permissions[0],'view_financial');
 app=host();response=await app.run('admin_transaction_queue',{transaction_type:'airtime'});assert.equal(response.status,200);assert.equal((await response.json()).result[0].status,'submission_unknown');
 app=host();response=await app.run('risk_list_cases');assert.equal(response.status,200);assert(app.calls.some(([name,args])=>name==='paxi_admin_authorize'&&args.p_operation==='manage_risk'));
 app=host();response=await app.run('reconciliation_list');assert.equal(response.status,200);assert(app.calls.some(([name,args])=>name==='paxi_admin_authorize'&&args.p_operation==='manage_reconciliation'));
 app=host();response=await app.run('manual_adjustment',{wallet_id:record,amount_minor:100,reason:'Test reason',approval_reference:'Test approval'});assert.equal(response.status,400);assert(!app.calls.some(c=>c[0]==='paxi_manual_adjustment'));
 app=host({kind:'bank_transfer'});response=await app.run('reverse_transaction',{transaction_id:record,reason:'Test reason',idempotency_key:record});assert.equal(response.status,409);assert.equal((await response.json()).code,'REVERSAL_WORKFLOW_REQUIRED');assert(!app.calls.some(c=>c[0]==='paxi_reverse_transaction'));
 app=host();response=await app.run('admin_context',{},token(),'https://evil.example');assert.equal(response.status,403);assert.equal(app.calls.length,0);
 const permissionFile=fs.readdirSync(path.join(root,'site/assets')).find(n=>n.startsWith('AdminPermissions.')&&n.endsWith('.js'));
 const permissionContext=vm.createContext({Set,Array});vm.runInContext(fs.readFileSync(path.join(root,'site/assets',permissionFile),'utf8').replace(/export /g,''),permissionContext);
 const can=permissionContext.canOpenAdminModule;
 assert(can('transactions',['view_financial']));assert(can('audit',['view_audit']));assert(!can('team',['view_financial','view_audit']));assert(!can('kyc',['manage_cases']));assert(!can('reconciliation',['view_financial']));assert(can('kyc',['review_kyc']));assert(!can('betting',['manage_staff']));assert(!can('unknown',['manage_staff']));
 const operations=fs.readFileSync(path.join(root,'site/assets',fs.readdirSync(path.join(root,'site/assets')).find(n=>n.startsWith('Operations-')&&n.endsWith('.js'))),'utf8');
 const boot=operations.slice(operations.indexOf('    async function z(){'),operations.indexOf('    j.useEffect(()=>{\n        z();'));
 async function bootRole(permissions,expected){const called=[];const state={};const set=name=>value=>state[name]=typeof value==='function'?value(state[name]||{}):value;const ctx={Promise,Date,adminPermissions:permissionContext.adminPermissions,safeAdminServices:permissionContext.safeAdminServices,xi:async()=>({enabled:true,role:'TEST',permissions}),t:(message)=>{throw Error(message)},...Object.fromEntries(['Ie','le','Te','v','Ce','re','ke','Ae','we','Ee','Ue','je','M','w','Fn'].map(name=>[name,set(name)]))};for(const name of ['oi','di','ji','gi','ki','Mi','Rn','yi','bi','Ci','Ei'])ctx[name]=async()=>{called.push(name);return {admin:{},system:{},items:[],queue:[],events:[],cases:[]}};vm.createContext(ctx);vm.runInContext(boot,ctx);await ctx.z();assert.deepEqual(called.sort(),expected.sort());assert.equal(state.Te,true);}
 await bootRole(['view_financial','view_audit'],['ki','Mi','Rn']);
 await bootRole(['review_kyc'],['gi']);
 await bootRole(['manage_cases'],['oi','di','ji']);
 await bootRole(['view_financial','view_audit','manage_reconciliation'],['ki','Mi','Rn','bi','Ci']);
 console.log('PASS: admin MFA on data reads, revoked sessions, permissions, CORS, stable financial request keys, external reversal rejection, utility/pending queues and role-specific dashboard loading.');
})().catch(error=>{console.error(error);process.exitCode=1});
