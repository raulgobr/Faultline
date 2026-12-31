import {ID,MAT as M,TAU,part,placed,rot,vec} from '../common.js'
import {CLAY,SLATE} from './oldtown-roofs.js'
import {model} from './east-models.js'
import {plastered,wallOf} from './oldtown-houses.js'

// Rows of small gabled houses where people pass close by, one structure per row.
// Four walls carry the loft, the loft carries roof and chimney: with two walls
// left a house still stands, with one it falls. What is `fine` is not drawn
// from far away.
const FACADE=M.FACADE+2,quarter=TAU/4,socle=0x8b8274,WIDE=8.3,FACE=.15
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
// The front of a house `w` wide, its door to the `hand` side of the middle. One
// model holds the door and the windows beside it, another the storey above. The
// shader has windows at an eighth and three eighths of the width.
export function frontage(w,h,paint,suite,hand){
  const fit=(name,color,more)=>model(name,color,M.PLAIN,{at:vec(more?.x??0,0,FACE),sx:w/WIDE}),x=hand*w/8
  const out=[wall(w,h,paint.color,suite),model('socle',socle,M.CONCRETE,{at:vec(0,0,FACE+.02),sx:w/WIDE}),
    fit(hand>0?'houseDoorR':'houseDoorL',paint.door,{x}),fine(x,2.82,.3,1.06,.44,.05,0xffd08a,M.GLOW)]
  if(h>5)out.push(fit('houseUpper',paint.door))
  return out
}
// Corner stones, the left ones with the rain pipe beside them.
export const corner=(x,h,color,pipe,z=.05)=>model((pipe?'quoinsPipe':'quoins')+(h>5?2:1),color,M.CONCRETE,{at:vec(x,0,z)})
const front=(w,h,paint,suite,hand)=>[...frontage(w,h,paint,suite,hand),...[-1,1].map(s=>corner(s*(w/2-.14),h,paint.trim,s<0))]
const flank=(w,h,paint,suite)=>[wall(w,h,paint.color,suite),part(0,.52,.03,w,1.04,.36,socle,M.CONCRETE)]

// The gable of a wall that is `w` wide with its face at z. `s` tells which way it looks.
export const gable=(s,w,z,y,rise,color,timber=false)=>model(timber?'timberGable':'smallGable',color,wallOf(color),
  {at:vec(0,y,s*z),q:s>0?ID:rot(0,Math.PI),sx:w/WIDE,sy:rise/3.818})

// The members of house n around its own middle. It looks along +z.
function house(n){
  const paint=paints[n%paints.length],lift=(n*5)%3===1?2:1,w=WIDE,d=7+(n%3)*.5,h=lift*3.9,suite=1+(97+n%16)*36,hand=n&1?1:-1
  const side=(parts,x,z,turn)=>placed(parts,vec(x,0,z),rot(0,turn))
  const members=[
    ['front',side(front(w,h,paint,suite,hand),0,d/2-.15,0),[hull(0,h/2,d/2+.34,w+.02,h,1.27)]],['right',side(flank(d-.6,h,paint,suite+6),w/2-.15,0,quarter)],
    ['back',side(flank(w,h,paint,suite+12),0,-d/2+.15,Math.PI)],['left',side(flank(d-.6,h,paint,suite+18),-w/2+.15,0,-quarter)]
  ].map(([id,parts,hulls])=>({id,parts,hulls,on:[],mass:lift*7,hp:130*lift,brittle:true}))
  const rise=w*.46,lean=Math.atan2(rise,w/2),slope=Math.hypot(rise,w/2)+.5,framed=plastered(paint.color)&&n%3!==1
  const cx=-hand*w*.2,top=h+rise*.62,tile=(paint.tile>>16)>(paint.tile&255)+40?CLAY:SLATE
  members.push({id:'loft',on:['front','right','back','left'],needs:2,mass:9.4,hp:140,brittle:true,
    hulls:[hull(0,h+rise*.28,0,w,rise*.56,d),hull(0,h+rise*.78,0,w*.46,rise*.44,d),hull(cx,top+.9,-d*.2,.72,2.7,.9)],parts:[part(0,h+.08,0,w+.04,.2,d+.1,paint.trim),
    ...[-1,1].map(s=>gable(s,w,d/2-.02,h,rise,paint.color,framed)),part(cx,top+.9,-d*.2,.72,2.7,.9,0x8a5542,M.BRICK),
    model('stackPot',0x8a5542,M.BRICK,{at:vec(cx,top+2.25,-d*.2),sx:.88,sz:.7})]})
  for(const s of [-1,1])members.push({id:'roof'+s,on:['loft'],mass:2.6,hp:80,
    parts:[part(s*w*.25,h+.2+rise/2,0,slope,.18,d+.7,paint.tile,M.ROOF,rot(0,0,-s*lean),'box',tile),...(s>0?[model('ridgeTiles',paint.tile,M.PLAIN,{at:vec(0,h+rise+.33,0),sz:(d+.7)/10.4})]:[])],
    hulls:[hull(s*w*.25,h+.2+rise/2,0,4.64,4.29,d+.7)]})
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
