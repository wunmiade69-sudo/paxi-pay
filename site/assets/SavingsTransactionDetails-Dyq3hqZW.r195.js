import {r as React} from './index-BGTc4pIb.r195.js';
import {a9 as useParams,u as useNavigate,aH as getSavingsTransaction,B as Header} from './App-gbMQUM7z.r195.js';
import {ReceiptDetails} from './TransactionDetails-BlKkZ_CX.r195.js';
const h=React.createElement;
export default function SavingsTransactionDetails(){
 const {transactionId}=useParams(),navigate=useNavigate(),[record,setRecord]=React.useState(null),[error,setError]=React.useState(''),[loading,setLoading]=React.useState(true),[retry,setRetry]=React.useState(0);
 React.useEffect(()=>{let active=true;setRecord(null);setError('');setLoading(true);getSavingsTransaction(transactionId).then(value=>{if(active){if(!value?.reference)throw new Error('Savings transaction not found');setRecord(value)}}).catch(e=>{if(active)setError(e.message||'Could not load this transaction')}).finally(()=>{if(active)setLoading(false)});return()=>{active=false}},[transactionId,retry]);
 if(record&&!loading)return h(ReceiptDetails,{key:record.reference,reference:record.reference,backTo:'/savings/'+record.goal_id});
 return h('main',{className:'page-wrap savings-page'},h(Header,{title:'Savings transaction'}),h('section',{className:'card',role:loading?'status':'alert'},loading?'Loading receipt…':h(React.Fragment,null,h('p',null,error),h('button',{className:'main-btn',onClick:()=>setRetry(n=>n+1)},'Retry'),h('button',{className:'ghost-btn',onClick:()=>navigate('/savings')},'Savings'))));
}
