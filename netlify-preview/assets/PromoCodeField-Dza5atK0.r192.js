import {r as React,j as jsx} from './index-BGTc4pIb.r192.js';
import {s as client,b as useToast,y as money} from './App-gbMQUM7z.r192.js';
const h=React.createElement;
async function validate({code,service,amountMinor,feeMinor}) {
 const {data,error}=await client.rpc('paxi_validate_coupon',{p_code:code.trim(),p_service:service,p_amount_minor:Number(amountMinor),p_fee_minor:Number(feeMinor||0)});
 if(error) throw new Error(/jwt|session|authentication required/i.test(error.message||'')?'Your session has expired. Please sign in again.':error.message||'Could not check this code');
 if(!data?.eligible||!data?.coupon) throw new Error('This code is not eligible for this purchase');
 return data;
}
function PromoCodeField({service,amountMinor,feeMinor=null,productId=null,billerId=null,recipientKey='',value='',onChange,onValidated,selectedVoucher=null,onClearVoucher=null}) {
 const {toast}=useToast(),[busy,setBusy]=React.useState(false),[result,setResult]=React.useState(null),[error,setError]=React.useState('');
 const snapshot=JSON.stringify([service,amountMinor,feeMinor,productId,billerId,recipientKey,value,selectedVoucher?.id]);
 const latest=React.useRef(snapshot),pending=React.useRef(null),mounted=React.useRef(true);latest.current=snapshot;
 React.useEffect(()=>{mounted.current=true;return()=>{mounted.current=false}},[]);
 React.useEffect(()=>{setResult(null);setError('');onValidated?.(null)},[snapshot]);
 async function apply(){
  if(selectedVoucher||pending.current)return;
  if(!value.trim())return;
  if(!Number.isSafeInteger(Number(amountMinor))||Number(amountMinor)<=0){setError('Enter a valid amount first');return;}
  if(service==='bank_transfer'&&(!Number.isSafeInteger(Number(feeMinor))||feeMinor===null||Number(feeMinor)<0)){setError('Transfer pricing is unavailable');return;}
  const request={snapshot};pending.current=request;setBusy(true);setError('');
  try {const data=await validate({code:value,service,amountMinor,feeMinor});if(!mounted.current||latest.current!==snapshot)return;setResult(data);onValidated?.(data);toast('Promo code applied','success');}
  catch(e){if(mounted.current&&latest.current===snapshot){setResult(null);onValidated?.(null);setError(e.message||'Could not check this code');}}
  finally{if(pending.current===request)pending.current=null;if(mounted.current)setBusy(false);}
 }
 const savings=Number(result?.coupon?.discount_minor||0)+Number(result?.coupon?.fee_waived_minor||0);
 return h('div',{className:'promo-code-field'},
  h('div',{className:'promo-code-heading'},h('span',null,'Voucher or promo code'),h('small',null,'Optional')),
  selectedVoucher?h(React.Fragment,null,
   h('div',{className:'promo-code-success',role:'status'},h('i',{className:'fas fa-ticket','aria-hidden':true}),h('span',null,h('strong',null,money(Number(selectedVoucher.amount_minor||0)/100)+' Airtime reward'),' selected'),onClearVoucher&&h('button',{type:'button',className:'promo-code-clear',onClick:onClearVoucher},'Remove')),
   h('p',{className:'promo-code-selected-note'},'Your reward is checked again when you authorize the purchase.')):
  h(React.Fragment,null,h('div',{className:'promo-code-row'},h('input',{value,onChange:e=>{latest.current='editing';onChange(e.target.value.toUpperCase().slice(0,40));setResult(null);setError('');onValidated?.(null)},placeholder:'Enter code',autoCapitalize:'characters',autoComplete:'off','aria-label':'Promo code','aria-invalid':!!error}),h('button',{type:'button',onClick:apply,disabled:busy||!value.trim(),'aria-busy':busy},busy?'Checking…':'Apply')),
   error&&h('p',{className:'promo-inline-error',role:'alert'},error),
   result&&h('div',{className:'promo-code-success',role:'status','data-coupon-type':result.coupon.benefit_type||''},h('i',{className:'fas fa-circle-check','aria-hidden':true}),h('span',null,savings>0?money(savings/100)+' saved on this purchase':'Code checked. No discount applies to this amount.')),
   result&&h('small',{className:'promo-code-selected-note'},'Availability and discount are checked again at authorization.')));
}
export {PromoCodeField as P};
