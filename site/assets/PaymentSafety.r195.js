// Accept Nigerian mobile input in local or international notation.
export function normalizeMobile(value){
 const text=String(value??'').trim();
 if(!/^[+\d\s().-]*$/.test(text))return '';
 let digits=text.replace(/\D/g,'');
 if(digits.startsWith('00234'))digits='0'+digits.slice(5);
 else if(digits.startsWith('234'))digits='0'+digits.slice(3);
 return /^0(?:70|80|81|90|91)\d{8}$/.test(digits)?digits:'';
}
function needsCheck(id){return {ok:true,status:'submission_unknown',transfer_id:id,reconciliation_required:true,resubmit_allowed:false}}
function error(message,code){return Object.assign(new Error(message),code?{code}:{})}
export async function initiateBankTransfer(client,{transferId,pin}){
 if(!transferId||!/^\d{4}$/.test(String(pin||'')))throw error('Enter your transaction PIN');
 let result;
 try{result=await client.functions.invoke('flutterwave-bank-transfer-initiate',{body:{transfer_id:transferId,pin:String(pin)}})}catch{return needsCheck(transferId)}
 let {data, error:failure}=result;
 if(failure){
  let details;try{details=await failure.context?.clone?.().json()}catch{}
  if(details?.ok===true&&details.transfer_id===transferId&&details.status==='submission_unknown')return needsCheck(transferId);
  const code=details?.error_code||details?.code,status=failure.context?.status;
  if(code==='risk_step_up_required'||code==='AAL2_REQUIRED'||(status===403&&/^Additional authentication (?:is )?required[.!]?$/i.test(details?.error||'')))throw error('Additional authentication is required for this transfer','AAL2_REQUIRED');
  if(code==='invalid_pin')throw error('Your transaction PIN was not accepted. Check it and try again, or wait if it is locked.');
  if(status===401)throw error('Your session expired. Sign in again.','SESSION_EXPIRED');
  if(status===403)throw error('This transfer is not permitted for your account.');
  if(status===429)throw error('Too many attempts. Please wait before trying again.');
  if(!status||status>=500)return needsCheck(transferId);
  throw error('The transfer could not be authorised. Check its status in History before trying again.');
 }
 if(data?.error_code==='risk_step_up_required')throw error('Additional authentication is required for this transfer','AAL2_REQUIRED');
 if(data?.status==='manual_review'||data?.error_code==='risk_manual_review')throw error('This transfer needs a security review before it can be completed');
 if(data?.status==='declined'||data?.error_code==='risk_declined')throw error('This transfer could not be completed for security reasons');
 if(data?.error_code==='invalid_pin')throw error('Your transaction PIN was not accepted. Check it and try again, or wait if it is locked.');
 if(data?.ok!==true)throw error('Bank transfer was not initiated');
 if(data.transfer_id&&data.transfer_id!==transferId)return needsCheck(transferId);
 if(!['completed','failed','failed_pending_release','reversed','submission_unknown','processing','submitting','pending','authorized'].includes(data.status))return needsCheck(transferId);
 return {...data,transfer_id:transferId};
}
