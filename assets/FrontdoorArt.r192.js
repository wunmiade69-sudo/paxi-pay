import {r as React} from './index-BGTc4pIb.r192.js';
const h=React.createElement;
export default function Art({kind='secure'}) {
 const svg=h('svg',{viewBox:'0 0 340 290',fill:'none','aria-hidden':true},
 h('defs',null,h('linearGradient',{id:'paxi-card',x1:45,y1:55,x2:280,y2:228,gradientUnits:'userSpaceOnUse'},h('stop',{stopColor:'#174bce'}),h('stop',{offset:1,stopColor:'#071e50'}))),
 h('circle',{cx:170,cy:145,r:123,stroke:'#d7e4ff',strokeDasharray:'4 8'}),h('circle',{cx:170,cy:145,r:94,fill:'#e9f0ff'}),
 h('g',{transform:'rotate(-7 170 145)'},h('rect',{x:42,y:63,width:252,height:166,rx:24,fill:'url(#paxi-card)'}),h('circle',{cx:268,cy:78,r:69,fill:'#719dff',fillOpacity:'.12'}),
 h('text',{x:65,y:96,fill:'white',fontSize:15,fontWeight:700,fontFamily:'system-ui'},'PAXI Pay'),h('rect',{x:65,y:130,width:29,height:23,rx:6,fill:'#a8c7ff'}),h('path',{d:'M65 141h29M79 130v23',stroke:'#537cbf'}),
 h('circle',{cx:73,cy:185,r:3,fill:'#dbe7ff'}),h('circle',{cx:85,cy:185,r:3,fill:'#dbe7ff'}),h('circle',{cx:97,cy:185,r:3,fill:'#dbe7ff'}),h('circle',{cx:109,cy:185,r:3,fill:'#dbe7ff'}),h('rect',{x:206,y:176,width:60,height:8,rx:4,fill:'#a8c7ff'})),
 h('g',null,h('rect',{x:137,y:196,width:181,height:61,rx:18,fill:'white',stroke:'#dce5f5'}),h('circle',{cx:167,cy:226,r:17,fill:'#e5f6ef'}),h('path',{d:'m160 226 5 5 10-11',stroke:'#137e59',strokeWidth:3,strokeLinecap:'round',strokeLinejoin:'round'}),h('text',{x:193,y:222,fill:'#102548',fontSize:12,fontWeight:700,fontFamily:'system-ui'},kind==='save'?'Your next goal':kind==='pay'?'Everyday payments':'You are in control'),h('text',{x:193,y:239,fill:'#66758c',fontSize:10,fontFamily:'system-ui'},kind==='save'?'One step at a time':kind==='pay'?'All in one place':'Review. Authorize. Track.')),
 h('g',null,h('circle',{cx:275,cy:62,r:30,fill:'#c9e8a0',stroke:'white',strokeWidth:6}),h('path',{d:kind==='save'?'M265 69h5V58h5v11h5V53h5v16':kind==='pay'?'M263 60h24m-7-7 7 7-7 7m7 8h-24m7-7-7 7 7 7':'M275 46l13 5v10c0 10-13 17-13 17s-13-7-13-17V51l13-5zm-6 15 4 4 8-9',stroke:'#173c25',strokeWidth:2.5,strokeLinecap:'round',strokeLinejoin:'round'})));
 return h('div',{className:'paxi-hero-art'},svg);
}
