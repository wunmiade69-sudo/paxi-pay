export function safeSecurityReturn(value,fallback='/wallet') {
 if(typeof value!=='string'||!value.startsWith('/')||value.startsWith('//')||/[\\\u0000-\u0020]/.test(value))return fallback;
 try{const target=new URL(value,'https://paxi.invalid');return target.origin==='https://paxi.invalid'?target.pathname+target.search+target.hash:fallback}catch{return fallback}
}
export function securityError(error,fallback='We could not complete this security check. Please try again.') {
 const text=String(error?.code||'')+' '+String(error?.message||'');
 if(/rate|too many/i.test(text))return 'Too many attempts. Wait a moment before trying again.';
 if(/network|fetch|timeout/i.test(text))return 'Check your internet connection and try again.';
 if(/not_enabled|not supported|unavailable/i.test(text))return 'This security method is unavailable. Use your authenticator app.';
 if(/expired|invalid.*(code|challenge)|verification.failed/i.test(text))return 'That code is invalid or expired. Use the latest code and try again.';
 if(error?.code==='AAL2_REQUIRED')return 'Verify your authenticator before continuing.';
 return fallback;
}
export async function requireSecurityAssurance(client) {
 const {data,error}=await client.auth.mfa.getAuthenticatorAssuranceLevel();
 if(error)throw error;
 if(data?.currentLevel!=='aal2'){const e=Error('Additional authentication required');e.code='AAL2_REQUIRED';throw e}
 return data;
}
export async function verifySecurityFactor(client,factor,code,phoneChallengeId='') {
 if(!factor?.id||!['totp','phone'].includes(factor.factor_type)||!/^\d{6}$/.test(String(code)))throw Error('Enter the six-digit security code.');
 let challengeId=phoneChallengeId;
 if(factor.factor_type==='totp'){
  const {data,error}=await client.auth.mfa.challenge({factorId:factor.id});if(error)throw error;challengeId=data?.id;
 }
 if(!challengeId)throw Error('Request a new security code before verifying.');
 const {data,error}=await client.auth.mfa.verify({factorId:factor.id,challengeId,code:String(code)});
 if(error)throw error;
 await requireSecurityAssurance(client);
 return data;
}
export function hasNativeRecovery(client){const api=client.auth.mfa.recoveryCodes;return typeof api?.generate==='function'&&typeof api?.verify==='function'}
export async function generateNativeRecovery(client) {
 if(!hasNativeRecovery(client))throw Error('Recovery codes are unavailable in this app version.');
 await requireSecurityAssurance(client);
 const {data,error}=await client.auth.mfa.recoveryCodes.generate({friendlyName:'PAXI Pay backup codes'});
 if(error)throw error;
 if(!Array.isArray(data?.codes)||!data.codes.length||data.codes.some(c=>typeof c!=='string'||!c))throw Error('No recovery codes were returned.');
 return data.codes;
}
export async function verifyNativeRecovery(client,code) {
 if(!hasNativeRecovery(client))throw Error('Recovery codes are unavailable in this app version.');
 const clean=String(code||'').trim().replace(/\s/g,'');if(!clean)throw Error('Enter a recovery code.');
 const {data,error}=await client.auth.mfa.recoveryCodes.verify({code:clean});if(error)throw error;
 await requireSecurityAssurance(client);return data;
}
