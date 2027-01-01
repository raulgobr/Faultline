import {FINISH as F} from '../../src/game/finishes.js'
import {Mesh} from '../../src/game/automotive-mesh.js'
import {RIGS} from '../../src/game/livestock-kinds.js'
import {tubeMesh} from './kit.mjs'
import {Flesh,bone,egg,lumps,skin,told} from './livestock-flesh.mjs'

// What all animals have in common: joints as places in the standing animal, legs
// between them, feet, and the pieces that their skin is cut into.
// paint() returns two numbers for every corner, which src/render/materials/coats.js
// reads: above zero in the first one lies the second coat; the second one is 1 for
// bare skin and -1 for the colour of legs and mane.
export const sum=(...all)=>[0,1,2].map(k=>all.reduce((n,a)=>n+a[k],0))
export function jointsOf(kind){
  const r=RIGS[kind],leg=l=>{const at=sum(r.body,l.at),knee=sum(at,l.knee);return {at,knee,heel:sum(knee,l.heel),foot:l.foot}}
  return {rig:r,body:r.body,neck:sum(r.body,r.neck),head:sum(r.body,r.neck,r.head),tail:r.tail&&sum(r.body,r.tail),
    tuft:r.tail&&sum(r.body,r.tail,r.tuft),fore:leg(r.fore),hind:r.hind&&leg(r.hind)}
}
// One rigid piece: near and far mesh, both around the joint that carries it.
//   near: [[finish,mesh],...] with every detail     far: one plain mesh
export function piece(name,flesh,{at=[0,0,0],cell,near,far,extras=[],extrasFar=[],hide=F.FUR,...paint}){
  const home=mesh=>mesh.moved(-at[0],-at[1],-at[2])
  return {name,near:[[hide,home(skin(flesh,{cell,goal:near,...paint}))],...extras.map(([f,m])=>[f,home(m)])],
    far:[[hide,home(skin(flesh,{cell:cell*1.5,goal:far,...paint,inside:null}))],...extrasFar.map(([f,m])=>[f,home(m)])]}
}
// Upper leg, lower leg: bones with a knuckle where they meet and a sinew behind.
export function upperLeg(a,b,ra,rb,{flat=.8,calf=0,knuckle=1}={}){
  const mid=a.map((v,i)=>v+(b[i]-v)*.4)
  return [bone(a,b,ra,rb,{flat,k:rb*.8}),egg(b,[rb*1.06*knuckle,rb*1.2*knuckle,rb*1.12*knuckle],{k:rb*.8}),
    ...calf?[bone([mid[0],mid[1],mid[2]+ra*.5],[b[0],b[1]+rb*.6,b[2]+rb*.75],ra*calf,rb*.5,{flat,k:rb})]:[]]
}
export function lowerLeg(a,b,ra,rb,{flat=.85,sinew=.5,heel=1.28}={}){
  return [bone(a,b,ra,rb,{flat,k:rb*.6}),bone([a[0],a[1]-ra,a[2]+ra*.75],[b[0],b[1]+rb,b[2]+rb*.7],ra*sinew,rb*sinew,{flat,k:rb*.8}),
    egg(a,[ra*1.12,ra*1.25,ra*1.2],{k:ra*.7}),egg([b[0],b[1],b[2]+rb*.15],[rb*heel,rb*1.2,rb*heel],{k:rb*.7})]
}
// A hoof below a heel at the origin: one piece, or two claws. `high` is the height of the heel.
export function hoof(high,r,{claws=2,cell=.01,near=150}={}){
  const mesh=new Mesh()
  for(const side of claws===2?[-1,1]:[0]){
    const x=side*r*.52,wide=claws===2?r*.62:r
    // The widest place of the cone lies below the ground, so the wall slopes to the sole.
    const f=new Flesh([bone([x,-high+r*1.05,-r*.22],[x*1.15,-high-r*.45,-r*.86],wide*.72,wide*1.28,{k:r*.2}),
      bone([x,-high+r*.62,r*.25],[x*1.1,-high-r*.3,r*.05],wide*.72,wide*1.02,{k:r*.2})],[])
    mesh.add(skin(levelled(f,-high),{cell,goal:near}))
  }
  return told(mesh,0,0)
}
// Nothing below the ground: the sole is flat.
export const levelled=(flesh,y0)=>{
  const at=flesh.at.bind(flesh)
  flesh.at=(x,y,z)=>Math.max(at(x,y,z),y0-y)
  return flesh
}
// Four toes with claws in front of a heel at the origin.
export function paw(high,r,{cell=.005,near=260,far=30,paint}={}){
  const toes=[-1.05,-.36,.36,1.05].flatMap(k=>[egg([k*r*.62,-high+r*.48,-r*(1.45-.22*Math.abs(k))],[r*.34,r*.46,r*.62],{k:r*.12})])
  const f=levelled(new Flesh([bone([0,0,0],[0,-high+r*.75,-r*.5],r*.72,r*.8,{k:r*.4}),egg([0,-high+r*.55,-r*.7],[r*.88,r*.58,r*.95],{k:r*.3}),...toes]),-high)
  const nails=new Mesh()
  for(const k of [-1.05,-.36,.36,1.05])nails.add(skin(new Flesh([bone([k*r*.62,-high+r*.42,-r*(1.95-.22*Math.abs(k))],[k*r*.64,-high+r*.12,-r*(2.3-.22*Math.abs(k))],r*.11,r*.04)]),{cell:r*.09,goal:20}))
  return {name:'foot',near:[[F.FUR,skin(f,{cell,goal:near,paint})],[F.HORN,told(nails,0,0)]],far:[[F.FUR,skin(f,{cell:cell*1.6,goal:far,paint})]]}
}
// Locks of long hair: tapered strands from a line of roots, a little out of step.
export function locks(roots,{down,r=.02,tip=.4,waves=2,spread=.01}){
  return roots.map((p,i)=>{
    const l=down(i/(roots.length-1||1),i),j=lumps(i*1.7,3.1,.4)*spread,m=[p[0]+l[0]*.5+j,p[1]+l[1]*.5,p[2]+l[2]*.5+j*waves],e=[p[0]+l[0],p[1]+l[1],p[2]+l[2]-j*waves]
    return [bone(p,m,r,r*.85,{k:r*.5}),bone(m,e,r*.85,r*tip,{k:r*.5})]
  })
}
// A band around a bone from a to b, a share `t` along it. `r` is half its width.
export function ringOf(a,b,t,r,thick,{flat=1,tall=.32,tilt=0}={}){
  const d=b.map((v,i)=>v-a[i]),l=Math.hypot(...d),up=[0,-d[2]/l,d[1]/l],c=a.map((v,i)=>v+d[i]*t)
  return tubeMesh(Array.from({length:26},(_,i)=>{
    const w=i/26*Math.PI*2,x=Math.sin(w)*r*flat,y=Math.cos(w)*r
    return [c[0]+x,c[1]+up[1]*y,c[2]+up[2]*y+tilt*y]
  }),thick,{n:8,closed:true,flat:tall,normal:up})
}
export {F,Flesh,Mesh,RIGS,skin,told,lumps}
