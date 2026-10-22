import {r as React} from './index-BGTc4pIb.r195.js';
import {lockPageScroll} from './SavingsSafety.r195.js';
const h=React.createElement,subscribers=new Set();let queue=[],sequence=0;
function publish(){for(const update of subscribers)update([...queue])}
export function confirmAction(options){
 if(!subscribers.size)return Promise.resolve(false);
 const details=typeof options==='string'?{message:options}:options;
 return new Promise(resolve=>{queue.push({id:++sequence,title:'Confirm action',confirmLabel:'Confirm',...details,resolve});publish()});
}
export function AppDialogHost(){
 const [requests,setRequests]=React.useState([]),panel=React.useRef(null),active=requests[0];
 function settle(value){if(!active)return;queue=queue.filter(q=>q.id!==active.id);active.resolve(value);publish()}
 React.useEffect(()=>{subscribers.add(setRequests);return()=>{subscribers.delete(setRequests);if(!subscribers.size){for(const request of queue)request.resolve(false);queue=[]}}},[]);
 React.useEffect(()=>{if(!active)return;const prior=document.activeElement,release=lockPageScroll();panel.current?.querySelector('button')?.focus();const key=e=>{if(e.key==='Escape'){e.preventDefault();settle(false)}if(e.key==='Tab'){const nodes=[...panel.current.querySelectorAll('button')];if(e.shiftKey&&document.activeElement===nodes[0]){e.preventDefault();nodes.at(-1).focus()}else if(!e.shiftKey&&document.activeElement===nodes.at(-1)){e.preventDefault();nodes[0].focus()}}};const back=()=>settle(false);document.addEventListener('keydown',key);window.addEventListener('popstate',back);return()=>{release();document.removeEventListener('keydown',key);window.removeEventListener('popstate',back);if(prior?.isConnected)prior.focus()}},[active?.id]);
 if(!active)return null;
 return h('div',{className:'app-dialog-backdrop',onClick:e=>{if(e.target===e.currentTarget)settle(false)}},h('section',{ref:panel,className:'app-dialog',role:'alertdialog','aria-modal':true,'aria-labelledby':'app-dialog-title','aria-describedby':'app-dialog-message'},h('span',{className:'app-dialog-icon','aria-hidden':true},h('i',{className:active.icon||'fas fa-shield-halved'})),h('h2',{id:'app-dialog-title'},active.title),h('p',{id:'app-dialog-message'},active.message),h('div',{className:'app-dialog-actions'},h('button',{type:'button',className:'ghost-btn',onClick:()=>settle(false)},'Cancel'),h('button',{type:'button',className:'main-btn',onClick:()=>settle(true)},active.confirmLabel))));
}
