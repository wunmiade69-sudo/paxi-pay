import {s as client} from './App-gbMQUM7z.r195.js';
import {s as statusInfo,u as serviceDetails} from './TransactionUI-Cdfg6nrx.r195.js';
export const moneyMinor=n=>'₦'+(Number(n)/100).toLocaleString('en-NG',{minimumFractionDigits:2,maximumFractionDigits:2});
function minor(value,fallback){const number=Number(value??fallback);if(!Number.isSafeInteger(number)||number<0)throw new Error('Receipt amounts are unavailable. Refresh the transaction.');return number;}
export function receiptModel(raw){
 if(!raw?.reference)throw new Error('Receipt not found');
 const metadata=raw.metadata||{},amount=minor(raw.amount_minor,0),fee=minor(raw.fee_minor,0),discount=minor(metadata.discount_minor,0),reward=minor(metadata.reward_amount_minor,0),waiver=minor(metadata.fee_waived_minor,0),total=minor(raw.total_minor,amount+fee-discount-reward),status=statusInfo(raw.status),incoming=raw.direction==='incoming',complete=status.label==='Confirmed',unsettled=['Initiated','Pending','Processing','Reconciling','Unknown'].includes(status.label);
 const service=serviceDetails(raw),type=metadata.operation_type?'Savings '+metadata.operation_type.replaceAll('_',' '):({p2p_transfer:'PAXI transfer',internal_transfer:'PAXI transfer',bank_transfer:'Bank transfer',deposit:'Wallet funding',reversal:'Reversal',airtime:'Airtime',data:'Data',electricity:'Electricity',cable:'Cable TV',savings:'Savings'})[raw.type]||String(raw.type||'Transaction').replaceAll('_',' ');
 const totalLabel=complete?(incoming?'Wallet credit':'Wallet debit'):unsettled?(incoming?'Expected wallet credit':'Expected wallet debit'):'Transaction total';
 const date=new Date(raw.created_at);const timestamp=Number.isNaN(date.getTime())?'Date unavailable':new Intl.DateTimeFormat('en-NG',{timeZone:'Africa/Lagos',dateStyle:'medium',timeStyle:'long'}).format(date);
 const rows=[['Amount',moneyMinor(amount)],['Service fee',moneyMinor(fee+waiver)],...(waiver?[['Fee waiver','−'+moneyMinor(waiver)]]:[]),...(discount?[['Discount','−'+moneyMinor(discount)]]:[]),...(reward?[['Reward applied','−'+moneyMinor(reward)]]:[]),[totalLabel,moneyMinor(total)],['Status',status.label],['Reference',raw.reference],['Date & time',timestamp]];
 if(metadata.goal_name)rows.push(['Savings goal',metadata.goal_name]);
 if(raw.counterparty_name&&!metadata.goal_name)rows.push([incoming?'From':'To',raw.counterparty_name]);
 if(metadata.bank_name)rows.push(['Bank',metadata.bank_name]);if(metadata.account_last4)rows.push(['Account','•••• '+metadata.account_last4]);
 rows.push(...service.rows);
 const postpaid=String(service.meterType||service.accountType||'').toLowerCase()==='postpaid';
 const token=complete&&service.category==='electricity'&&!postpaid?service.token:null;
 return {raw,reference:raw.reference,type,status,incoming,complete,total,totalLabel,amount,rows,token,timestamp,notice:complete?'':status.label==='Reversed'?'Payment reversed. Refer to the refund record.':unsettled?'Payment is not confirmed. Do not pay again while its status is being checked.':'This record does not confirm a completed payment.'};
}
export async function getReceipt(reference){const {data,error}=await client.rpc('paxi_get_server_receipt',{p_transaction_reference:reference});if(error)throw new Error('Receipt is unavailable. Check your connection and retry.');return receiptModel(Array.isArray(data)?data[0]:data);}
export function receiptText(model){return ['PAXI Pay',model.complete?'Transaction receipt':'Transaction record',model.type,...model.rows.map(([k,v])=>k+': '+v),...(model.token?['Prepaid token: '+model.token]:[]),...(model.notice?[model.notice]:[]),'Customer support: paxisupport@gmail.com'].join('\n');}
export async function shareReceipt(model){const text=receiptText(model);if(window.PaxiReceipt&&window.location.origin==='https://localhost'){window.PaxiReceipt.postMessage(JSON.stringify({action:'share',title:'PAXI transaction record',text}));return 'shared';}if(navigator.share){try{await navigator.share({title:'PAXI transaction record',text});return 'shared';}catch(e){if(e.name==='AbortError')return 'cancelled';throw e;}}if(navigator.clipboard?.writeText){await navigator.clipboard.writeText(text);return 'copied';}throw new Error('Sharing is unavailable on this device. Save the PDF instead.');}
export async function saveReceipt(reference){
 const {data,error}=await client.functions.invoke('paxi-receipt-pdf',{body:{reference}});if(error||!(data instanceof Blob))throw new Error('Could not download the receipt. Check your connection and retry.');
 if(data.size<5||data.size>5*1024*1024||await data.slice(0,5).text()!=='%PDF-')throw new Error('The receipt file is invalid. Try again.');
 const filename='PAXI-Receipt-'+reference.replace(/[^A-Za-z0-9_-]/g,'').slice(0,100)+'.pdf';
 if(window.PaxiReceipt&&window.location.origin==='https://localhost'){const value=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=()=>reject(new Error('Could not prepare the PDF'));reader.readAsDataURL(new Blob([data],{type:'application/pdf'}))});window.PaxiReceipt.postMessage(JSON.stringify({name:filename,data:value}));return 'picker';}
 const url=URL.createObjectURL(data);const a=document.createElement('a');a.href=url;a.download=filename;document.body.appendChild(a);a.click();a.remove();window.setTimeout(()=>URL.revokeObjectURL(url),1500);return 'downloaded';
}
