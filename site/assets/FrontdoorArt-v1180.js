import {r as React} from './index-BGTc4pIb.r192.js';
const h=React.createElement;

/* PAXI-native product preview built from interface components, not SVG artwork. */
export default function Art({kind='secure'}) {
  const services=[['fa-arrow-right-arrow-left','Transfer'],['fa-mobile-screen-button','Airtime'],['fa-wifi','Data'],['fa-lightbulb','Bills']];
  const row=(icon,title,meta,amount)=>h('div',{className:'paxi-preview-activity-row',key:title},h('span',{className:'paxi-preview-activity-icon'},h('i',{className:'fas '+icon,'aria-hidden':true})),h('span',{className:'paxi-preview-activity-copy'},h('strong',null,title),h('small',null,meta)),h('b',null,amount));
  return h('div',{className:'paxi-hero-art paxi-app-preview','aria-hidden':true},
    h('div',{className:'paxi-preview-glow'}),
    h('div',{className:'paxi-preview-device'},
      h('div',{className:'paxi-preview-status'},h('span',null,'9:41'),h('span',null,'●  ◔  ▰')),
      h('div',{className:'paxi-preview-appbar'},h('span',{className:'paxi-preview-brand'},h('span',{className:'paxi-preview-mark'},'P'),'PAXI'),h('span',{className:'paxi-preview-avatar'},'J')),
      h('div',{className:'paxi-preview-greeting'},h('small',null,'GOOD MORNING'),h('strong',null,'Your money, in motion.')),
      h('section',{className:'paxi-preview-balance'},h('div',{className:'paxi-preview-balance-top'},h('span',null,'Total balance'),h('i',{className:'fas fa-eye','aria-hidden':true})),h('strong',null,'₦248,500.00'),h('div',{className:'paxi-preview-account'},'PAXI WALLET  •  •••• 4821'),h('div',{className:'paxi-preview-balance-actions'},h('span',null,h('i',{className:'fas fa-arrow-up-right-from-square'}),' Transfer'),h('span',null,h('i',{className:'fas fa-plus'}),' Add money'))),
      kind==='save'
        ? h('section',{className:'paxi-preview-goal'},h('div',{className:'paxi-preview-section-head'},h('strong',null,'Your savings goal'),h('small',null,'View all')),h('div',{className:'paxi-preview-goal-top'},h('span',{className:'paxi-preview-goal-icon'},h('i',{className:'fas fa-bullseye'})),h('span',null,h('strong',null,'New laptop'),h('small',null,'₦180,000 of ₦300,000'))),h('div',{className:'paxi-preview-progress'},h('span')),h('small',{className:'paxi-preview-footnote'},'60% of your goal reached'))
        : h('section',{className:'paxi-preview-services'},h('div',{className:'paxi-preview-section-head'},h('strong',null,kind==='pay'?'Pay & recharge':'Quick actions'),h('small',null,'See all')),h('div',{className:'paxi-preview-service-grid'},services.map(([icon,label])=>h('span',{className:'paxi-preview-service',key:label},h('i',{className:'fas '+icon}),h('small',null,label))))),
      h('section',{className:'paxi-preview-activity'},h('div',{className:'paxi-preview-section-head'},h('strong',null,'Recent activity'),h('small',null,'History')),row('fa-arrow-down','Money received','Today · 10:24 AM','+₦25,000'),row('fa-mobile-screen-button','Airtime purchase','Yesterday','−₦2,000')),
      h('div',{className:'paxi-preview-bottom'},h('span',null,h('i',{className:'fas fa-house'}),'Home'),h('span',null,h('i',{className:'fas fa-arrow-right-arrow-left'}),'Pay'),h('span',null,h('i',{className:'fas fa-seedling'}),'Grow'),h('span',null,h('i',{className:'fas fa-user'}),'Me'))),
    h('div',{className:'paxi-preview-float'},h('span',{className:'paxi-preview-float-icon'},h('i',{className:kind==='save'?'fas fa-chart-line':kind==='pay'?'fas fa-bolt':'fas fa-shield-halved'})),h('span',null,h('strong',null,kind==='save'?'Save with purpose':kind==='pay'?'Everyday payments':'Security first'),h('small',null,kind==='save'?'Small steps add up':kind==='pay'?'Simple. Clear. Convenient.':'You stay in control'))));
}
