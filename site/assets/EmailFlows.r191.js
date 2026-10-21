import {r as React, P as Brand} from './index-BGTc4pIb.r191.js';
import {u as useBodyClass} from './useBodyClass-BR50YVct.r191.js';
import {i as isAdminHost,a as useAuth,u as useNavigate,k as useLocation,h as useSearchParams,L as Link,s as supabase,c as mirror,g as hasPin,v as verifyOtp,o as resendSignup,j as sendOtp,p as sendRecovery,q as updatePassword,d as signOut} from './App-gbMQUM7z.r191.js';
import {v as passwordCheck,p as passwordHelp} from './password-DVgXURt_.r191.js';
const h=React.createElement;
const emailValid=value=>/^\S+@\S+\.\S+$/.test(value.trim());
export function authError(error,fallback='Please try again. If the problem continues, contact support.') {
 const value=String(error?.code||'')+' '+String(error?.message||'');
 if (/rate|too many|over_email_send|security purposes/i.test(value)) return 'Please wait a minute before requesting another code.';
 if (/network|fetch|timeout/i.test(value)) return 'Check your internet connection and try again.';
 if (/otp_expired|token.*expired|invalid.*token/i.test(value)) return 'That code is invalid or expired. Request a new code and try again.';
 if (/weak_password|same_password/i.test(value)) return 'Choose a different, stronger password.';
 return fallback;
}
function useCooldown(purpose,email) {
 const key='paxi.email.cooldown:'+purpose+':'+email.trim().toLowerCase();
 const [now,setNow]=React.useState(Date.now());
 const read=()=>{try{return Number(sessionStorage.getItem(key))||0}catch{return 0}};
 const [until,setUntil]=React.useState(read);
 React.useEffect(()=>{setUntil(read());setNow(Date.now())},[key]);
 React.useEffect(()=>{const timer=setInterval(()=>setNow(Date.now()),1000);return()=>clearInterval(timer)},[]);
 return [Math.max(0,Math.ceil((until-now)/1000)),()=>{const end=Date.now()+60000;try{sessionStorage.setItem(key,String(end))}catch{}setUntil(end);setNow(Date.now())}];
}
function useBusy() {
 const [busy,setBusy]=React.useState(false),lock=React.useRef(false);
 const run=async(action)=>{if(lock.current)return;lock.current=true;setBusy(true);try{await action()}finally{lock.current=false;setBusy(false)}};
 return [busy,run];
}
function Frame({title,description,eyebrow='SECURE ACCESS',children,error,busy}) {
 useBodyClass('frontdoor-body');
 return h('main',{className:'frontdoor-shell auth-screen'},
  h('header',{className:'frontdoor-header'},h(Link,{className:'frontdoor-brand',to:'/welcome'},h(Brand,{variant:'mark',className:'frontdoor-mark'}),'PAXI Pay'),h(Link,{className:'frontdoor-text-link',to:'/login'},'Back to login')),
  h('section',{className:'auth-intro'},h('span',{className:'eyebrow'},eyebrow),h('div',{className:'auth-security-badge','aria-hidden':true},h('i',{className:'fas fa-shield-halved'})),h('h1',null,title),h('p',null,description)),
  h('section',{className:'auth-form-card','aria-busy':busy},children,error&&h('div',{className:'auth-error',role:'alert'},error)),
  h('p',{className:'auth-safety-note'},h('i',{className:'fas fa-lock','aria-hidden':true}),' Enter codes only in PAXI. Never share a code or your transaction PIN.'));
}
function Field({label,id,...props}) {return h('div',{className:'input-group'},h('label',{htmlFor:id},label),h('input',{id,required:true,...props}));}
function Code({value,onChange,disabled}) {return h(Field,{label:'Email verification code',id:'email-code',className:'email-code-input',type:'text',inputMode:'numeric',autoComplete:'one-time-code',pattern:'[0-9]{6,10}',maxLength:10,autoFocus:true,value,onChange:e=>onChange(e.target.value.replace(/\D/g,'').slice(0,10)),disabled});}
function Resend({seconds,busy,onClick}) {return h('button',{className:'ghost-btn',type:'button',disabled:busy||seconds>0,onClick},seconds>0?`Resend code in ${seconds}s`:'Resend code');}
async function finish(user,auth,navigate) {
 if(!user?.id)throw Error('No authenticated user');
 await mirror(user.id);
 const pin=await hasPin(),mfa=await auth.refreshMfa();
 await auth.refreshUser();
 const destination=isAdminHost()?'/operations':pin?'/wallet':'/create-pin';
 navigate(mfa?`/mfa?mode=challenge&returnTo=${encodeURIComponent(destination)}`:destination,{replace:true});
}
export function EmailVerification() {
 const location=useLocation(),navigate=useNavigate(),auth=useAuth();
 const [email,setEmail]=React.useState(()=>location.state?.email||(()=>{try{return sessionStorage.getItem('paxi.pending.email')||''}catch{return ''}})());
 const [code,setCode]=React.useState(''),[error,setError]=React.useState(''),[notice,setNotice]=React.useState('');
 const [busy,run]=useBusy(),[seconds,startCooldown]=useCooldown('signup',email);
 React.useEffect(()=>{if(location.state?.email){try{sessionStorage.setItem('paxi.pending.email',location.state.email)}catch{}if(location.state.codeSent)startCooldown()}},[]);
 const resend=()=>run(async()=>{setError('');if(!emailValid(email)){setError('Enter the email you used to register.');return}if(seconds)return;try{await resendSignup(email.trim());startCooldown();setNotice('If verification is required, a new code has been sent. Check your inbox and spam folder.')}catch(e){setError(authError(e,'We could not send your code. Please try again later.'))}});
 const submit=e=>{e.preventDefault();run(async()=>{setError('');if(!emailValid(email)||!/^\d{6,10}$/.test(code)){setError('Enter your email and the full code from your inbox.');return}try{const data=await verifyOtp(email.trim(),code,'email');await finish(data.user,auth,navigate);try{sessionStorage.removeItem('paxi.pending.email')}catch{}}catch(e){setCode('');setError(authError(e,'That code could not be verified. Check it or request a new code.'))}})};
 return h(Frame,{title:'Check your inbox',eyebrow:'VERIFY YOUR EMAIL',description:'Enter the code from your PAXI email to finish creating your account.',error,busy},h('form',{onSubmit:submit},h(Field,{label:'Email',id:'verify-email',type:'email',autoComplete:'email',value:email,disabled:busy,onChange:e=>{setEmail(e.target.value);setCode('');setError('')}}),h(Code,{value:code,onChange:setCode,disabled:busy}),notice&&h('p',{className:'auth-success',role:'status'},notice),h('button',{className:'main-btn',disabled:busy,type:'submit'},busy?'Verifying…':'Verify email'),h(Resend,{seconds,busy,onClick:resend})));
}
export function EmailOtp() {
 const [params]=useSearchParams(),navigate=useNavigate(),auth=useAuth();
 const [email,setEmail]=React.useState(''),[code,setCode]=React.useState(''),[sent,setSent]=React.useState(false),[error,setError]=React.useState('');
 const [busy,run]=useBusy(),[seconds,startCooldown]=useCooldown('signin',email);
 React.useEffect(()=>{if(params.get('mode')==='register')navigate('/register',{replace:true})},[params,navigate]);
 const send=()=>run(async()=>{setError('');if(!emailValid(email)){setError('Enter a valid email address.');return}if(seconds){setSent(true);return}try{await sendOtp(email.trim(),undefined,false);startCooldown();setSent(true);setCode('')}catch(e){setError(authError(e,'We could not send a sign-in code. Check your email or use your password.'))}});
 const verify=()=>run(async()=>{setError('');if(!/^\d{6,10}$/.test(code)){setError('Enter the full code from your email.');return}try{const data=await verifyOtp(email.trim(),code,'email');await finish(data.user,auth,navigate)}catch(e){setCode('');setError(authError(e,'That code could not be verified. Check it or request a new code.'))}});
 return h(Frame,{title:sent?'Enter your email code':'Sign in with a code',eyebrow:'EMAIL SIGN IN',description:sent?`Check ${email} for your sign-in code.`:'We will email a code to the address on your PAXI account.',error,busy},h('form',{onSubmit:e=>{e.preventDefault();sent?verify():send()}},h(Field,{label:'Email',id:'signin-code-email',type:'email',autoComplete:'email',value:email,disabled:busy||sent,onChange:e=>setEmail(e.target.value)}),sent&&h(Code,{value:code,onChange:setCode,disabled:busy}),h('button',{className:'main-btn',type:'submit',disabled:busy},busy?'Please wait…':sent?'Verify and sign in':'Send sign-in code'),sent&&h(React.Fragment,null,h(Resend,{seconds,busy,onClick:send}),h('button',{type:'button',className:'ghost-btn',disabled:busy,onClick:()=>{setSent(false);setCode('');setError('')}},'Use a different email'))));
}
export function ForgotPassword() {
 const navigate=useNavigate();
 const [email,setEmail]=React.useState(''),[code,setCode]=React.useState(''),[stage,setStage]=React.useState('request'),[password,setPassword]=React.useState(''),[confirm,setConfirm]=React.useState(''),[error,setError]=React.useState('');
 const [busy,run]=useBusy(),[seconds,startCooldown]=useCooldown('recovery',email);
 React.useEffect(()=>{const {data}=supabase.auth.onAuthStateChange((event,session)=>{if(event==='PASSWORD_RECOVERY'&&session)setStage('password')});return()=>data.subscription.unsubscribe()},[]);
 const send=()=>run(async()=>{setError('');if(!emailValid(email)){setError('Enter a valid email address.');return}if(seconds){setStage('code');return}try{await sendRecovery(email.trim());startCooldown();setStage('code');setCode('')}catch(e){setError(authError(e,'We could not send a recovery code. Please try again later.'))}});
 const verify=()=>run(async()=>{setError('');if(!/^\d{6,10}$/.test(code)){setError('Enter the full code from your email.');return}try{const data=await verifyOtp(email.trim(),code,'recovery');if(!data.session)throw Error('No recovery session');setStage('password');setCode('')}catch(e){setCode('');setError(authError(e,'That recovery code is invalid or expired. Request a new code.'))}});
 const save=()=>run(async()=>{setError('');if(stage!=='password')return;if(!passwordCheck(password).valid){setError(passwordHelp());return}if(password!==confirm){setError('Passwords do not match.');return}try{await updatePassword(password);await signOut();setPassword('');setConfirm('');navigate('/login',{replace:true})}catch(e){setError(authError(e,'Your password could not be updated. Request a fresh recovery code and try again.'))}});
 return h(Frame,{title:stage==='password'?'Choose a new password':stage==='code'?'Check your inbox':'Reset your password',eyebrow:'ACCOUNT RECOVERY',description:stage==='password'?'Use at least 10 characters with uppercase, lowercase, a number and a special character.':stage==='code'?'If your account exists, a recovery code has been sent. Enter it below.':'Enter your account email to receive a recovery code.',error,busy},h('form',{onSubmit:e=>{e.preventDefault();stage==='password'?save():stage==='code'?verify():send()}},stage!=='password'&&h(Field,{label:'Email',id:'recovery-email',type:'email',autoComplete:'email',value:email,disabled:busy||stage==='code',onChange:e=>setEmail(e.target.value)}),stage==='code'&&h(Code,{value:code,onChange:setCode,disabled:busy}),stage==='password'&&h(React.Fragment,null,h(Field,{label:'New password',id:'new-password',type:'password',autoComplete:'new-password',value:password,disabled:busy,onChange:e=>setPassword(e.target.value)}),h(Field,{label:'Confirm new password',id:'confirm-password',type:'password',autoComplete:'new-password',value:confirm,disabled:busy,onChange:e=>setConfirm(e.target.value)})),h('button',{className:'main-btn',disabled:busy,type:'submit'},busy?'Please wait…':stage==='password'?'Update password':stage==='code'?'Verify recovery code':'Send recovery code'),stage==='code'&&h(React.Fragment,null,h(Resend,{seconds,busy,onClick:send}),h('button',{className:'ghost-btn',disabled:busy,type:'button',onClick:()=>{setStage('request');setCode('');setError('')}},'Use a different email'))));
}
