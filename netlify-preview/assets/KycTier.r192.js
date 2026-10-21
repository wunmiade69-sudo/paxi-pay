import {r as React} from './index-BGTc4pIb.r192.js';
import {s as client,a as useAuth} from './App-gbMQUM7z.r192.js';
import {prepareKycPhoto} from './KycPhotos.r192.js';
const h=React.createElement;
const idTypes=[['INTERNATIONAL_PASSPORT','International passport'],['DRIVERS_LICENSE','Driver’s licence'],['VOTERS_CARD','Voter’s card']];
export function oppositeIdentity(type){if(type==='BVN')return 'NIN';if(type==='NIN')return 'BVN';return null}
export function validTierIdentity(tier,type,number){return tier===2?['BVN','NIN'].includes(type)&&/^\d{11}$/.test(number):idTypes.some(([key])=>key===type)&&/^[A-Z0-9]{6,20}$/.test(number)}
export async function getTierState(userId){
 const profile=await client.from('profiles').select('tier,kyc_status').eq('id',userId).single();
 if(profile.error)throw profile.error;
 const tier=Number(profile.data?.tier||1),target=tier+1;
 if(profile.data?.kyc_status!=='verified')throw new Error('Complete your first identity review before upgrading.');
 if(tier>=3)return {tier,target:null,submission:null,requiredId:null};
 const [base,latest]=await Promise.all([client.rpc('paxi_get_latest_kyc_submission'),client.rpc('paxi_get_latest_kyc_tier_submission',{p_tier:target})]);
 if(base.error)throw base.error;if(latest.error)throw latest.error;
 const requiredId=target===2?oppositeIdentity(base.data?.id_type):null;
 if(target===2&&!requiredId)throw new Error('Your approved identity record is unavailable. Contact support before upgrading.');
 return {tier,target,submission:latest.data,requiredId};
}
async function submitTier(payload){
 const {data,error}=await client.functions.invoke('kyc-tier-submit',{body:payload});
 if(error){let detail;try{detail=await error.context?.json()}catch{}throw new Error(detail?.error||'Your submission could not be confirmed. Refresh its status before trying again.');}
 if(!data?.ok)throw new Error(data?.error||'Your submission could not be confirmed.');return data;
}
function FileField({kind,label,file,onChange,disabled}){
 const [preview,setPreview]=React.useState('');
 React.useEffect(()=>{if(!file||!file.type.startsWith('image/')){setPreview('');return}const url=URL.createObjectURL(file);setPreview(url);return()=>URL.revokeObjectURL(url)},[file]);
 return h('div',{className:'input-group'},h('label',{htmlFor:'tier-'+kind},label),h('input',{id:'tier-'+kind,type:'file',accept:'image/jpeg,image/png,image/webp',disabled,onChange:e=>onChange(kind,e.target.files?.[0])}),file&&h('small',null,'Photo ready'),preview&&h('img',{src:preview,alt:label,style:{width:100,height:100,objectFit:'cover',borderRadius:12,marginTop:10}}));
}
export function KycTierUpgrade(){
 const {user,refreshUser}=useAuth();
 const [state,setState]=React.useState(null),[error,setError]=React.useState(''),[busy,setBusy]=React.useState(false),[loading,setLoading]=React.useState(true),[editing,setEditing]=React.useState(false),[idType,setIdType]=React.useState('INTERNATIONAL_PASSPORT'),[number,setNumber]=React.useState(''),[files,setFiles]=React.useState({}),[preparing,setPreparing]=React.useState({}),[consent,setConsent]=React.useState(false),[addressType,setAddressType]=React.useState('UTILITY_BILL'),[funds,setFunds]=React.useState('salary');
 const locked=React.useRef(false),alive=React.useRef(true),generation=React.useRef({}),uploaded=React.useRef({});
 async function refresh(){setLoading(true);setError('');try{const next=await getTierState(user.id);if(alive.current){setState(next);setIdType(next.requiredId||'INTERNATIONAL_PASSPORT')}}catch(e){if(alive.current){setState(null);setError(e.message||'Verification status is unavailable.')}}finally{if(alive.current)setLoading(false)}}
 React.useEffect(()=>{alive.current=true;refresh();return()=>{alive.current=false}},[user.id]);
 async function choose(kind,file){if(!file||locked.current)return;const turn=(generation.current[kind]||0)+1;generation.current[kind]=turn;setPreparing(p=>({...p,[kind]:true}));setError('');try{const prepared=await prepareKycPhoto(file);if(alive.current&&generation.current[kind]===turn){setFiles(p=>({...p,[kind]:prepared}));delete uploaded.current[kind]}}catch(e){if(alive.current)setError(e.message)}finally{if(alive.current&&generation.current[kind]===turn)setPreparing(p=>({...p,[kind]:false}))}}
 async function submit(event){event.preventDefault();if(locked.current)return;
 const target=state?.target,identity=number.trim().toUpperCase();
 const kinds=target===2?['selfie']:['id_front','proof_of_address'];
 if(!target||!validTierIdentity(target,idType,identity)){setError('Enter a valid '+(target===2?idType+' (11 digits).':'government ID number.'));return}
 if(!consent||kinds.some(k=>!files[k])||Object.values(preparing).some(Boolean)){setError('Add the required photos and confirm consent.');return}
 locked.current=true;setBusy(true);setError('');
 try{
  // Check the authoritative state before every retry; never create a second pending review.
  const current=await getTierState(user.id);setState(current);
  if(current.target!==target)throw new Error('Your account tier changed. Refresh before continuing.');
  if(current.submission?.status==='pending'){setEditing(false);return}
  const documents={};
  for(const kind of kinds){
   if(!uploaded.current[kind]){
    const path=`${user.id}/tier${target}/${crypto.randomUUID()}-${kind}.jpg`;
    const result=await client.storage.from('paxi-kyc-documents').upload(path,files[kind],{contentType:'image/jpeg',upsert:false});
    if(result.error)throw new Error('The '+kind.replaceAll('_',' ')+' upload failed. Check your connection and try again.');
    uploaded.current[kind]=path;
   }
   documents[kind]=uploaded.current[kind];
  }
  await submitTier({targetTier:target,idType,idNumber:identity,documents,...target===3?{addressDocumentType:addressType,sourceOfFunds:funds}:{}});
  setNumber('');setFiles({});setConsent(false);uploaded.current={};setEditing(false);await refresh();await refreshUser();
 }catch(e){setError(e.message||'Submission was not confirmed. Refresh status before trying again.')}finally{locked.current=false;if(alive.current)setBusy(false)}
 }
 if(loading)return h('section',{className:'card kyc-tier-upgrade',role:'status','aria-busy':true},'Checking your account tier…');
 if(!state)return h('section',{className:'card kyc-tier-upgrade'},h('p',{role:'alert',className:'tier-inline-error'},error),h('button',{className:'ghost-btn',onClick:refresh},'Retry tier status'));
 if(!state.target)return h('section',{className:'card kyc-tier-upgrade'},h('h2',null,'Tier 3 verified'),h('p',null,'Your account has the highest verification tier.'));
 const submission=state.submission,pending=submission?.status==='pending',required=state.target===2?['selfie']:['id_front','proof_of_address'];
 return h('section',{className:'card kyc-tier-upgrade',id:'tier-upgrade'},h('span',{className:'eyebrow'},'ACCOUNT UPGRADE'),h('h2',null,'Tier '+state.target+' verification'),h('p',null,pending?'Your upgrade is under manual review.':state.target===2?'Add your '+state.requiredId+' and a clear portrait.':'Add your government ID and proof of address.'),
 submission?.rejection_reason&&h('p',{className:'tier-inline-error'},submission.rejection_reason),error&&h('p',{role:'alert',className:'tier-inline-error'},error),
 !pending&&!editing&&h('button',{className:'main-btn',onClick:()=>setEditing(true)},submission?'Submit updated details':'Start Tier '+state.target+' verification'),
 !pending&&editing&&h('form',{onSubmit:submit,'aria-busy':busy},
 state.target===3&&h('div',{className:'input-group'},h('label',{htmlFor:'tier-id-type'},'Government ID'),h('select',{id:'tier-id-type',value:idType,disabled:busy,onChange:e=>{setIdType(e.target.value);setNumber('')}},idTypes.map(([value,label])=>h('option',{key:value,value},label)))),
 h('div',{className:'input-group'},h('label',{htmlFor:'tier-id-number'},state.target===2?state.requiredId:'ID number'),h('input',{id:'tier-id-number',type:'text',inputMode:state.target===2?'numeric':'text',value:number,disabled:busy,maxLength:state.target===2?11:20,autoComplete:'off',spellCheck:false,onChange:e=>setNumber(state.target===2?e.target.value.replace(/\D/g,''):e.target.value.replace(/[^a-z0-9]/gi,'').toUpperCase())})),
 required.map(kind=>h(FileField,{key:kind,kind,label:{selfie:'Your portrait',id_front:'Government ID photo',proof_of_address:'Proof of address photo'}[kind],file:files[kind],disabled:busy||preparing[kind],onChange:choose})),
 state.target===3&&h(React.Fragment,null,h('div',{className:'input-group'},h('label',{htmlFor:'tier-address-type'},'Address document'),h('select',{id:'tier-address-type',value:addressType,disabled:busy,onChange:e=>setAddressType(e.target.value)},[['UTILITY_BILL','Utility bill'],['BANK_STATEMENT','Bank statement'],['TENANCY_AGREEMENT','Tenancy agreement']].map(([value,label])=>h('option',{key:value,value},label)))),h('div',{className:'input-group'},h('label',{htmlFor:'tier-funds'},'Source of funds'),h('select',{id:'tier-funds',value:funds,disabled:busy,onChange:e=>setFunds(e.target.value)},['salary','business','savings','investments','family_support','other'].map(value=>h('option',{key:value,value},value.replaceAll('_',' ')))))),
 h('label',{className:'tier-consent'},h('input',{type:'checkbox',checked:consent,disabled:busy,onChange:e=>setConsent(e.target.checked)}),h('span',null,'I consent to storing and reviewing these documents for my account upgrade.')),
 h('button',{className:'main-btn',type:'submit',disabled:busy||Object.values(preparing).some(Boolean)},busy?'Submitting securely…':'Submit for review')),
 h('button',{type:'button',className:'ghost-btn',style:{marginTop:12},disabled:busy,onClick:async()=>{await refresh();await refreshUser()}},'Refresh tier status'));
}
