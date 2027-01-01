import {ID,MAT as M,link,part,placed,rot,vec} from './common.js'
import {beam} from './steelwork-parts.js'
import {model,PYLON} from './areas/power-shapes.js'
import {galvanised,insulator} from './areas/power-yard.js'
import {groundAt} from './world.js'

// A line through the open country, as structures know it: small pylons of three pieces
// each, and seven wires from one to the next. A span falls with either of its two pylons.
// Stillwater Dam has one over the ridge, and one goes through the wood in the north.
const SIZE=.58
const SAG=1400                  // the larger, the tighter the wires
const arms=PYLON.arms.flatMap(([y,long])=>[-1,1].map(s=>vec(s*long,y-PYLON.string,0)))
const scaled=a=>({...a,p:a.p.clone().multiplyScalar(SIZE),s:a.s.clone().multiplyScalar(SIZE)})

function yawOf(at,i){
  const [ax,az]=at[Math.max(0,i-1)],[bx,bz]=at[Math.min(at.length-1,i+1)]
  return Math.atan2(bx-ax,bz-az)
}
// Where the seven wires hang on a pylon.
const tipsOf=(at,i)=>[...arms,vec(0,PYLON.peak,0)].map(p=>p.clone().multiplyScalar(SIZE)
  .applyQuaternion(rot(0,yawOf(at,i))).add(vec(at[i][0],groundAt(...at[i]),at[i][1])))
function wires(from,to,thick=.06){
  const parts=[]
  from.forEach((a,k)=>{
    const b=to[k],n=7,sag=a.distanceTo(b)**2/SAG
    const on=t=>a.clone().lerp(b,t).setY(a.y+(b.y-a.y)*t-4*sag*t*(1-t))
    for(let i=0;i<n;i++)parts.push(link(on(i/n),on((i+1)/n),thick,0x33393c,M.METAL,'rod'))
  })
  return parts
}
function span(id,parts,a,b,on,[ox,oz]){
  const origin=vec(ox,0,oz)
  return {id,parts:placed(parts,origin.clone().negate()),hulls:beam(a.clone().sub(origin),b.clone().sub(origin),.2).hulls,
    mass:.5,hp:14,on,needs:on.length,joint:0,brittle:false}
}
function pylon(at,i){
  const [ox,oz]=at[0],[x,z]=at[i],p=vec(x-ox,groundAt(x,z)-.3,z-oz),q=rot(0,yawOf(at,i)),set=parts=>placed(parts.map(scaled),p,q)
  const {foot}=PYLON,strings=PYLON.arms.flatMap(([y,long])=>[-1,1].map(s=>insulator(s*long,y+.1-PYLON.string,0,PYLON.string,0x9fb0ab,ID,1.6)))
  const blocks=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([a,b])=>part(a*foot,.2,b*foot,1.6,1.4,1.6,0xa9a498,M.CONCRETE))
  const box=(y0,y1,w)=>({p:p.clone().setY(p.y+(y0+y1)/2*SIZE),s:vec(w,(y1-y0)*SIZE,w),q})
  return [{id:'foot'+i,parts:set([model('pylonFoot',galvanised),...blocks]),hulls:[box(0,16,3)],mass:4,hp:40},
    {id:'waist'+i,parts:set([model('pylonWaist',galvanised)]),hulls:[box(16,30,1.7)],mass:2.4,hp:32,on:['foot'+i]},
    {id:'head'+i,parts:set([model('pylonHead',galvanised),...strings]),hulls:[box(30,45,1.2),{p:p.clone().setY(p.y+36*SIZE),s:vec(8,1,.6),q}],
      mass:2.4,hp:30,on:['waist'+i]}]
}
// `at` are the places of the pylons, `low` the six points that the wires come down to
// before the first one.
export function pylonLine({name,role,area,at,low=null}){
  const members=at.flatMap((_,i)=>{
    if(!i)return pylon(at,i)
    const from=tipsOf(at,i-1),to=tipsOf(at,i)
    return [...pylon(at,i),span('span'+i,wires(from,to),from[2],to[2],['head'+(i-1),'head'+i],at[0])]
  })
  const top=tipsOf(at,0)
  if(low)members.push(span('drop',wires(top.slice(0,6),low,.05),top[2],low[2],['head0'],at[0]))
  return {name,category:'mast',role,area,x:at[0][0],y:0,z:at[0][1],yaw:0,members}
}
