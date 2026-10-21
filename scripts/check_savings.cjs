const fs=require('fs'),path=require('path'),vm=require('vm'),assert=require('assert/strict'),crypto=require('crypto');
const assets=path.join(__dirname,'../site/assets');const read=prefix=>fs.readFileSync(path.join(assets,fs.readdirSync(assets).find(n=>n.startsWith(prefix))),'utf8');
const helper=read('SavingsSafety.').replace(/^export /gm,'');const ctx={Intl,Date,console};vm.createContext(ctx);vm.runInContext(helper,ctx);
for(const [value,want] of [['1,234.56',123456],['0.01',1],[' 2500 ',250000],['100.10',10010],['1e3',0],['-5',0],['0.001',0],['1,2',0],['Infinity',0],['1.234',0],['9007199254740992',0]])assert.equal(ctx.savingsMinor(value),want,value);
const store=new Map(),storage={getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)};
const attempt=()=>ctx.savingsAttempt(storage,['user-a','goal-a','deposit',100,0],crypto.randomUUID);
const first=attempt();assert.equal(attempt().id,first.id);first.complete();assert.notEqual(attempt().id,first.id);
assert.notEqual(ctx.savingsAttempt(storage,['user-b','goal-a','deposit',100,0],crypto.randomUUID).id,attempt().id);
assert.throws(()=>ctx.savingsAttempt({getItem(){throw Error('blocked')}},['a'],crypto.randomUUID),/storage/);
// Execute the maintained API adapter with a simulated lost response after commit.
const app=read('App-gbMQUM7z.');const adapter=app.slice(app.indexOf('async function Dp('),app.indexOf('async function savingsRecentActivity('));
const rpcCalls=[];let shouldFail=true,ok=true;const api={Re(){},Qd:crypto.randomUUID,W:n=>Number(n||0)/100,B:(e,fallback)=>Error(e.message||fallback),savedSavingsAttempt:ctx.savingsAttempt,sessionStorage:storage,x:{auth:{getSession:async()=>({data:{session:{user:{id:'user-c'}}}})},rpc:async(name,args)=>{rpcCalls.push({name,args});if(shouldFail)throw Error('lost response');return{data:{ok,status:ok?'completed':'authorization_failed',net_amount_minor:100,amount_minor:100,fee_minor:0}}}}};vm.createContext(api);vm.runInContext(adapter,api);
// Execute the actual action modal using lightweight hook/JSX stand-ins.
let states=[],cursor=0,transferCalls=0,release,closed=0;const make=(type,props)=>({type,props:props||{}});const react={Fragment:'fragment',useState(init){const i=cursor++;if(!(i in states))states[i]=typeof init==='function'?init():init;return [states[i],v=>states[i]=typeof v==='function'?v(states[i]):v]},useRef(init){const i=cursor++;return states[i]??(states[i]={current:init})},useEffect(){}};
const ui={r:react,s:{jsx:make,jsxs:make,Fragment:'fragment'},D:()=>({toast(){}}),Q:ctx.savingsMinor,c:n=>`NGN ${Number(n).toFixed(2)}`,useSavingsDialog(){},X:'PIN',V:async()=>({amount_minor:10000,fee_minor:250,amount:100,fee:2.5,netAmount:97.5}),z:async()=>{transferCalls++;await new Promise(r=>release=r);return{netAmount:1234.56,reference:'TEST'}}};
const goal=read('SavingsGoal-');vm.createContext(ui);vm.runInContext(goal.slice(goal.indexOf('function J('),goal.indexOf('function q(')),ui);
const render=()=>{cursor=0;return ui.J({action:'deposit',goal:{id:'goal-a',name:'Travel',balance:50},onClose:()=>closed++,onDone(){}})};
const nodes=node=>{if(!node||typeof node!=='object')return[];return[node,...[].concat(node.props.children||[]).flatMap(nodes)]};
(async()=>{
 const req={goalId:'goal-a',operationType:'deposit',amountMinor:100,pin:'1234'};
 await assert.rejects(api.Dp(req),/lost response/);const original=rpcCalls.at(-1).args.p_operation_id;shouldFail=false;await api.Dp(req);assert.equal(rpcCalls.at(-1).args.p_operation_id,original);assert.equal(rpcCalls.at(-1).name,'paxi_savings_transfer_reviewed');await api.Dp(req);assert.notEqual(rpcCalls.at(-1).args.p_operation_id,original);
 ok=false;await assert.rejects(api.Dp({...req,goalId:'goal-b'}));const rejected=rpcCalls.at(-1).args.p_operation_id;ok=true;await api.Dp({...req,goalId:'goal-b'});assert.equal(rpcCalls.at(-1).args.p_operation_id,rejected);
 let tree=render();nodes(tree).find(n=>n.type==='input').props.onChange({target:{value:'1,234.56'}});tree=render();assert(JSON.stringify(tree).includes('NGN 1284.56'));nodes(tree).find(n=>n.props.children==='Review & authorize').props.onClick();tree=render();const pin=nodes(tree).find(n=>n.type==='PIN');const p=pin.props.onComplete('1234');await pin.props.onComplete('1234');assert.equal(transferCalls,1);tree=render();assert(nodes(tree).find(n=>n.props['aria-label']==='Close').props.disabled);release();await p;tree=render();assert(JSON.stringify(tree).includes('TEST'));
 console.log('PASS: exact kobo inputs, grouped previews, retry IDs after lost responses/rejected PIN, account isolation, single PIN submission, busy close protection and completed reference.');
})().catch(e=>{console.error(e);process.exitCode=1});
