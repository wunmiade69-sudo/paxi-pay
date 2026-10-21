import {r as React} from './index-BGTc4pIb.r192.js';
import {a9 as useParams,u as useNavigate,b as useToast,B as Header} from './App-gbMQUM7z.r192.js';
import {a as getCase,r as reply} from './supportApi-BcnyDoxj.r192.js';
const h=React.createElement;
const date=value=>{try{return new Intl.DateTimeFormat(undefined,{dateStyle:'medium',timeStyle:'short'}).format(new Date(value))}catch{return 'Date unavailable'}};
const label=value=>String(value||'').replaceAll('_',' ').replace(/\b\w/g,c=>c.toUpperCase());
function Conversation({reference}) {
 const navigate=useNavigate(),{toast}=useToast(),[data,setData]=React.useState(null),[draft,setDraft]=React.useState(''),[loading,setLoading]=React.useState(true),[sending,setSending]=React.useState(false),[error,setError]=React.useState(''),[sendError,setSendError]=React.useState(''),[updated,setUpdated]=React.useState(null),[newReply,setNewReply]=React.useState(false);
 const active=React.useRef(false),fetching=React.useRef(false),sendLock=React.useRef(false),request=React.useRef(null),draftRef=React.useRef(''),messages=React.useRef(null),nearBottom=React.useRef(true);
 async function load(){
  if(fetching.current||!active.current)return;fetching.current=true;
  try{const next=await getCase(reference);if(active.current){setData(old=>{if(old&&next.events?.length>old.events?.length&&!nearBottom.current)setNewReply(true);return next});setError('');setUpdated(new Date());}}
  catch(e){if(active.current)setError(e.message||'Could not refresh this conversation');}
  finally{fetching.current=false;if(active.current)setLoading(false);}
 }
 React.useEffect(()=>{
  active.current=true;let timer;
  async function poll(){if(document.visibilityState!=='hidden')await load();if(active.current)timer=window.setTimeout(poll,7000)}
  const focus=()=>{if(document.visibilityState!=='hidden')load()};poll();window.addEventListener('focus',focus);document.addEventListener('visibilitychange',focus);
  return()=>{active.current=false;window.clearTimeout(timer);window.removeEventListener('focus',focus);document.removeEventListener('visibilitychange',focus)};
 },[reference]);
 React.useEffect(()=>{if(nearBottom.current&&messages.current)messages.current.scrollTop=messages.current.scrollHeight},[data?.events?.length,data?.case?.id]);
 async function send(e){
  e.preventDefault();const body=draftRef.current.trim();if(body.length<2||sendLock.current)return;
  sendLock.current=true;setSending(true);setSendError('');
  if(!request.current||request.current.body!==body)request.current={body,id:crypto.randomUUID()};
  const attempt=request.current;
  try{await reply(reference,body,attempt.id);if(!active.current)return;if(draftRef.current.trim()===body){draftRef.current='';setDraft('')}request.current=null;nearBottom.current=true;await load();toast('Message sent to PAXI Support','success');}
  catch(e){if(active.current)setSendError(e.message||'Could not send. Your message is still here; try again.');}
  finally{sendLock.current=false;if(active.current)setSending(false);}
 }
 const item=data?.case,events=Array.isArray(data?.events)?data.events:[],closed=['resolved','closed'].includes(item?.status);
 const scrollEnd=()=>{if(messages.current)messages.current.scrollTop=messages.current.scrollHeight;nearBottom.current=true;setNewReply(false)};
 if(loading)return h('main',{className:'page-wrap support-conversation-page'},h(Header,{title:'PAXI Support'}),h('div',{className:'card support-loading',role:'status'},'Loading your conversation…'));
 if(!item)return h('main',{className:'page-wrap support-conversation-page'},h(Header,{title:'PAXI Support'}),h('div',{className:'card',role:'alert'},h('p',null,error||'Support case not found.'),h('button',{className:'main-btn',onClick:load},'Try again'),h('button',{className:'ghost-btn',onClick:()=>navigate('/support')},'Back to Support')));
 function bubble(message,who,created,key){return h('article',{key,className:'support-bubble '+(who==='PAXI Support'?'staff':who==='You'?'customer':'system')},h('strong',null,who),h('p',null,message),h('time',{dateTime:created},date(created)));}
 return h('main',{className:'page-wrap support-conversation-page'},h(Header,{title:'PAXI Support',right:h('button',{className:'text-link',onClick:load},'Refresh')}),
  h('div',{className:'page-intro'},h('span',{className:'eyebrow'},'YOUR SUPPORT CONVERSATION'),h('h1',null,item.subject),h('p',null,item.reference+' · '+label(item.status))),
  error&&h('div',{className:'support-refresh-warning',role:'status'},'Refresh failed. Your conversation and draft are retained. ',h('button',{className:'text-link',onClick:load},'Retry')),
  h('section',{className:'card support-chat-card','aria-label':'Support conversation'},
   h('div',{className:'support-chat-head'},h('div',null,h('span',{className:'support-avatar','aria-hidden':true},h('i',{className:'fas fa-headset'})),h('strong',null,'PAXI Support'),h('small',null,'Replies appear here when a support agent responds.')),h('span',{className:'status-pill'},label(item.status))),
   h('p',{className:'support-sync-note',role:'status'},updated?'Updated '+updated.toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'})+' · Checks pause while the app is in the background.':'Checking for updates…'),
   h('div',{className:'support-chat-messages',ref:messages,role:'log','aria-label':'Messages','aria-live':'polite','aria-relevant':'additions',tabIndex:0,onScroll:()=>{const el=messages.current;if(el){nearBottom.current=el.scrollHeight-el.scrollTop-el.clientHeight<90;if(nearBottom.current)setNewReply(false)}}},
    bubble(item.message,'You',item.created_at,'initial'),...events.filter(e=>e.message&&e.event_type!=='case_created').map(e=>bubble(e.message,e.actor_role==='staff'?'PAXI Support':e.actor_role==='customer'?'You':'Case update',e.created_at,e.id))),
   newReply&&h('button',{className:'support-new-reply ghost-btn',onClick:scrollEnd},'New message ↓'),
   closed?h('div',{className:'support-closed-note'},h('span',null,'This case is closed. Still need help?'),h('button',{className:'ghost-btn',onClick:()=>navigate('/support')},'Open another case')):
   h('form',{className:'support-chat-compose',onSubmit:send},h('label',{htmlFor:'support-message'},'Your message'),h('textarea',{id:'support-message',value:draft,onChange:e=>{draftRef.current=e.target.value;setDraft(e.target.value)},maxLength:2000,rows:3,placeholder:'Write a message…',disabled:sending}),sendError&&h('p',{role:'alert',className:'promo-inline-error'},sendError),h('div',null,h('span',null,draft.length+'/2000'),h('button',{className:'main-btn',type:'submit',disabled:sending||draft.trim().length<2,'aria-busy':sending},sending?'Sending…':sendError?'Retry message':'Send message')))),
  h('p',{className:'support-form-note'},'Never send your PIN, password, email code, recovery code or secret keys. Email support: ',h('a',{href:'mailto:paxisupport@gmail.com'},'paxisupport@gmail.com')));
}
export default function SupportConversation(){const {reference=''}=useParams();return h(Conversation,{key:reference,reference});}
