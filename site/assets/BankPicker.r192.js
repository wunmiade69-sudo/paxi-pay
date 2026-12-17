import {lockPageScroll} from "./SavingsSafety.r192.js";
import {r as React} from './index-BGTc4pIb.r192.js';
const h=React.createElement;
export const normalizeBankName=value=>String(value||'').toLowerCase().normalize('NFKD').replace(/[^a-z0-9]/g,'');
let catalogPromise;
function loadCatalog(){return catalogPromise ||= fetch('/brand/banks/catalog.json').then(r=>r.ok?r.json():[]).catch(()=>[])}
export function findBankLogo(bank,catalog){
 const code=String(bank.code||'');const name=normalizeBankName(bank.name);
 return catalog.find(item=>(code&&(item.code===code||item.scCode===code))||[item.name,...item.aliases].some(alias=>normalizeBankName(alias)===name))?.logo||null;
}
export function filterBanks(banks,query){const q=normalizeBankName(query);return banks.filter(b=>!q||normalizeBankName(b.name).includes(q)||String(b.code||'').includes(q)).sort((a,b)=>a.name.localeCompare(b.name))}
export function BankLogo({bank,catalog=[]}){
 const [broken,setBroken]=React.useState(false),src=findBankLogo(bank,catalog);
 React.useEffect(()=>setBroken(false),[src]);
 return h('span',{className:'bank-logo','aria-hidden':true},src&&!broken?h('img',{src,alt:'',width:38,height:38,onError:()=>setBroken(true)}):h('i',{className:'fas fa-building-columns'}));
}
export function BankPicker({banks,value,onChange,disabled=false}){
 const [open,setOpen]=React.useState(false),[query,setQuery]=React.useState(''),[catalog,setCatalog]=React.useState([]);
 const trigger=React.useRef(null),input=React.useRef(null),dialog=React.useRef(null),id=React.useId();
 const selected=banks.find(b=>String(b.id)===String(value)),results=filterBanks(banks,query);
 React.useEffect(()=>{let alive=true;loadCatalog().then(v=>alive&&setCatalog(v));return()=>{alive=false}},[]);
 React.useEffect(()=>{if(!open)return;const releaseScroll=lockPageScroll();input.current?.focus();function key(e){if(e.key==='Escape'){e.preventDefault();setOpen(false)}if(e.key==='Tab'){const all=[...dialog.current.querySelectorAll('button:not(:disabled),input')];const first=all[0],last=all.at(-1);if(e.shiftKey&&document.activeElement===first){e.preventDefault();last?.focus()}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first?.focus()}}}document.addEventListener('keydown',key);return()=>{releaseScroll();document.removeEventListener('keydown',key);trigger.current?.focus()}},[open]);
 return h(React.Fragment,null,h('button',{ref:trigger,type:'button',className:'bank-picker-trigger',disabled,'aria-haspopup':'dialog','aria-expanded':open,onClick:()=>{setQuery('');setOpen(true)}},h(BankLogo,{bank:selected||{},catalog}),h('span',null,selected?.name||'Choose bank'),h('i',{className:'fas fa-chevron-down','aria-hidden':true})),
 open&&h('div',{className:'bank-picker-backdrop',onClick:e=>{if(e.target===e.currentTarget)setOpen(false)}},h('section',{ref:dialog,className:'bank-picker-panel',role:'dialog','aria-modal':true,'aria-labelledby':id},h('header',null,h('h2',{id},'Choose bank'),h('button',{type:'button','aria-label':'Close bank search',onClick:()=>setOpen(false)},'×')),h('div',{className:'bank-search-field'},h('i',{className:'fas fa-magnifying-glass','aria-hidden':true}),h('input',{ref:input,type:'search',inputMode:'search',enterKeyHint:'search',placeholder:'Search bank name',value:query,'aria-label':'Search bank name',autoComplete:'off',spellCheck:false,onChange:e=>setQuery(e.target.value)})),h('p',{className:'bank-result-count',role:'status'},`${results.length} banks`),h('div',{className:'bank-picker-results'},results.length?results.map(bank=>h('button',{key:bank.id,type:'button',className:'bank-picker-option','aria-pressed':String(bank.id)===String(value),onClick:()=>{onChange(bank.id);setOpen(false)}},h(BankLogo,{bank,catalog}),h('span',null,bank.name),String(bank.id)===String(value)&&h('i',{className:'fas fa-circle-check','aria-hidden':true}))):h('p',{className:'bank-no-results'},banks.length?'No matching bank. Try another name.':'Banks are unavailable. Close and refresh the transfer screen.')))));
}
