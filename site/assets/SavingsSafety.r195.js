// Dialog locks are shared and released even when navigation unmounts a dialog.
let pageScrollLocks=0,previousDialogClass=false;
export function lockPageScroll(){
 const root=document.documentElement;
 if(pageScrollLocks===0)previousDialogClass=root.classList.contains('paxi-modal-scroll-lock');
 pageScrollLocks++;root.classList.add('paxi-modal-scroll-lock');let released=false;
 return()=>{if(released)return;released=true;pageScrollLocks=Math.max(0,pageScrollLocks-1);if(!pageScrollLocks&&!previousDialogClass)root.classList.remove('paxi-modal-scroll-lock');};
}
// Monetary inputs are parsed as decimal strings to avoid rounding sub-kobo values.
export function savingsMinor(value) {
 const text=String(value??'').trim();
 if(!/^(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d{1,2})?$/.test(text))return 0;
 const [whole,fraction='']=text.replace(/,/g,'').split('.');
 const amount=Number(whole)*100+Number(fraction.padEnd(2,'0'));
 return Number.isSafeInteger(amount)&&amount>=0?amount:0;
}
export function savingsDateOffset(days=0) {
 const date=new Date(Date.now()+days*86400000);
 const parts=new Intl.DateTimeFormat('en-GB',{timeZone:'Africa/Lagos',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(date);
 const get=type=>parts.find(p=>p.type===type).value;
 return `${get('year')}-${get('month')}-${get('day')}`;
}
export function savingsAttempt(storage,identity,randomUUID) {
 const key='paxi.savings.attempt:'+JSON.stringify(identity);
 let id;
 try{id=storage.getItem(key)}catch{throw Error('Enable app storage before making a savings transfer.');}
 if(!/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id||'')){
  id=randomUUID();
  try{storage.setItem(key,id)}catch{throw Error('App storage is unavailable. Your savings transfer was not submitted.');}
 }
 return {id,complete(){try{storage.removeItem(key)}catch{}}};
}
// Modal keyboard and focus behavior shared by savings settings and transfers.
export function useSavingsDialog(React,onClose,blocked=false) {
 const current=React.useRef({onClose,blocked});current.current={onClose,blocked};
 React.useEffect(()=>{
  const previous=document.activeElement,releaseScroll=lockPageScroll();
  const panel=document.querySelector('.savings-modal-panel');
  if(!panel)return releaseScroll;
  const focusable=()=>[...panel.querySelectorAll('button:not(:disabled),input:not(:disabled),select:not(:disabled),a[href],[tabindex="0"]')].filter(e=>e.getClientRects().length);
  (focusable()[0]||panel).focus();
  const keydown=e=>{
   if(e.key==='Escape'){e.preventDefault();if(!current.current.blocked)current.current.onClose();return;}
   if(e.key!=='Tab')return;
   const elements=focusable(),first=elements[0],last=elements.at(-1);
   if(!first){e.preventDefault();return;}
   if(e.shiftKey&&(document.activeElement===first||!panel.contains(document.activeElement))){e.preventDefault();last.focus();}
   else if(!e.shiftKey&&(document.activeElement===last||!panel.contains(document.activeElement))){e.preventDefault();first.focus();}
  };
  document.addEventListener('keydown',keydown);
  return ()=>{document.removeEventListener('keydown',keydown);releaseScroll();if(previous?.isConnected)previous.focus();};
 },[]);
}
