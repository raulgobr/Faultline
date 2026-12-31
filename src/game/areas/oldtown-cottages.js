import {ID,MAT as M,TAU,part,placed,rot,vec} from '../common.js'
import {CLAY,SLATE} from './oldtown-roofs.js'
import {wallOf} from './oldtown-houses.js'

// Small gabled houses along the quiet streets. Four walls carry the loft, the
// loft carries the roof: with two walls left it still stands, with one it falls.
const FACADE=M.FACADE+2,quarter=TAU/4,glass=0x24343d
const paints=[
  {color:0xe3c58e,trim:0xf0e6d2,tile:0xa5523a,door:0x2f5d50},{color:0x8f4a37,trim:0xd8c9ac,tile:0x4d5661,door:0x23404f},
  {color:0xd99a80,trim:0xf0e6d2,tile:0x8f4632,door:0x5a2f22},{color:0xc4cfc0,trim:0xf2ecdc,tile:0x4d5661,door:0x8a3428},
  {color:0xe8dfc9,trim:0x8b6a4a,tile:0xa5523a,door:0x31506a},{color:0x7c4534,trim:0xcfc0a4,tile:0x5a4038,door:0xd3a03a},
  {color:0xc8b7a0,trim:0xf0e6d2,tile:0xa5523a,door:0x35564a},{color:0xb9c8cf,trim:0xf2ecdc,tile:0x57463f,door:0x7a2f2a}
]

// A wall with real windows: the facade shader draws them, and light at night.
function wall(w,h,color,suite,level=1){
  return Object.assign(part(0,h/2,0,w,h,.3,color,FACADE,ID,'box',64+level),{suite})
}
function front(w,h,paint,suite,storeys){
  const out=[wall(w,h,paint.color,suite)]
  const x=w>7?-w*.02:0
  out.push(part(x,1.3,.2,1.5,2.7,.16,paint.trim),part(x,1.22,.27,1.1,2.4,.1,paint.door),part(x,2.1,.33,.7,.4,.03,0xffd08a,M.GLOW),
    part(x,2.82,.55,1.9,.12,.95,paint.tile,M.PLAIN,rot(.2)))
  for(const s of [-1,1])out.push(part(s*(w/2-.14),h/2,.03,.34,h,.4,paint.trim))
  if(storeys>1)out.push(part(0,3.9,.05,w,.16,.42,paint.trim))
  return out
}
const flank=(w,h,paint,suite)=>[wall(w,h,paint.color,suite),part(0,.3,.05,w,.6,.34,0x6b645a,M.CONCRETE)]

// n picks paint and details, `lift` is the number of full storeys.
export function cottage(kit,x,z,yaw,n,{w=8.2,d=7,lift=1,shop=null}={}){
  const paint=paints[n%paints.length],h=lift*3.9,suite=1+(97+n%16)*36
  const side=(parts,px,pz,turn)=>placed(parts,vec(px,0,pz),rot(0,turn))
  const walls=['front','right','back','left'],mass=lift*7
  const members=[
    {id:'front',parts:side(front(w,h,paint,suite,lift),0,d/2-.15,0)},
    {id:'right',parts:side(flank(d-.6,h,paint,suite+6),w/2-.15,0,quarter)},
    {id:'back',parts:side(flank(w,h,paint,suite+12),0,-d/2+.15,Math.PI)},
    {id:'left',parts:side(flank(d-.6,h,paint,suite+18),-w/2+.15,0,-quarter)}
  ].map(m=>({...m,on:[],mass,hp:130*lift}))
  if(shop)members[0].parts.push(part(w*.27,3.05,.45+d/2,3,.62,.12,shop.board),part(w*.27,2.55,.9+d/2,3.1,.08,1.3,shop.board,M.PLAIN,rot(.3)),
    kit.sign(shop.name,w*.27,3.06,.52+d/2,Math.min(2.7,.36*shop.name.length),.4,0xf3e6c8))
  // The gables stand on front and back. Their steps carry a coping.
  const rise=w*.46,lean=Math.atan2(rise,w/2),slope=Math.hypot(rise,w/2)+.5,loft=[part(0,h+.08,0,w+.1,.2,d+.1,paint.trim)]
  for(const s of [-1,1]){
    for(let k=0;k<5;k++)loft.push(part(0,h+.16+(k+.5)*rise/5,s*(d/2-.17),w*(1-(k+.62)/5),rise/5+.01,.3,paint.color,wallOf(paint.color)))
    loft.push(part(0,h+rise*.36,s*(d/2+.01),1.2,1.4,.08,paint.trim),part(0,h+rise*.36,s*(d/2+.06),.92,1.12,.04,glass,M.GLASS))
  }
  members.push({id:'loft',parts:loft,on:walls,needs:2,mass:8,hp:140})
  const tile=(paint.tile>>16)>(paint.tile&255)+40?CLAY:SLATE
  for(const s of [-1,1])members.push({id:'roof'+s,on:['loft'],mass:2.6,hp:80,
    parts:[part(s*w*.25,h+.2+rise/2,0,slope,.18,d+.7,paint.tile,M.ROOF,rot(0,0,-s*lean),'box',tile),part(s*.1,h+rise+.3,0,.3,.16,d+.7,paint.tile)]})
  const cx=(n&1?1:-1)*w*.2
  members.push({id:'stack',on:['loft'],mass:1.4,hp:60,parts:[part(cx,h+rise*.62+.9,-d*.2,.72,2.7,.9,0x7d4433,M.BRICK),part(cx,h+rise*.62+2.3,-d*.2,.88,.14,1.06,0x55504a,M.CONCRETE),
    part(cx,h+rise*.62+2.6,-d*.2,.28,.5,.28,0xa4553a,M.PLAIN,ID,'drum')]})
  return kit.structure({name:'TOWN HOUSE',category:'structure',x,z,yaw,members})
}
