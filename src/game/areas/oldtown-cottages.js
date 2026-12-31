import {ID,MAT as M,TAU,part,placed,rot,vec} from '../common.js'
import {CLAY,SLATE} from './oldtown-roofs.js'
import {plastered,wallOf} from './oldtown-houses.js'

// Rows of small gabled houses where people pass close by, one structure per row.
// Four walls carry the loft, the loft carries roof and chimney: with two walls
// left a house still stands, with one it falls. What is `fine` is not drawn
// from far away.
const FACADE=M.FACADE+2,quarter=TAU/4,glass=0x24343d,timber=0x4a3426,socle=0x8b8274,WIDE=8.3,STEPS=8
export const STEP=8.4
export const paints=[
  {color:0xe3c58e,trim:0xf0e6d2,tile:0xa5523a,door:0x2f5d50},{color:0x8f4a37,trim:0xd8c9ac,tile:0x4d5661,door:0x23404f},
  {color:0xd99a80,trim:0xf0e6d2,tile:0x8f4632,door:0x5a2f22},{color:0xc4cfc0,trim:0xf2ecdc,tile:0x4d5661,door:0x8a3428},
  {color:0xe8dfc9,trim:0x8b6a4a,tile:0xa5523a,door:0x31506a},{color:0x7c4534,trim:0xcfc0a4,tile:0x5a4038,door:0xd3a03a},
  {color:0xc8b7a0,trim:0xf0e6d2,tile:0xa5523a,door:0x35564a},{color:0xb9c8cf,trim:0xf2ecdc,tile:0x57463f,door:0x7a2f2a}
]
const fine=(...a)=>Object.assign(part(...a),{fine:true})
const hull=(x,y,z,w,h,d)=>({p:vec(x,y,z),s:vec(w,h,d),q:ID})

// A wall with real windows: the facade shader draws them, and light at night.
function wall(w,h,color,suite){
  return Object.assign(part(0,h/2,0,w,h,.3,color,FACADE,ID,'box',65),{suite})
}
// The shader has windows at an eighth and three eighths of the width. The door
// with its surround takes the place of one of them.
function front(w,h,paint,suite,storeys,hand){
  const x=hand*w/8,out=[wall(w,h,paint.color,suite),part(0,.52,.17,w,1.04,.08,socle,M.CONCRETE),
    part(x,1.78,.21,1.62,3.56,.16,paint.trim),part(x,1.3,.29,1.12,2.44,.08,paint.door),fine(x,2.82,.3,1.06,.44,.05,0xffd08a,M.GLOW),
    part(x,3.3,.62,2,.12,1,paint.tile,M.PLAIN,rot(.2)),fine(x,.32,.5,1.5,.2,.7,0x9a9184,M.CONCRETE)]
  for(const s of [-1,1])out.push(part(s*(w/2-.14),h/2,.05,.3,h,.4,paint.trim))
  for(const s of [-3,-hand,3])out.push(fine(s*w/8,1.1,.26,1.56,.1,.26,paint.trim),fine(s*w/8,3.52,.2,1.6,.18,.14,paint.trim))
  if(storeys>1)out.push(part(0,3.94,.07,w,.18,.42,paint.trim))
  return out
}
const flank=(w,h,paint,suite)=>[wall(w,h,paint.color,suite),part(0,.52,.03,w,1.04,.36,socle,M.CONCRETE)]

