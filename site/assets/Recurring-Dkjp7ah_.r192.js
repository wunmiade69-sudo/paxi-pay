import {r as React} from './index-BGTc4pIb.r192.js';
import {s as supabase,b as useToast,B as Header,L as Link,y as money} from './App-gbMQUM7z.r192.js';
const h=React.createElement;
const dateLabel=value=>{if(!value)return 'Not scheduled';const date=new Date(value);return Number.isNaN(date.getTime())?'Not scheduled':new Intl.DateTimeFormat('en-NG',{day:'numeric',month:'short',year:'numeric'}).format(date)};
const statusLabel=status=>({active:'Saved · not running',paused:'Paused',cancelled:'Cancelled',completed:'Completed',failed:'Needs attention'})[String(status||'').toLowerCase()]||'Saved';
const destinationLabel=destination=>{if(!destination)return 'Payment destination';if(typeof destination==='string')return destination;return destination.name||destination.bank_name||destination.account_name||destination.phone_number||destination.account_number||destination.provider||'Payment destination'};
export default function Recurring(){
 const {toast}=useToast();
 const [items,setItems]=React.useState([]);
 const [loading,setLoading]=React.useState(true);
 const [error,setError]=React.useState('');
 const [busy,setBusy]=React.useState(null);
 const [confirm,setConfirm]=React.useState(null);
 const [filter,setFilter]=React.useState('all');
 const load=async()=>{
  setError('');setLoading(true);
  try{const {data,error}=await supabase.rpc('paxi_recurring_list');if(error)throw error;setItems(Array.isArray(data)?data:[])}
  catch{setError('We could not load your saved schedules. Your saved records have not been changed.');}
  finally{setLoading(false)}
 };
 React.useEffect(()=>{load()},[]);
 const cancel=async()=>{
  if(!confirm||busy)return;
  const id=confirm.id;setBusy(id);
  try{const {error}=await supabase.rpc('paxi_recurring_cancel',{p_id:id});if(error)throw error;toast('Schedule cancelled','success');setConfirm(null);await load()}
  catch{toast('Could not cancel this schedule. Please try again.','error')}
  finally{setBusy(null)}
 };
 const visible=filter==='all'?items:items.filter(item=>String(item.status||'').toLowerCase()===filter);
 const activeCount=items.filter(item=>String(item.status||'').toLowerCase()==='active').length;
 return h('main',{className:'page-wrap recurring-page'},
  h(Header,{title:'Recurring payments'}),
  h('section',{className:'card recurring-intro-card'},
   h('div',{className:'recurring-hero-icon','aria-hidden':'true'},'↻'),
   h('span',{className:'recurring-eyebrow'},'PAYMENT SCHEDULES'),
   h('h1',null,'Your payment plans, in one place.'),
   h('p',null,'Review and manage schedules you have already saved. Automatic recurring transfers are currently unavailable, so no future payment will be sent automatically.'),
   h('div',{className:'recurring-safety-note'},h('span',{className:'recurring-safety-dot'}),h('span',null,'No automatic deductions are running')),
   h(Link,{className:'recurring-transfer-link',to:'/transfer-paxi'},'Make a one-time PAXI transfer',h('span',{'aria-hidden':'true'},' →'))
  ),
  h('section',{className:'recurring-overview'},
   h('div',{className:'recurring-overview-card'},h('span',null,'Saved schedules'),h('strong',null,loading?'—':String(items.length))),
   h('div',{className:'recurring-overview-card'},h('span',null,'Marked active'),h('strong',null,loading?'—':String(activeCount)))
  ),
  h('section',{className:'recurring-list-section'},
   h('div',{className:'recurring-list-heading'},h('div',null,h('h2',null,'Saved schedules'),h('p',null,'View details or cancel a saved schedule.')),h('button',{type:'button',className:'recurring-refresh',onClick:load,disabled:loading,'aria-label':'Refresh schedules'},loading?'…':'↻')),
   h('div',{className:'recurring-filters','role':'group','aria-label':'Filter saved schedules'},
    h('button',{type:'button',className:filter==='all'?'active':'','aria-pressed':filter==='all',onClick:()=>setFilter('all')},'All'),
    h('button',{type:'button',className:filter==='active'?'active':'','aria-pressed':filter==='active',onClick:()=>setFilter('active')},'Active'),
    h('button',{type:'button',className:filter==='paused'?'active':'','aria-pressed':filter==='paused',onClick:()=>setFilter('paused')},'Paused'),
    h('button',{type:'button',className:filter==='cancelled'?'active':'','aria-pressed':filter==='cancelled',onClick:()=>setFilter('cancelled')},'Cancelled')
   ),
   loading?h('div',{className:'recurring-loading','role':'status'},[0,1,2].map(n=>h('div',{className:'recurring-skeleton',key:n},h('i'),h('span'),h('b')))):
   error?h('div',{className:'card recurring-empty','role':'alert'},h('span',{className:'recurring-empty-icon'},'!'),h('h3',null,'Schedules unavailable'),h('p',null,error),h('button',{type:'button',className:'recurring-primary-button',onClick:load},'Try again')):
   !items.length?h('div',{className:'card recurring-empty'},h('span',{className:'recurring-empty-icon'},'↻'),h('h3',null,'No saved schedules yet'),h('p',null,'When recurring payment scheduling becomes available, your saved plans will appear here. For now, you can make a one-time transfer.'),h(Link,{className:'recurring-primary-button',to:'/transfer-paxi'},'Go to transfer')):
   !visible.length?h('div',{className:'card recurring-empty'},h('span',{className:'recurring-empty-icon'},'⌕'),h('h3',null,'Nothing in this filter'),h('p',null,'There are no schedules with this status.'),h('button',{type:'button',className:'recurring-secondary-button',onClick:()=>setFilter('all')},'Show all schedules')):
   h('div',{className:'recurring-schedule-list'},visible.map(item=>h('article',{className:'card recurring-schedule-card',key:item.id},
    h('div',{className:'recurring-schedule-top'},h('span',{className:'recurring-schedule-icon','aria-hidden':'true'},'↻'),h('span',{className:'recurring-status recurring-status-'+String(item.status||'saved').toLowerCase()},statusLabel(item.status))),
    h('strong',{className:'recurring-schedule-amount'},money(Number(item.amount_minor||0)/100)),
    h('span',{className:'recurring-schedule-destination'},destinationLabel(item.destination||item.destination_details)),
    h('div',{className:'recurring-schedule-meta'},
     h('div',null,h('span',null,'Frequency'),h('strong',null,String(item.frequency||item.schedule_type||'Not specified').replaceAll('_',' '))),
     h('div',null,h('span',null,'Next date'),h('strong',null,dateLabel(item.next_run_at||item.first_run_at||item.first_run)))
    ),
    h('div',{className:'recurring-schedule-actions'},
     item.status==='active'?h('button',{type:'button',className:'recurring-cancel-button',disabled:!!busy,onClick:()=>setConfirm(item)},'Cancel schedule'):h('span',{className:'recurring-no-action'},String(item.status||'saved').toLowerCase()==='cancelled'?'This schedule is cancelled':'No action available')
    )
   )))
  ),
  confirm&&h('div',{className:'recurring-confirm-backdrop',role:'presentation'},h('section',{className:'recurring-confirm-dialog card',role:'dialog','aria-modal':'true','aria-labelledby':'recurring-confirm-title'},
   h('span',{className:'recurring-confirm-icon','aria-hidden':'true'},'!'),
   h('h2',{id:'recurring-confirm-title'},'Cancel this schedule?'),
   h('p',null,'This will cancel the saved schedule. It will not send or reverse a payment.'),
   h('div',{className:'recurring-confirm-actions'},
    h('button',{type:'button',className:'recurring-secondary-button',disabled:!!busy,onClick:()=>setConfirm(null)},'Keep schedule'),
    h('button',{type:'button',className:'recurring-danger-button',disabled:!!busy,onClick:cancel},busy?'Cancelling…':'Yes, cancel')
   )
  ))
 );
}
