import {r as React} from './index-BGTc4pIb.r192.js';
import {s as supabase,b as useToast,B as Header,y as money,L as Link} from './App-gbMQUM7z.r192.js';
const h=React.createElement;
const categories=['Food','Transport','Bills','Shopping','Family','Subscriptions','Savings','Other'];
async function listBudgets(){const {data,error}=await supabase.rpc('paxi_budget_list');if(error)throw error;return Array.isArray(data)?data:[]}
async function saveBudget({category,monthlyLimitMinor,alertPercent}){const {data,error}=await supabase.rpc('paxi_budget_upsert',{p_id:null,p_category:category,p_monthly_limit_minor:monthlyLimitMinor,p_alert_percent:alertPercent,p_enabled:true});if(error)throw error;return data}
async function deleteBudget(id){const {data,error}=await supabase.rpc('paxi_budget_delete',{p_id:id});if(error)throw error;return data}
function CreateBudget(){
 const {toast}=useToast(),[category,setCategory]=React.useState('Food'),[limit,setLimit]=React.useState(''),[alert,setAlert]=React.useState('80'),[busy,setBusy]=React.useState(false),[saved,setSaved]=React.useState(false);
 async function submit(event){event.preventDefault();const minor=Math.round(Number(limit)*100),threshold=Number(alert);if(!Number.isSafeInteger(minor)||minor<=0){toast('Enter a valid monthly limit','error');return}if(!Number.isInteger(threshold)||threshold<1||threshold>100){toast('Choose an alert between 1% and 100%','error');return}if(busy)return;setBusy(true);try{await saveBudget({category,monthlyLimitMinor:minor,alertPercent:threshold});setSaved(true);toast('Budget saved','success')}catch(error){toast((error&&error.message)||'Could not save budget','error')}finally{setBusy(false)}}
 const intro=h('section',{className:'budget-create-intro'},h('span',{className:'eyebrow'},'SPENDING CONTROL'),h('h1',null,'Give your spending a plan.'),h('p',null,'Set a monthly limit for a category. Review how completed transactions compare with it at any time.'));
 const success=h('section',{className:'card budget-success-card',role:'status'},h('span',{className:'budget-success-mark','aria-hidden':'true'},'✓'),h('h2',null,'Your budget is saved'),h('p',null,'Your '+category.toLowerCase()+' budget is ready to track.'),h(Link,{className:'main-btn',to:'/budgets'},'View budgets'));
 const form=h('form',{className:'card budget-form',onSubmit:submit},
  h('label',{className:'budget-field'},h('span',null,'Category'),h('select',{value:category,onChange:e=>setCategory(e.target.value)},categories.map(item=>h('option',{key:item,value:item},item)))),
  h('label',{className:'budget-field'},h('span',null,'Monthly limit ',h('small',null,'(NGN)')),h('input',{type:'number',inputMode:'decimal',min:'1',step:'1',value:limit,onChange:e=>setLimit(e.target.value),placeholder:'e.g. 50000',required:true})),
  h('label',{className:'budget-field'},h('span',null,'Alert threshold ',h('small',null,'(1–100%)')),h('input',{type:'number',inputMode:'numeric',min:'1',max:'100',step:'1',value:alert,onChange:e=>setAlert(e.target.value),required:true}),h('small',null,'We’ll flag the budget when tracked spending reaches this percentage.')),
  h('button',{className:'main-btn',type:'submit',disabled:busy},busy?'Saving budget…':'Save budget'),
  h(Link,{className:'budget-cancel-link',to:'/budgets'},'Cancel'));
 return h('main',{className:'page-wrap budgets-page budget-create-page'},h(Header,{title:'Create budget'}),intro,saved?success:form);
}
function BudgetsList(){
 const {toast}=useToast(),[items,setItems]=React.useState([]),[loading,setLoading]=React.useState(true),[error,setError]=React.useState(''),[busy,setBusy]=React.useState(null);
 async function load(){setLoading(true);setError('');try{setItems(await listBudgets())}catch(err){setError((err&&err.message)||'We could not load your budgets. Please try again.')}finally{setLoading(false)}}
 React.useEffect(()=>{load()},[]);
 async function remove(id){if(busy)return;if(typeof window!=='undefined'&&!window.confirm('Remove this budget?'))return;setBusy(id);try{await deleteBudget(id);toast('Budget removed','success');await load()}catch(err){toast((err&&err.message)||'Could not remove budget','error')}finally{setBusy(null)}}
 const hero=h('section',{className:'budget-list-hero'},h('div',null,h('span',{className:'eyebrow'},'SPENDING CONTROL'),h('h1',null,'Stay on top of your spending.'),h('p',null,'See how completed transactions compare with each monthly category limit.')),h(Link,{to:'/budgets/create',className:'main-btn budget-create-cta'},'Create budget ',h('span',{'aria-hidden':'true'},'＋')));
 let body;
 if(loading)body=h('section',{className:'card budget-loading',role:'status','aria-live':'polite'},h('span',{className:'budget-loading-dot'}),h('span',null,'Loading your budgets…'));
 else if(error)body=h('section',{className:'card budget-error',role:'alert'},h('h2',null,'Budgets are unavailable'),h('p',null,error),h('button',{type:'button',className:'ghost-btn',onClick:load},'Try again'));
 else if(!items.length)body=h('section',{className:'card budget-empty'},h('span',{className:'budget-empty-icon','aria-hidden':'true'},'◷'),h('h2',null,'No budgets yet'),h('p',null,'Create your first monthly limit to start keeping an eye on category spending.'),h(Link,{to:'/budgets/create',className:'main-btn'},'Create your first budget'));
 else body=h('section',{className:'budget-list','aria-label':'Saved budgets'},items.map(item=>{
  const spent=Math.max(0,Number(item.spent_minor||0)/100),limit=Math.max(0,Number(item.monthly_limit_minor||0)/100),remaining=Number(item.remaining_minor??Math.max(0,Number(item.monthly_limit_minor||0)-Number(item.spent_minor||0)))/100,percent=Math.max(0,Number(item.percent_used||0)),progress=Math.min(100,percent);
  return h('article',{className:'card budget-item',key:item.id},
   h('div',{className:'budget-item-top'},h('div',null,h('span',{className:'eyebrow'},'MONTHLY CATEGORY'),h('h2',null,item.category)),h('strong',null,money(limit))),
   h('div',{className:'budget-progress-track',role:'progressbar','aria-label':item.category+' budget used','aria-valuemin':'0','aria-valuemax':'100','aria-valuenow':Math.min(100,Math.round(percent))},h('span',{style:{width:progress+'%'}})),
   h('div',{className:'budget-item-stats'},h('span',null,h('strong',null,money(spent)),' spent'),h('span',null,h('strong',null,money(Math.max(0,remaining))),' remaining'),h('span',null,percent.toFixed(0)+'% used')),
   percent>=100?h('p',{className:'budget-item-note'},'You’ve reached this monthly limit.'):percent>=80?h('p',{className:'budget-item-note'},'You’re getting close to this limit.'):null,
   h('div',{className:'budget-item-actions'},h('span',null,'Monthly limit'),h('button',{type:'button',className:'ghost-btn',disabled:!!busy,onClick:()=>remove(item.id)},busy===item.id?'Removing…':'Remove budget')));
 }));
 return h('main',{className:'page-wrap budgets-page'},h(Header,{title:'Budgets'}),hero,body,h('p',{className:'budget-footnote'},'Budget usage is estimated from completed transactions and category matching. It may not include pending transactions.'));
}
export default function Budgets(){const create=typeof window!=='undefined'&&window.location.pathname.replace(/\\/$/,'')==='/budgets/create';return create?h(CreateBudget):h(BudgetsList)}