// A gable of steps. The boards along its verge hide them.
function gable(s,w,d,h,rise,lean,slope,paint,framed){
  const out=[],z=s*(d/2-.17),face=s*(d/2+.02)
  for(let k=0;k<STEPS;k++)out.push(part(0,h+.16+(k+.5)*rise/STEPS,z,w*(1-(k+.62)/STEPS),rise/STEPS+.01,.3,paint.color,wallOf(paint.color)))
  for(const e of [-1,1])out.push(part(e*w*.25,h+.04+rise/2,s*(d/2+.09),slope,.42,.12,framed?timber:paint.trim,M.PLAIN,rot(0,0,-e*lean)))
  out.push(fine(0,h+rise*.36,face,1.2,1.4,.08,paint.trim),part(0,h+rise*.36,s*(d/2+.07),.92,1.12,.04,glass,M.GLASS))
  if(framed&&s>0){
    out.push(fine(0,h+.3,face,w*.96,.24,.08,timber,M.WOOD),fine(0,h+rise*.62,face,w*.36,.2,.08,timber,M.WOOD))
    for(const e of [-1,1])out.push(fine(e*w*.14,h+rise*.3,face,.2,rise*.55,.08,timber,M.WOOD),
      fine(e*w*.26,h+rise*.2,face,.18,rise*.42,.08,timber,M.WOOD,rot(0,0,-e*.62)))
  }
  return out
}

// The members of house n around its own middle. It looks along +z.
function house(n){
  const paint=paints[n%paints.length],lift=(n*5)%3===1?2:1,w=WIDE,d=7+(n%3)*.5,h=lift*3.9,suite=1+(97+n%16)*36,hand=n&1?1:-1
  const side=(parts,x,z,turn)=>placed(parts,vec(x,0,z),rot(0,turn))
  const members=[
    ['front',side(front(w,h,paint,suite,lift,hand),0,d/2-.15,0)],['right',side(flank(d-.6,h,paint,suite+6),w/2-.15,0,quarter)],
    ['back',side(flank(w,h,paint,suite+12),0,-d/2+.15,Math.PI)],['left',side(flank(d-.6,h,paint,suite+18),-w/2+.15,0,-quarter)]
  ].map(([id,parts])=>({id,parts,on:[],mass:lift*7,hp:130*lift,brittle:true}))
  const rise=w*.46,lean=Math.atan2(rise,w/2),slope=Math.hypot(rise,w/2)+.5,framed=plastered(paint.color)&&n%3!==1
  const cx=-hand*w*.2,top=h+rise*.62,tile=(paint.tile>>16)>(paint.tile&255)+40?CLAY:SLATE
  members.push({id:'loft',on:['front','right','back','left'],needs:2,mass:9.4,hp:140,brittle:true,
    hulls:[hull(0,h+rise*.28,0,w,rise*.56,d),hull(0,h+rise*.78,0,w*.46,rise*.44,d),hull(cx,top+.9,-d*.2,.72,2.7,.9)],parts:[part(0,h+.08,0,w+.04,.2,d+.1,paint.trim),
    ...[-1,1].flatMap(s=>gable(s,w,d,h,rise,lean,slope,paint,framed)),part(cx,top+.9,-d*.2,.72,2.7,.9,0x8a5542,M.BRICK),
    part(cx,top+2.3,-d*.2,.88,.14,1.06,0x55504a,M.CONCRETE),fine(cx,top+2.6,-d*.2,.28,.5,.28,0xa4553a,M.PLAIN,ID,'drum')]})
  for(const s of [-1,1])members.push({id:'roof'+s,on:['loft'],mass:2.6,hp:80,
    parts:[part(s*w*.25,h+.2+rise/2,0,slope,.18,d+.7,paint.tile,M.ROOF,rot(0,0,-s*lean),'box',tile),part(s*.1,h+rise+.3,0,.3,.16,d+.7,paint.tile)]})
  return members
}

// `count` houses side by side around (x,z), the first with number n.
export function cottageRow(kit,x,z,yaw,count,n){
  const members=[]
  for(let i=0;i<count;i++){
    const at=vec((i-(count-1)/2)*STEP,0,0),name=id=>id+i
    for(const m of house(n+i))members.push({...m,id:name(m.id),on:m.on.map(name),parts:placed(m.parts,at),
      hulls:m.hulls?.map(a=>({...a,p:a.p.clone().add(at)}))})
  }
  return kit.structure({name:'OLD HOUSES',category:'structure',x,z,yaw,members})
}
