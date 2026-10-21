const fs=require('fs'),vm=require('vm'),path=require('path'),assert=require('assert/strict');
const assets=path.join(__dirname,'../site/assets');const read=p=>fs.readFileSync(path.join(assets,fs.readdirSync(assets).find(n=>n.startsWith(p))),'utf8');
let states=[],cursor=0,deps=[],effects=[],calls=[],route='',mode='challenge';
const h=(type,props,...children)=>({type,props:{...props,children}});
const React={createElement:h,Fragment:'fragment',useState(init){const n=cursor++;if(!(n in states))states[n]=typeof init==='function'?init():init;return[states[n],value=>states[n]=typeof value==='function'?value(states[n]):value]},useRef(init){const n=cursor++;return states[n]??(states[n]={current:init})},useEffect(fn,d){const n=cursor++;if(!deps[n]||d.some((v,i)=>v!==deps[n][i])){deps[n]=d;effects.push(fn)}}};
const client={auth:{getUser:async()=>({data:{user:{id:'user'}}}),mfa:{listFactors:async()=>({data:{totp:[{id:'totp',status:'verified'}],phone:[]}}),getAuthenticatorAssuranceLevel:async()=>({data:{currentLevel:'aal2'}}),challenge:async()=>{calls.push('challenge');return{data:{id:'fresh'}}},verify:async()=>{calls.push('verify');return{data:{}}}}}};
const ctx={React,URL,Date,Error,client,useBodyClass(){},useNavigate:()=>r=>route=r,useSearchParams:()=>[{get:k=>k==='mode'?mode:k==='returnTo'?'/security':null}],useToast:()=>({toast(){}}),useAuth:()=>({refreshMfa:async()=>false}),recordFactorChange:async()=>{},setInterval:()=>1,clearInterval(){},PinChangeDialog:'PinChangeDialog',window:{confirm:()=>true},navigator:{}};vm.createContext(ctx);vm.runInContext(read('SecurityAPI.').replace(/^export /gm,''),ctx);vm.runInContext(read('Mfa-').replace(/^import .*\n/gm,'').replace('export default function Mfa','function Mfa'),ctx);
const expand=n=>{if(n==null||typeof n!=='object')return n;if(Array.isArray(n))return n.map(expand);if(typeof n.type==='function')return expand(n.type(n.props));return{...n,props:{...n.props,children:n.props.children.map(expand)}}};
const nodes=n=>{if(!n||typeof n!=='object')return[];if(Array.isArray(n))return n.flatMap(nodes);return[n,...n.props.children.flatMap(nodes)]};
const text=n=>n==null?'':typeof n!=='object'?String(n):Array.isArray(n)?n.map(text).join(''):text(n.props.children);
function render(){cursor=0;effects=[];const tree=expand(ctx.Mfa());effects.forEach(f=>f());return tree}
const settle=()=>new Promise(r=>setImmediate(r));
(async()=>{
 let tree=render();await settle();tree=render();const input=nodes(tree).find(n=>n.props.id==='mfa-code');assert(input);input.props.onChange({target:{value:'123456'}});tree=render();const verify=nodes(tree).find(n=>n.type==='button'&&text(n)==='Verify code');await Promise.all([verify.props.onClick(),verify.props.onClick()]);assert.deepEqual(calls,['challenge','verify']);assert.equal(route,'/security');
 states=[];deps=[];calls=[];route='';mode='pin-recovery';tree=render();await settle();tree=render();nodes(tree).find(n=>n.props.id==='mfa-code').props.onChange({target:{value:'123456'}});tree=render();await nodes(tree).find(n=>n.type==='button'&&text(n)==='Verify code').props.onClick();tree=render();const recovery=nodes(tree).find(n=>n.type==='PinChangeDialog');assert(recovery?.props.initialRecovery);assert.equal(route,'');
 assert(!text(tree).includes('Generate backup codes'));assert(!read('CreatePin-').includes('split(""),'));
 console.log('PASS: actual MFA screen creates challenges, prevents duplicate verification, returns safely and opens authenticator-verified PIN recovery.');
})().catch(e=>{console.error(e);process.exitCode=1});
