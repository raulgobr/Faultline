import {ID,MAT as M,part,placed,rot,vec} from '../common.js'
import {FAR_PLANT} from '../greens.js'
import {shaped,turned} from './fort-shapes.js'
import {DEEP,GALV,IVORY,OLIVE,SAND,STONE} from './fort-steel.js'
import {WEST,west} from './west-models.js'

// Loose things in the yards of Fort Calder. Each model stands on y=0 around its
// own origin, masses are in tonnes, `hulls` replace the plain box of a body that
// is mostly air.
const RED=0xb23322,LAMP=0xffefcb,WOOD=0x8a7048,BEAM=0x6f5a3c,LINK=0x5d6663,SACK=0x9c8f6c
const SIDES=[-1,1]
const model=(kind,w,h,d,mass,parts,{detail,hulls,casters}={})=>({kind,s:vec(w,h,d),mass,parts,detail,hulls,casters})
const seen=(a,coverage)=>Object.assign(a,{coverage})
// A model stretched away from its origin: fence panels, boards and blocks come in several lengths.
function stretched(a,x=1,y=1,z=1){
  for(const v of [a.p,a.s])v.set(v.x*x,v.y*y,v.z*z)
  return a
}

export function put(kit,m,x,z,yaw=0,floor=.22){
  const o=kit.prop(m.kind,x,z,m.s,m.parts,rot(0,yaw),m.detail??null,floor),down=vec(0,-m.s.y*.5,0)
  o.mass=m.mass
  if(m.hulls)o.hulls=placed(m.hulls,down)
  if(m.casters)o.casters=placed(m.casters,down)
  return o
}

// ---- the fence ----
// Chain link between five posts, with three strands of wire on arms that lean
// out towards +z. From more than a few steps away the mesh is only a veil, close
// by it is woven of wire and a coil of razor wire lies on the arms.
export function fence(length){
  const k=length/WEST.fortFence[3],steel=stretched(west('fortFence',0,0,0,GALV,M.METAL),k)
  return model('fence',length,2.5,.09,.42,[steel,seen(stretched(west('fortVeil',0,0,0,LINK,M.PLAIN),k),.22)],{casters:[steel]})
}
// A drop arm of six metres on its post, down across the lane towards +x.
export function dropArm(){
  return model('barrier',.5,1.1,.5,.16,[west('fortArm',0,0,0,RED)],{hulls:[part(0,.55,0,.42,1.1,.5),part(2.9,1.02,0,5.6,.16,.08)]})
}
export function block(length=3){
  return model('barrier',.62,.86,length,1.25*length/3,[stretched(west('fortBlock',0,0,0,STONE,M.CONCRETE),1,1,length/3)])
}

// ---- shelter and stores ----
// Filled sacks in four courses along a bow of `turn` radians, open towards -z.
export function sandbags(radius,turn){
  const hulls=[],n=Math.max(3,Math.round(radius*turn/.55)),k=Math.max(1,Math.round(n/3)),wide=radius/2.4
  for(let i=0;i<k;i++){
    const a=((i+.5)/k-.5)*turn
    hulls.push(part(Math.sin(a)*radius,.38,Math.cos(a)*radius-radius,radius*turn/k,.76,.44,0,0,rot(0,a)))
  }
  const w=2*radius*Math.sin(Math.min(turn,Math.PI)/2)
  return model('sandbags',Math.max(.6,w),.78,radius*(1-Math.cos(turn/2))+.5,.26*n,[stretched(west('fortSacks',0,0,0,SACK,M.PLAIN),wide,1,wide)],{hulls})
}
export function crates(rows=2,high=2){
  const parts=[]
  for(let y=0;y<high;y++)for(let i=0;i<rows-(y&1&(rows>2));i++){
    const x=(i-(rows-(y&1&(rows>2))-1)/2)*1.16
    parts.push(west('fortCrate',x,y*.8,0,(i+y)%3===2?SAND:OLIVE,M.WOOD,rot(0,((i*5+y*3)%5-2)*.03+(i+y&1?Math.PI:0))))
  }
  return model('crates',rows*1.16,high*.8,1.54,.16*rows*high,parts)
}
export function drums(n=6){
  const parts=[]
  for(let i=0;i<n;i++)parts.push(west('fortDrum',(i%3-1)*.64,0,(Math.floor(i/3)-.5)*.66,i%4===3?SAND:i%2?DEEP:OLIVE,M.METAL,rot(0,i*2.4)))
  return model('drums',1.92,.88,1.28,.05*n,parts)
}
// Two rows of jerrycans on a pallet.
export const cans=()=>model('crates',2.1,.68,1,.14,[west('fortCans',0,0,0,OLIVE)])
export function container(color,kit,text){
  const w=2.44,h=2.59,l=6.06,parts=[west('fortBox',0,0,0,color)]
  if(text)for(const s of SIDES)parts.push(...placed([kit.sign(text,0,h*.52,w/2+.012,2.5,.42,IVORY)],vec(),turned(s)))
  return model('container',w,h,l,2.4,parts)
}
// The set that keeps the signals on the air when the city is dark.
export const generator=()=>model('generator',1.5,1.9,3.2,1.9,[west('fortGenerator',0,0,0,OLIVE)])
// A net on poles over a parking place of nine metres square.
export function camouflage(){
  const hulls=SIDES.flatMap(u=>SIDES.map(w=>part(u*2.9,1.75,w*2.9,.09,3.5,.09)))
  const parts=[west('fortNetPoles',0,0,0,BEAM,M.WOOD),west('fortNet',0,0,0,0x59603f,M.PLAIN)]
  return model('net',9,3.7,9,.2,parts,{casters:parts,hulls:[...hulls,part(0,3.6,0,5.8,.14,5.8)]})
}
export const tent=()=>model('tent',5,3,8,.24,[west('fortTent',0,0,0,OLIVE,M.PLAIN)],{hulls:[part(0,.75,0,4.9,1.5,7.8),part(0,2,0,3.2,1,8)]})

