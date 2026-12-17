import {r as React,P as Brand} from './index-BGTc4pIb.r192.js';
import {u as useBodyClass} from './useBodyClass-BR50YVct.r192.js';
import {u as useNavigate} from './App-gbMQUM7z.r192.js';
import Art from './FrontdoorArt-v1180.js';
const h=React.createElement;
const steps=[
 {kind:'secure',eyebrow:'SECURE PAYMENTS',title:'Your money. Your say.',text:'Confirm payments with your transaction PIN.'},
 {kind:'pay',eyebrow:'SEND WITH CONFIDENCE',title:'Across banks. Across PAXI.',text:'Transfer to Nigerian banks and PAXI accounts.'},
 {kind:'save',eyebrow:'MAKE ROOM FOR TOMORROW',title:'Big goals. Small steps.',text:'Save toward a target or choose a fixed maturity date.'},
 {kind:'pay',eyebrow:'THE EVERYDAY, HANDLED',title:'Top up. Pay. Carry on.',text:'Pay for airtime, data, electricity and cable.'}
];
export default function Onboarding(){useBodyClass('frontdoor-body');const [index,setIndex]=React.useState(0),navigate=useNavigate(),step=steps[index];const finish=()=>{try{localStorage.setItem('paxi_onboarding_completed','1')}catch{}navigate('/register',{replace:true})};return h('main',{className:'frontdoor-shell onboarding-screen'},h('header',{className:'frontdoor-header'},h('div',{className:'frontdoor-brand'},h(Brand,{variant:'mark',className:'frontdoor-mark'}),'PAXI Pay'),h('button',{className:'frontdoor-skip',onClick:finish},'Skip')),h('section',{className:'onboarding-panel','aria-live':'polite','aria-labelledby':'onboarding-title'},h(Art,{kind:step.kind}),h('span',{className:'eyebrow'},step.eyebrow),h('h1',{id:'onboarding-title'},step.title),h('p',null,step.text)),h('footer',{className:'onboarding-footer'},h('div',{className:'onboarding-progress','aria-label':`Step ${index+1} of ${steps.length}`},steps.map((item,i)=>h('button',{key:i,className:index===i?'active':'','aria-label':`Go to step ${i+1}`,'aria-current':index===i?'step':undefined,onClick:()=>setIndex(i)}))),h('button',{className:'main-btn',onClick:()=>index===steps.length-1?finish():setIndex(i=>i+1)},index===steps.length-1?'Create my account':'Continue'),index>0&&h('button',{className:'ghost-btn',onClick:()=>setIndex(i=>i-1)},'Back')))}
