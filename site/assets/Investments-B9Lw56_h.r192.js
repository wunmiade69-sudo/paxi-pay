import {r as React} from './index-BGTc4pIb.r192.js';
import {s as supabase,b as useToast,B as Header,y as money,L as Link} from './App-gbMQUM7z.r192.js';
const h=React.createElement;
function Skeleton(){return h('div',{className:'investment-skeleton-list','aria-label':'Loading investment products'},[0,1,2].map(item=>h('div',{className:'investment-skeleton card',key:item},h('i'),h('span'),h('span',{className:'short'}),h('b'))))}
export default function Investments(){
 const {toast}=useToast();
 const [products,setProducts]=React.useState([]);
 const [watchlist,setWatchlist]=React.useState([]);
 const [loading,setLoading]=React.useState(true);
 const [error,setError]=React.useState('');
 const [busy,setBusy]=React.useState(null);
 const [filter,setFilter]=React.useState('all');
 const load=async()=>{
  setLoading(true);setError('');
  try{
   const [catalogue,saved]=await Promise.all([
    supabase.rpc('paxi_investment_products_list'),
    supabase.from('paxi_investment_watchlist').select('product_id,created_at')
   ]);
   if(catalogue.error||saved.error)throw catalogue.error||saved.error;
   setProducts(Array.isArray(catalogue.data)?catalogue.data:[]);
   setWatchlist((saved.data||[]).map(row=>row.product_id));
  }catch{
   setError('We could not load your investment products right now. Your watchlist has not been changed.');
  }finally{setLoading(false)}
 };
 React.useEffect(()=>{load()},[]);
 const toggle=async id=>{
  if(busy)return;
  setBusy(id);
  try{
   const {data,error}=await supabase.rpc('paxi_investment_watchlist_toggle',{p_product_id:id});
   if(error||!data)throw error||Error();
   setWatchlist(previous=>data.watchlisted?[...new Set([...previous,id])]:previous.filter(value=>value!==id));
   toast(data.watchlisted?'Added to your watchlist':'Removed from your watchlist','success');
  }catch{toast('Your watchlist could not be updated. Please try again.','error')}
  finally{setBusy(null)}
 };
 const visible=filter==='saved'?products.filter(product=>watchlist.includes(product.id)):products;
 return h('main',{className:'page-wrap investments-page'},
  h(Header,{title:'Investments'}),
  h('section',{className:'card investments-hero'},
   h('span',{className:'eyebrow'},'PLAN FOR TOMORROW'),
   h('h1',null,'Explore investment options.'),
   h('p',null,'Compare published products and save options to your watchlist. Purchases and applications are not available yet.'),
   h('div',{className:'investment-hero-stats'},
    h('div',null,h('strong',null,loading?'—':products.length),h('span',null,'Published products')),
    h('div',null,h('strong',null,loading?'—':watchlist.length),h('span',null,'Saved options'))
   )
  ),
  h('div',{className:'investment-section-heading'},h('div',null,h('h2',null,'Available products'),h('p',null,'Information shown is for browsing only.'))),
  h('div',{className:'investment-filter','role':'group','aria-label':'Filter investment products'},
   h('button',{type:'button',className:filter==='all'?'active':'', 'aria-pressed':filter==='all',onClick:()=>setFilter('all')},'All products'),
   h('button',{type:'button',className:filter==='saved'?'active':'', 'aria-pressed':filter==='saved',onClick:()=>setFilter('saved')},'My watchlist')
  ),
  loading?h(Skeleton):error?h('section',{className:'card investment-state','role':'alert'},h('span',{className:'investment-state-icon','aria-hidden':'true'},'!'),h('h2',null,'Products unavailable'),h('p',null,error),h('button',{className:'main-btn',onClick:load},'Try again')):!products.length?h('section',{className:'card investment-state'},h('span',{className:'investment-state-icon','aria-hidden':'true'},'↗'),h('h2',null,'No products published yet'),h('p',null,'There are no investment products to display at the moment. You can explore your savings options while the catalogue is being prepared.'),h(Link,{className:'main-btn',to:'/savings'},'Explore savings')):!visible.length?h('section',{className:'card investment-state'},h('span',{className:'investment-state-icon','aria-hidden':'true'},'☆'),h('h2',null,'Your watchlist is empty'),h('p',null,'Save an investment option to keep it easy to find here.'),h('button',{className:'ghost-btn',onClick:()=>setFilter('all')},'Browse all products')):h('div',{className:'investment-product-list'},visible.map(product=>h('article',{className:'card investment-product-card',key:product.id},
   h('div',{className:'investment-product-top'},h('span',{className:'investment-product-mark','aria-hidden':'true'},'P'),h('span',{className:'investment-product-label'},'PUBLISHED OPTION')),
   h('h3',null,product.name||'Investment option'),
   h('p',{className:'investment-product-provider'},product.provider||'PAXI investment catalogue'),
   h('div',{className:'investment-minimum'},h('span',null,'Minimum amount'),h('strong',null,money(Number(product.min_minor||0)/100))),
   h('div',{className:'investment-product-actions'},
    h('button',{type:'button',className:watchlist.includes(product.id)?'investment-save is-saved':'investment-save',disabled:busy===product.id,'aria-pressed':watchlist.includes(product.id),onClick:()=>toggle(product.id)},busy===product.id?'Updating…':watchlist.includes(product.id)?'Saved to watchlist':'Add to watchlist'),
    h('span',{className:'investment-unavailable'},'Applications unavailable')
   )
  )))
 );
}
