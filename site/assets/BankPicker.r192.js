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
 React.useEffect(()=>{let alive=true;loadCatalog().then(v=>{if(alive)setCatalog(Array.isArray(v)?v:[])});return()=>{alive=false}},[]);
 React.useEffect(()=>{
  if(!open)return;
  const pageScrollY=window.scrollY;
  const releaseScroll=lockPageScroll();
  const focusFrame=window.requestAnimationFrame(()=>input.current?.focus({preventScroll:true}));
  function key(e){
   if(e.key==='Escape'){e.preventDefault();setOpen(false);return}
   if(e.key!=='Tab')return;
   const panel=dialog.current;
   if(!panel)return;
   const all=[...panel.querySelectorAll('button:not(:disabled),input:not(:disabled)')].filter(node=>node.getClientRects().length);
   const first=all[0],last=all[all.length-1];
   if(!first)return;
   if(e.shiftKey&&document.activeElement===first){e.preventDefault();last?.focus({preventScroll:true})}
   else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first?.focus({preventScroll:true})}
  }
  document.addEventListener('keydown',key);
  return()=>{
   window.cancelAnimationFrame(focusFrame);
   document.removeEventListener('keydown',key);
   releaseScroll();
   window.scrollTo(0,pageScrollY);
   window.requestAnimationFrame(()=>{
    if(trigger.current?.isConnected)trigger.current.focus({preventScroll:true});
    window.scrollTo(0,pageScrollY);
   });
  };
 },[open]);
 function closePicker(){setOpen(false);setQuery('')}
 function chooseBank(bank){onChange(bank.id);closePicker()}
 return h(React.Fragment,null,
  h('button',{ref:trigger,type:'button',className:'bank-picker-trigger',disabled,'aria-haspopup':'dialog','aria-expanded':open,onClick:()=>{setQuery('');setOpen(true)}},
   h(BankLogo,{bank:selected||{},catalog}),
   h('span',null,selected?.name||'Choose bank'),
   h('i',{className:'fas fa-chevron-down','aria-hidden':true})
  ),
  open&&h('div',{className:'bank-picker-backdrop',onClick:e=>{if(e.target===e.currentTarget)closePicker()}},
   h('section',{ref:dialog,className:'bank-picker-panel',role:'dialog','aria-modal':true,'aria-labelledby':id,'aria-describedby':id+'-hint'},
    h('header',null,
     h('h2',{id},'Choose bank'),
     h('button',{type:'button','aria-label':'Close bank search',onClick:closePicker},'×')
    ),
    h('div',{className:'bank-search-field'},
     h('i',{className:'fas fa-magnifying-glass','aria-hidden':true}),
     h('input',{ref:input,type:'search',inputMode:'search',enterKeyHint:'search',placeholder:'Search bank name',value:query,'aria-label':'Search bank name',autoComplete:'off',spellCheck:false,onChange:e=>setQuery(e.target.value)})
    ),
    h('p',{id:id+'-hint',className:'bank-result-count',role:'status'},query? `${results.length} matching banks` : `${results.length} banks available`),
    h('div',{className:'bank-picker-results'},results.length
      ?results.map(bank=>h('button',{key:bank.id,type:'button',className:'bank-picker-option','aria-pressed':String(bank.id)===String(value),onClick:()=>chooseBank(bank)},h(BankLogo,{bank,catalog}),h('span',null,bank.name),String(bank.id)===String(value)&&h('i',{className:'fas fa-circle-check','aria-hidden':true})))
      :h('p',{className:'bank-no-results'},banks.length?'No matching bank. Try another name.':'Banks are unavailable. Close and refresh the transfer screen.')
    )
   )
  )
 );
}
