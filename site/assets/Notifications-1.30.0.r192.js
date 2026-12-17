import {r as React} from './index-BGTc4pIb.r192.js';
import {b as useToast,B as Header,as as listNotifications,ay as markNotificationRead} from './App-gbMQUM7z.r192.js';

const h=React.createElement;
const PAGE_SIZE=30;

function dateLabel(value){
  if(!value)return 'Date unavailable';
  const date=new Date(value);
  if(Number.isNaN(date.getTime()))return 'Date unavailable';
  return new Intl.DateTimeFormat('en-NG',{day:'numeric',month:'short',year:'numeric',hour:'numeric',minute:'2-digit'}).format(date);
}
function iconFor(item){
  const value=String(item.category||item.type||'').toLowerCase();
  if(value.includes('saving'))return 'fa-piggy-bank';
  if(value.includes('reward'))return 'fa-gift';
  if(value.includes('security'))return 'fa-shield-halved';
  if(value.includes('transaction')||value.includes('payment'))return 'fa-arrow-right-arrow-left';
  return 'fa-circle-info';
}

export default function Notifications(){
  const {toast}=useToast();
  const [items,setItems]=React.useState([]);
  const [loading,setLoading]=React.useState(true);
  const [refreshing,setRefreshing]=React.useState(false);
  const [error,setError]=React.useState('');
  const [filter,setFilter]=React.useState('all');
  const [busy,setBusy]=React.useState('');
  const [page,setPage]=React.useState(0);
  const [hasMore,setHasMore]=React.useState(false);
  const alive=React.useRef(true);

  async function load(nextPage=0,append=false){
    if(append)setRefreshing(true);else setLoading(true);
    setError('');
    try{
      const rows=await listNotifications({limit:PAGE_SIZE,offset:nextPage*PAGE_SIZE});
      if(!alive.current)return;
      setItems(current=>{
        if(!append)return rows;
        const merged=new Map(current.map(item=>[item.id,item]));
        rows.forEach(item=>merged.set(item.id,item));
        return Array.from(merged.values());
      });
      setPage(nextPage);
      setHasMore(rows.length===PAGE_SIZE);
    }catch(reason){
      if(alive.current){
        if(append)toast(reason?.message||'More notifications could not be loaded. Try again.','error');
        else setError(reason?.message||'Notifications could not be loaded. Please try again.');
      }
    }finally{
      if(alive.current){setLoading(false);setRefreshing(false);}
    }
  }

  React.useEffect(()=>{
    alive.current=true;
    load(0,false);
    const refresh=()=>{if(document.visibilityState==='visible')load(0,false)};
    window.addEventListener('online',refresh);
    document.addEventListener('visibilitychange',refresh);
    return()=>{
      alive.current=false;
      window.removeEventListener('online',refresh);
      document.removeEventListener('visibilitychange',refresh);
    };
  },[]);

  async function markRead(item){
    if(item.read_at||busy)return;
    setBusy(String(item.id));
    try{
      await markNotificationRead(item.id);
      if(!alive.current)return;
      setItems(current=>current.map(row=>row.id===item.id?{...row,read_at:new Date().toISOString()}:row));
    }catch(reason){
      toast(reason?.message||'This notification could not be updated.','error');
    }finally{if(alive.current)setBusy('');}
  }

  async function markAllRead(){
    const unread=items.filter(item=>!item.read_at);
    if(!unread.length||busy)return;
    setBusy('all');
    const results=await Promise.allSettled(unread.map(item=>markNotificationRead(item.id)));
    if(!alive.current)return;
    const successful=new Set(unread.filter((item,index)=>results[index].status==='fulfilled').map(item=>item.id));
    setItems(current=>current.map(item=>successful.has(item.id)?{...item,read_at:new Date().toISOString()}:item));
    const failed=results.length-successful.size;
    if(failed)toast(failed+' notification'+(failed===1?'':'s')+' could not be marked as read.','error');
    else toast('Loaded notifications marked as read.','success');
    setBusy('');
  }

  const unreadCount=items.filter(item=>!item.read_at).length;
  const visible=items.filter(item=>filter==='unread'?!item.read_at:filter==='read'?!!item.read_at:true);

  return h('main',{className:'page-wrap notifications-page'},
    h(Header,{title:'Notifications',right:h('button',{type:'button',className:'text-link notifications-refresh',onClick:()=>load(0,false),disabled:loading||refreshing},h('i',{className:'fas fa-rotate','aria-hidden':'true'}),' ',refreshing?'Refreshing…':'Refresh')}),
    h('section',{className:'notifications-intro'},
      h('span',{className:'eyebrow'},'YOUR UPDATES'),
      h('h1',null,'Notifications'),
      h('p',null,'Important updates about your savings, account and PAXI activity.'),
      h('div',{className:'notifications-summary'},
        h('div',null,h('strong',null,String(items.length)),h('span',null,'Loaded')),
        h('div',null,h('strong',null,String(unreadCount)),h('span',null,'Unread'))
      )
    ),
    h('section',{className:'notifications-toolbar','aria-label':'Notification filters'},
      h('div',{className:'notifications-filter',role:'group','aria-label':'Filter notifications'},
        ...[['all','All'],['unread','Unread'],['read','Read']].map(([value,label])=>h('button',{type:'button',key:value,className:filter===value?'active':'','aria-pressed':filter===value,onClick:()=>setFilter(value)},label))
      ),
      unreadCount>0&&h('button',{type:'button',className:'notifications-mark-all',disabled:!!busy,onClick:markAllRead},busy==='all'?'Updating…':'Mark loaded read')
    ),
    loading?h('section',{className:'notifications-loading','aria-live':'polite','aria-busy':'true'},
      ...Array.from({length:4},(_,index)=>h('div',{className:'notifications-skeleton',key:index},
        h('span',null),h('div',null,h('i',null),h('i',null),h('i',null))
      ))
    ):error?h('section',{className:'notifications-state notifications-error',role:'alert'},
      h('span',{className:'notifications-state-icon'},h('i',{className:'fas fa-circle-exclamation','aria-hidden':'true'})),
      h('h2',null,'We couldn’t load your updates'),
      h('p',null,error),
      h('button',{type:'button',className:'main-btn',onClick:()=>load(0,false)},'Try again')
    ):visible.length===0?h('section',{className:'notifications-state notifications-empty'},
      h('span',{className:'notifications-state-icon'},h('i',{className:filter==='unread'?'fas fa-check-double':'fas fa-bell-slash','aria-hidden':'true'})),
      h('h2',null,filter==='unread'?'You’re all caught up':'No notifications yet'),
      h('p',null,filter==='unread'?'There are no unread updates. New important updates will appear here.':'When PAXI has an important update about your account or savings, it will appear here.'),
      filter!=='all'&&h('button',{type:'button',className:'ghost-btn',onClick:()=>setFilter('all')},'View all notifications')
    ):h('section',{className:'notifications-list','aria-label':'Your notifications'},
      ...visible.map(item=>h('article',{className:'notification-row '+(item.read_at?'is-read':'is-unread'),key:item.id},
        h('span',{className:'notification-row-icon','aria-hidden':'true'},h('i',{className:'fas '+iconFor(item)})),
        h('div',{className:'notification-row-copy'},
          h('div',{className:'notification-row-heading'},
            h('h2',null,item.title||'PAXI update'),
            !item.read_at&&h('span',{className:'notification-unread-label'},'New')
          ),
          h('p',null,item.body||'There is a new update on your PAXI account.'),
          h('div',{className:'notification-row-meta'},
            h('span',null,item.category||'Account update'),
            h('time',{dateTime:item.created_at||undefined},dateLabel(item.created_at))
          )
        ),
        h('button',{type:'button',className:'notification-read-action',disabled:!!item.read_at||!!busy,'aria-label':item.read_at?'Already read':'Mark '+(item.title||'notification')+' as read',onClick:()=>markRead(item)},
          h('i',{className:'fas '+(item.read_at?'fa-check-circle':'fa-circle'),'aria-hidden':'true'}),
          h('span',null,item.read_at?'Read':busy===String(item.id)?'Saving…':'Mark read')
        )
      ))
    ),
    !loading&&!error&&hasMore&&h('div',{className:'notifications-load-more'},
      h('button',{type:'button',className:'ghost-btn',disabled:refreshing,onClick:()=>load(page+1,true)},refreshing?'Loading…':'Load more')
    )
  );
}