// ---- parade ground ----
export function flagpole(high,color,mark){
  const parts=[stretched(west('fortPole',0,0,0,IVORY),1,high/12),
    shaped('fortFlag',.08,high-.2,0,color,M.PLAIN,ID,1.15),shaped('fortBadge',.08,high-.2,0,mark,M.PLAIN,ID,1.15)]
  return model('flagpole',.2,high,.2,.21,parts,{casters:parts.slice(0,2)})
}
// A field gun of the last century on a plinth, with its trail to the back (-z).
export function fieldGun(){
  return model('gun',3.2,2.6,5.4,9,[west('fortGun',0,0,0,OLIVE)],{hulls:[part(0,.35,0,3.2,.7,5.4),part(0,1.55,.2,2.3,1.5,1.4),
    {...part(0,2.03,1.6,.24,3,.24),q:rot(Math.PI/2-.14)}]})
}
// A clipped hedge along x, or along z. It is part of the ground, like the
// hedges in the parks of the island.
export function hedge(kit,x,z,length,along=true){
  // The later props of the fort depend on how many numbers are drawn here.
  for(let i=Math.max(2,Math.round(length/1.7));i>0;i--)kit.rng()
  const n=Math.max(2,Math.round(length)),step=length/n
  for(let i=0;i<n;i++){
    const at=(i+.5-n/2)*step
    kit.fixed(part(x+(along?at:0),.72,z+(along?0:at),step,.98,.78,0x51673e,M.GRASS,turned((along?0:1)+i%2*2),'hedgerow',FAR_PLANT))
  }
}
// A covered stand with four steps, facing +z.
export function stand(){
  const hulls=[]
  for(let i=0;i<4;i++)hulls.push(part(0,.2+i*.2,1.6-i*.85,14,.4+i*.4,.85,STONE,M.CONCRETE))
  for(const u of [-6.8,-2.3,2.3,6.8])hulls.push(part(u,2.4,-1.6,.18,4.8,.18,DEEP,M.METAL))
  hulls.push(part(0,4.62,0,15,.12,4.7,0,0,rot(-.12)),part(0,3,-1.75,14,3,.1))
  return model('stand',15,5,4.4,9,[west('fortStand',0,0,0,OLIVE)],{hulls})
}
export const windsock=()=>model('sign',.12,6,.12,.06,[west('fortSock',0,0,0,IVORY,M.PLAIN)])
// A lamp of the fort: a plain post with one head, out over -x like in town.
export function yardLamp(kit,x,z,yaw=0){
  return put(kit,model('lamp',.34,7.4,.34,.17,[west('fortLamp',0,0,0,DEEP),part(-2.35,7.47,0,.8,.04,.26,LAMP,M.GLOW)]),x,z,yaw)
}
export function notice(kit,text,w=3.2,color=OLIVE){
  const parts=[stretched(west('fortNotice',0,0,0,color),w/3.2)]
  for(const s of [0,2])parts.push(...placed([kit.sign(text,0,1.6,.034,w*.88,.42,IVORY)],vec(),turned(s)))
  return model('sign',w,2.1,.12,.09,parts)
}

// ---- the obstacle course, along x ----
const hurdle=(name,w,h,d,mass,color,mat,hulls,kind='hurdle')=>()=>model(kind,w,h,d,mass,[west(name,0,0,0,color,mat)],hulls?{hulls:hulls()}:{})
export const obstacles={
  wall:hurdle('fortScale',.3,2.6,4,.42,WOOD,M.WOOD),
  hurdles:hurdle('fortHurdles',5,.95,4,.2,BEAM,M.WOOD,()=>[-2.4,0,2.4].flatMap(x=>[part(x,.85,0,.2,.2,4),...SIDES.map(s=>part(x,.42,s*1.8,.18,.85,.18))])),
  beam:hurdle('fortBalance',7,1.25,.3,.3,WOOD,M.WOOD,()=>[part(0,1.1,0,7,.26,.26),...[-3,0,3].map(x=>part(x,.5,0,.26,1,.26))]),
  net:hurdle('fortClimb',5,4,4.4,.4,SAND,M.PLAIN,()=>[...SIDES.map(s=>part(s*1.25,2,0,.14,4.35,4.2,0,0,rot(0,0,s*.589))),part(0,3.9,0,.24,.24,4.6)]),
  pipes:hurdle('fortPipes',4.4,1.24,4.3,5,STONE,M.CONCRETE,null,'pipes'),
  tyres:hurdle('fortTyres',5.4,.26,2,.12,0x1a1c1f,M.PLAIN,null,'tyres'),
  bars:hurdle('fortBars',6.2,2.8,1.7,.24,DEEP,M.METAL,()=>[...[-3,0,3].flatMap(x=>SIDES.map(s=>part(x,1.4,s*.8,.14,2.8,.14))),part(0,2.75,0,6.2,.12,1.7)]),
  ropes:hurdle('fortRopes',.4,5.3,6.6,.5,BEAM,M.WOOD,()=>[...SIDES.map(s=>part(0,2.6,s*3,.26,5.2,.26)),part(0,5.2,0,.28,.28,6.6)])
}
