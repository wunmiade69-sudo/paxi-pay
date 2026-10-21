import {r as React} from './index-BGTc4pIb.r190.js';
const h=React.createElement;
export const photoKinds=[['selfie','Your photo','A clear portrait with your full face visible.','fa-user'],['nin_front','NIN document · front','Keep all four corners and the printed details visible.','fa-id-card'],['nin_back','NIN document · back','Photograph the reverse of the same document.','fa-id-card']];
export async function prepareKycPhoto(file){
 if(!file||!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size<512||file.size>12*1024*1024)throw new Error('Choose a JPG, PNG or WebP photo up to 12 MB.');
 const bitmap=await createImageBitmap(file);try{
  if(bitmap.width<320||bitmap.height<320||bitmap.width*bitmap.height>20000000)throw new Error('Use a clear photo at least 320 pixels wide and high, up to 20 megapixels.');
  const scale=Math.min(1,2000/Math.max(bitmap.width,bitmap.height)),canvas=document.createElement('canvas');canvas.width=Math.round(bitmap.width*scale);canvas.height=Math.round(bitmap.height*scale);
  const context=canvas.getContext('2d');if(!context)throw new Error('Photo preparation is unavailable on this device.');context.fillStyle='#fff';context.fillRect(0,0,canvas.width,canvas.height);context.drawImage(bitmap,0,0,canvas.width,canvas.height);
  const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',.91));if(!blob||blob.size>4*1024*1024)throw new Error('This photo is too large. Choose a smaller image.');
  return new File([blob],'kyc-photo.jpg',{type:'image/jpeg'});
 }finally{bitmap.close();}
}
export function useKycPhotos(){
 const [files,setFiles]=React.useState({}),[preparing,setPreparing]=React.useState({}),[error,setError]=React.useState(''),[consent,setConsent]=React.useState(false);
 const generation=React.useRef({}),alive=React.useRef(true),locked=React.useRef(false),requestId=React.useRef(null);
 React.useEffect(()=>{alive.current=true;return()=>{alive.current=false}},[]);
 async function choose(kind,file){if(locked.current||!file)return;const turn=(generation.current[kind]||0)+1;generation.current[kind]=turn;setPreparing(p=>({...p,[kind]:true}));setError('');
  try{const prepared=await prepareKycPhoto(file);if(alive.current&&generation.current[kind]===turn){setFiles(p=>({...p,[kind]:prepared}));requestId.current=null;}}
  catch(e){if(alive.current&&generation.current[kind]===turn)setError(e.message||'This photo could not be read.');}
  finally{if(alive.current&&generation.current[kind]===turn)setPreparing(p=>({...p,[kind]:false}));}}
 function remove(kind){if(locked.current)return;generation.current[kind]=(generation.current[kind]||0)+1;setFiles(p=>{const next={...p};delete next[kind];return next});setPreparing(p=>({...p,[kind]:false}));requestId.current=null;}
 const ready=photoKinds.every(([key])=>!!files[key])&&!Object.values(preparing).some(Boolean)&&consent;
 async function submit(action){if(locked.current)return;if(!ready){setError('Add your photo, both sides of your NIN document and confirm consent.');return;}locked.current=true;requestId.current ||= crypto.randomUUID();try{return await action()}finally{locked.current=false}}
 function clearAfterSuccess(){setFiles({});setConsent(false);setError('');requestId.current=null;}
 return{files,preparing,error,consent,setConsent,choose,remove,ready,submit,clearAfterSuccess,getPayload:()=>({photos:files,requestId:requestId.current,photoConsent:'manual-photos-v1'})};
}
function PhotoTile({kind,title,hint,icon,file,busy,disabled,onChoose,onRemove}){
 const[url,setUrl]=React.useState('');React.useEffect(()=>{if(!file){setUrl('');return;}const value=URL.createObjectURL(file);setUrl(value);return()=>URL.revokeObjectURL(value)},[file]);
 return h('article',{className:`kyc-photo-tile${file?' complete':''}`,'aria-busy':busy},
 h('div',{className:'kyc-photo-preview'},url?h('img',{src:url,alt:title+' preview'}):h('i',{className:'fas '+icon,'aria-hidden':true}),busy&&h('span',{className:'kyc-photo-processing',role:'status'},'Preparing…')),
 h('strong',null,title),h('p',null,hint),h('label',{className:'ghost-btn kyc-photo-picker','aria-disabled':disabled},file?'Replace photo':'Choose photo',h('input',{type:'file',accept:'image/jpeg,image/png,image/webp',capture:kind==='selfie'?'user':'environment',disabled,onChange:event=>{const selected=event.target.files?.[0];event.target.value='';onChoose(kind,selected)}})),
 file&&h('button',{type:'button',className:'kyc-photo-remove',disabled,onClick:()=>onRemove(kind),'aria-label':'Remove '+title},'Remove'));
}
export function KycPhotoFields({state,busy}){
 const count=photoKinds.filter(([key])=>state.files[key]).length;
 return h('section',{className:'card kyc-photo-card','aria-labelledby':'kyc-photos-title'},
 h('div',{className:'kyc-photo-heading'},h('div',null,h('span',{className:'eyebrow'},'PHOTO EVIDENCE'),h('h3',{id:'kyc-photos-title'},'Your photo and NIN document')),h('span',{className:'kyc-photo-count',role:'status'},count+' / 3')),
 h('div',{className:'kyc-photo-meter',role:'progressbar','aria-label':'Photos selected','aria-valuemin':0,'aria-valuemax':3,'aria-valuenow':count},h('span',{style:{width:count/3*100+'%'}})),
 h('div',{className:'kyc-photo-grid'},...photoKinds.map(([kind,title,hint,icon])=>h(PhotoTile,{key:kind,kind,title,hint,icon,file:state.files[kind],busy:state.preparing[kind],disabled:busy,onChoose:state.choose,onRemove:state.remove}))),
 h('p',{className:'kyc-field-hint'},'Use original, readable photos without filters. These uploads support manual review.'),
 h('label',{className:'kyc-photo-consent'},h('input',{type:'checkbox',checked:state.consent,disabled:busy,onChange:e=>state.setConsent(e.target.checked)}),h('span',null,'I consent to PAXI securely storing and reviewing these photos for identity verification.')),
 state.error&&h('p',{role:'alert',className:'kyc-photo-error'},state.error),h('a',{href:'/settings?view=guide#kyc'},'Photo requirements and privacy'));
}
