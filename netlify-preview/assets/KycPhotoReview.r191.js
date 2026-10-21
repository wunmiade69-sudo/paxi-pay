import{r as React}from'./index-BGTc4pIb.r191.js';
const h=React.createElement;
export const reviewChecks=[['images_clear','All three photos are clear and readable'],['face_compared','I compared the portrait with the document photo'],['details_match','The name and birth date match the submitted details'],['document_reviewed','I reviewed the document for visible inconsistencies']];
export function completePhotoChecks(checks){return reviewChecks.every(([key])=>checks?.[key]===true)}
export function KycPhotoReview({review,onChecks,busy}){
 const [loaded,setLoaded]=React.useState({}),[failed,setFailed]=React.useState(false),[zoom,setZoom]=React.useState(null),[checks,setChecks]=React.useState({}),[expired,setExpired]=React.useState(false);
 const trigger=React.useRef(null);const closeZoom=()=>{setZoom(null);trigger.current?.focus()};
 const evidence=review.photo_evidence,photos=evidence?.photos||[];
 React.useEffect(()=>{setLoaded({});setFailed(false);setZoom(null);setChecks({});setExpired(false);onChecks({});const delay=new Date(evidence?.expires_at||0).getTime()-Date.now();if(delay<=0){setExpired(true);return;}const timer=setTimeout(()=>{setExpired(true);setZoom(null);setChecks({});onChecks({})},delay);return()=>clearTimeout(timer)},[review.id,evidence?.expires_at]);
 React.useEffect(()=>{if(!zoom)return;const close=e=>{if(e.key==='Escape')closeZoom()};window.addEventListener('keydown',close);return()=>window.removeEventListener('keydown',close)},[zoom]);
 if(!evidence||!photos.length)return h('section',{className:'founder-detail-section'},h('h3',null,'Photo evidence'),h('p',{className:'kyc-admin-photo-note'},review.photo_evidence_required?'Required photos are unavailable. Approval is blocked.':'This historical submission has no photos. Request resubmission if more evidence is needed.'));
 const ready=photos.length===3&&!expired&&!failed&&photos.every(photo=>loaded[photo.kind]);
 return h('section',{className:'founder-detail-section'},h('div',{className:'kyc-admin-photo-heading'},h('h3',null,'Photo evidence'),h('span',{className:'eyebrow'},expired?'EXPIRED · REOPEN REVIEW':'PRIVATE · 3 MINUTE ACCESS')),
 h('p',{className:'kyc-admin-photo-note'},'Manual visual review does not confirm a NIN against the issuing authority. Do not approve unclear, inconsistent or suspicious evidence.'),
 !expired&&h('div',{className:'kyc-admin-photo-grid'},...photos.map(photo=>h('button',{key:photo.kind,type:'button',onClick:event=>{trigger.current=event.currentTarget;setZoom(photo)},'aria-label':'Enlarge '+photo.label},h('img',{src:photo.url,alt:photo.label,referrerPolicy:'no-referrer',onLoad:()=>setLoaded(p=>({...p,[photo.kind]:true})),onError:()=>{setFailed(true);setChecks({});onChecks({})}}),h('span',null,photo.label)))),
 (expired||failed)&&h('p',{role:'alert',className:'kyc-photo-error'},'Photos could not be displayed or access expired. Close and reopen this review.'),
 h('fieldset',{className:'kyc-admin-photo-checks',disabled:busy||!ready},h('legend',null,'Manual review checklist'),...reviewChecks.map(([key,label])=>h('label',{key},h('input',{type:'checkbox',checked:!!checks[key],onChange:event=>{const next={...checks,[key]:event.target.checked};setChecks(next);onChecks(next)}}),h('span',null,label)))),
 zoom&&!expired&&h('div',{className:'kyc-admin-photo-zoom',role:'dialog','aria-modal':true,'aria-label':zoom.label,onKeyDown:event=>{if(event.key==='Tab'){event.preventDefault();event.currentTarget.querySelector('button')?.focus()}}},h('button',{type:'button',autoFocus:true,onClick:closeZoom},'Close photo'),h('img',{src:zoom.url,alt:zoom.label,referrerPolicy:'no-referrer'})));
}
