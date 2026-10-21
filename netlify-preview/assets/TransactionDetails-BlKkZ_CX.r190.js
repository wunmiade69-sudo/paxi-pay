import {r as React} from './index-BGTc4pIb.r190.js';
import {a9 as useParams,u as useNavigate,b as useToast,B as Header} from './App-gbMQUM7z.r190.js';
import {D as claimTypes,c as createDispute} from './protectionApi-fuxcisK7.r190.js';
import {getReceipt,shareReceipt,saveReceipt,moneyMinor} from './ReceiptAPI.r190.js';
import {GuideLink} from './SettingsGuide.r190.js';
const h=React.createElement;
function ReceiptDetails({reference,backTo}){
 const navigate=useNavigate(),{toast}=useToast(),[model,setModel]=React.useState(null),[error,setError]=React.useState(''),[loading,setLoading]=React.useState(true),[busy,setBusy]=React.useState(''),[report,setReport]=React.useState(false),[claim,setClaim]=React.useState('unauthorized'),[message,setMessage]=React.useState('');
 const active=React.useRef(false),lock=React.useRef(false),loadVersion=React.useRef(0);
 async function load(){const version=++loadVersion.current;setLoading(true);try{const next=await getReceipt(reference);if(active.current&&version===loadVersion.current){setModel(next);setError('')}}catch(e){if(active.current&&version===loadVersion.current)setError(e.message||'Could not load this receipt')}finally{if(active.current&&version===loadVersion.current)setLoading(false)}}
 React.useEffect(()=>{active.current=true;load();return()=>{active.current=false;loadVersion.current++}},[reference]);
 async function action(kind){if(lock.current)return;lock.current=true;setBusy(kind);try{const fresh=await getReceipt(reference);if(!active.current)return;setModel(fresh);if(kind==='save'){const result=await saveReceipt(reference);toast(result==='picker'?'Choose where to save the PDF':'Receipt downloaded','success')}else{const result=await shareReceipt(fresh);if(result==='copied')toast('Receipt copied','success')}}catch(e){if(active.current)toast(e.message||'Receipt is unavailable','error')}finally{lock.current=false;if(active.current)setBusy('')}}
 async function submit(e){e.preventDefault();if(lock.current||message.trim().length<10)return;lock.current=true;setBusy('report');try{const result=await createDispute({transactionReference:reference,claimType:claim,narrative:message.trim()});if(active.current)navigate('/support/investigations/'+encodeURIComponent(result.complaint_reference))}catch(e){toast(e.message||'Could not open the case','error')}finally{lock.current=false;if(active.current)setBusy('')}}
 return h('main',{className:'page-wrap transaction-details-page compact-receipt-page'},h(Header,{title:'Transaction details',right:h('button',{className:'text-link',onClick:load,disabled:loading||!!busy},'Refresh')}),
 loading&&!model?h('section',{className:'card',role:'status'},'Loading receipt…'):!model?h('section',{className:'card',role:'alert'},h('p',null,error||'Receipt not found'),h('button',{className:'main-btn',onClick:load},'Retry'),h('button',{className:'ghost-btn',onClick:()=>navigate('/history')},'History')):
 h(React.Fragment,null,error&&h('p',{className:'support-refresh-warning',role:'status'},error),
 h('section',{className:'card paxi-receipt','aria-label':'PAXI transaction record'},h('div',{className:'paxi-receipt-brand'},h('strong',null,'PAXI'),h('span',null,model.complete?'Transaction receipt':'Transaction record')),
 h('div',{className:'paxi-receipt-hero'},h('span',{className:'receipt-state '+model.status.tone},model.status.label),h('h1',null,moneyMinor(model.amount)),h('p',null,model.type)),
 model.notice&&h('p',{className:'receipt-status-note',role:'status'},model.notice),
 h('dl',{className:'paxi-receipt-rows'},...model.rows.map(([k,v],i)=>h('div',{key:k+i,className:k===model.totalLabel?'receipt-total-row':''},h('dt',null,k),h('dd',null,v)))),
 model.token&&h('section',{className:'receipt-token'},h('span',null,'Prepaid electricity token'),h('strong',null,String(model.token)),h('button',{className:'ghost-btn',onClick:async()=>{try{await navigator.clipboard.writeText(String(model.token));toast('Token copied','success')}catch{toast('Could not copy the token','error')}}},'Copy token')),
 h('footer',null,'paxisupport@gmail.com')),
 h('div',{className:'receipt-actions'},h('button',{className:'main-btn',onClick:()=>action('save'),disabled:!!busy,'aria-busy':busy==='save'},busy==='save'?'Preparing PDF…':'Save PDF'),h('button',{className:'ghost-btn',onClick:()=>action('share'),disabled:!!busy,'aria-busy':busy==='share'},busy==='share'?'Preparing…':'Share'),h('button',{className:'ghost-btn',onClick:async()=>{try{await navigator.clipboard.writeText(reference);toast('Reference copied','success')}catch{toast('Could not copy the reference','error')}}},'Copy reference')),
 backTo&&h('button',{className:'ghost-btn',onClick:()=>navigate(backTo)},'Back to savings'),
 h('div',{className:'receipt-help-row'},h('button',{className:'text-link',onClick:()=>setReport(!report),disabled:!!busy},report?'Close report':'Report an issue'),h(GuideLink,{topic:'receipts'})),
 report&&h('form',{className:'card support-form',onSubmit:submit},h('h2',null,'Report a transaction'),h('label',null,'Issue type',h('select',{value:claim,onChange:e=>setClaim(e.target.value),disabled:!!busy},...claimTypes.map(c=>h('option',{key:c.value,value:c.value},c.label)))),h('label',null,'What happened?',h('textarea',{value:message,onChange:e=>setMessage(e.target.value),maxLength:4000,minLength:10,required:true,rows:4,disabled:!!busy})),h('button',{className:'main-btn',type:'submit',disabled:!!busy||message.trim().length<10},busy==='report'?'Submitting…':'Submit report'))));
}
export default function TransactionDetails(){const {reference=''}=useParams();return h(ReceiptDetails,{key:reference,reference});}

export {ReceiptDetails};
