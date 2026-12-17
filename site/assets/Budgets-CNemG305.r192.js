import React,{useEffect,useState} from './index-BGTc4pIb.r192.js';
import {s as supabase,b as useToast,B as Header,y as money,L as Link} from './App-gbMQUM7z.r192.js';

const categories=['Food','Transport','Bills','Shopping','Family','Subscriptions','Savings','Other'];

async function listBudgets(){
  const {data,error}=await supabase.rpc('paxi_budget_list');
  if(error)throw error;
  return Array.isArray(data)?data:[];
}
async function saveBudget({category,monthlyLimitMinor,alertPercent}){
  const {data,error}=await supabase.rpc('paxi_budget_upsert',{
    p_id:null,p_category:category,p_monthly_limit_minor:monthlyLimitMinor,
    p_alert_percent:alertPercent,p_enabled:true
  });
  if(error)throw error;
  return data;
}
async function deleteBudget(id){
  const {data,error}=await supabase.rpc('paxi_budget_delete',{p_id:id});
  if(error)throw error;
  return data;
}

function CreateBudget(){
  const {toast}=useToast();
  const [category,setCategory]=useState('Food');
  const [limit,setLimit]=useState('');
  const [alert,setAlert]=useState('80');
  const [busy,setBusy]=useState(false);
  const [saved,setSaved]=useState(false);
  async function submit(event){
    event.preventDefault();
    const minor=Math.round(Number(limit)*100),threshold=Number(alert);
    if(!Number.isSafeInteger(minor)||minor<=0){
      toast('Enter a valid monthly limit','error');return;
    }
    if(!Number.isInteger(threshold)||threshold<1||threshold>100){
      toast('Choose an alert between 1% and 100%','error');return;
    }
    if(busy)return;
    setBusy(true);
    try{
      await saveBudget({category,monthlyLimitMinor:minor,alertPercent:threshold});
      setSaved(true);
      toast('Budget saved','success');
    }catch(error){
      toast(error?.message||'Could not save budget','error');
    }finally{setBusy(false);}
  }
  return <main className="page-wrap budgets-page budget-create-page">
    <Header title="Create budget"/>
    <section className="budget-create-intro">
      <span className="eyebrow">SPENDING CONTROL</span>
      <h1>Give your spending a plan.</h1>
      <p>Set a monthly limit for a category. You can review how your completed transactions compare with it at any time.</p>
    </section>
    {saved?<section className="card budget-success-card" role="status">
      <span className="budget-success-mark" aria-hidden="true">✓</span>
      <h2>Your budget is saved</h2>
      <p>Your {category.toLowerCase()} budget is ready to track.</p>
      <Link className="main-btn" to="/budgets">View budgets</Link>
    </section>:<form className="card budget-form" onSubmit={submit}>
      <label className="budget-field">
        <span>Category</span>
        <select value={category} onChange={event=>setCategory(event.target.value)}>
          {categories.map(item=><option key={item} value={item}>{item}</option>)}
        </select>
      </label>
      <label className="budget-field">
        <span>Monthly limit <small>(NGN)</small></span>
        <input type="number" inputMode="decimal" min="1" step="1" value={limit} onChange={event=>setLimit(event.target.value)} placeholder="e.g. 50000" required/>
      </label>
      <label className="budget-field">
        <span>Alert threshold <small>(1–100%)</small></span>
        <input type="number" inputMode="numeric" min="1" max="100" step="1" value={alert} onChange={event=>setAlert(event.target.value)} required/>
        <small>We’ll flag the budget when tracked spending reaches this percentage.</small>
      </label>
      <button className="main-btn" type="submit" disabled={busy}>{busy?'Saving budget…':'Save budget'}</button>
      <Link className="budget-cancel-link" to="/budgets">Cancel</Link>
    </form>}
  </main>;
}

function BudgetsList(){
  const {toast}=useToast();
  const [items,setItems]=useState([]);
  const [loading,setLoading]=useState(true);
  const [error,setError]=useState('');
  const [busy,setBusy]=useState(null);
  async function load(){
    setLoading(true);setError('');
    try{setItems(await listBudgets());}
    catch(error){setError(error?.message||'We could not load your budgets. Please try again.');}
    finally{setLoading(false);}
  }
  useEffect(()=>{load();},[]);
  async function remove(id){
    if(busy)return;
    if(typeof window!=='undefined'&&!window.confirm('Remove this budget?'))return;
    setBusy(id);
    try{await deleteBudget(id);toast('Budget removed','success');await load();}
    catch(error){toast(error?.message||'Could not remove budget','error');}
    finally{setBusy(null);}
  }
  return <main className="page-wrap budgets-page">
    <Header title="Budgets"/>
    <section className="budget-list-hero">
      <div><span className="eyebrow">SPENDING CONTROL</span><h1>Stay on top of your spending.</h1><p>See how your completed transactions compare with each monthly category limit.</p></div>
      <Link to="/budgets/create" className="main-btn budget-create-cta">Create budget <span aria-hidden="true">＋</span></Link>
    </section>
    {loading?<section className="card budget-loading" role="status" aria-live="polite"><span className="budget-loading-dot"/><span>Loading your budgets…</span></section>
    :error?<section className="card budget-error" role="alert"><h2>Budgets are unavailable</h2><p>{error}</p><button type="button" className="ghost-btn" onClick={load}>Try again</button></section>
    :items.length===0?<section className="card budget-empty"><span className="budget-empty-icon" aria-hidden="true">◷</span><h2>No budgets yet</h2><p>Create your first monthly limit to start keeping an eye on category spending.</p><Link to="/budgets/create" className="main-btn">Create your first budget</Link></section>
    :<section className="budget-list" aria-label="Saved budgets">{items.map(item=>{
      const spent=Math.max(0,Number(item.spent_minor||0)/100);
      const limit=Math.max(0,Number(item.monthly_limit_minor||0)/100);
      const remaining=Number(item.remaining_minor??Math.max(0,Number(item.monthly_limit_minor||0)-Number(item.spent_minor||0)))/100;
      const percent=Math.max(0,Number(item.percent_used||0));
      const progress=Math.min(100,percent);
      return <article className="card budget-item" key={item.id}>
        <div className="budget-item-top"><div><span className="eyebrow">MONTHLY CATEGORY</span><h2>{item.category}</h2></div><strong>{money(limit)}</strong></div>
        <div className="budget-progress-track" role="progressbar" aria-label={item.category+' budget used'} aria-valuemin="0" aria-valuemax="100" aria-valuenow={Math.min(100,Math.round(percent))}><span style={{width:progress+'%'}}/></div>
        <div className="budget-item-stats"><span><strong>{money(spent)}</strong> spent</span><span><strong>{money(Math.max(0,remaining))}</strong> remaining</span><span>{percent.toFixed(0)}% used</span></div>
        {percent>=100?<p className="budget-item-note">You’ve reached this monthly limit.</p>:percent>=80?<p className="budget-item-note">You’re getting close to this limit.</p>:null}
        <div className="budget-item-actions"><span>Monthly limit</span><button type="button" className="ghost-btn" disabled={!!busy} onClick={()=>remove(item.id)}>{busy===item.id?'Removing…':'Remove budget'}</button></div>
      </article>;
    })}</section>}
    <p className="budget-footnote">Budget usage is estimated from completed transactions and category matching. It may not include pending transactions.</p>
  </main>;
}

export default function Budgets(){
  const create=typeof window!=='undefined'&&window.location.pathname.replace(/\/$/,'')==='/budgets/create';
  return create?<CreateBudget/>:<BudgetsList/>;
}
