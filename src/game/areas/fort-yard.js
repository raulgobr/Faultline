import {ID,MAT as M,link,part,placed,rot,vec} from '../common.js'
import {shaped,steel,turned} from './fort-shapes.js'
import {DARK,DEEP,GALV,IVORY,OLIVE,SAND,STONE} from './fort-steel.js'

// Loose things in the yards of Fort Calder. Each model stands on y=0 around its
// own origin, masses are in tonnes, `hulls` replace the plain box of a body that
// is mostly air.
const RED=0xb23322,LAMP=0xffefcb,WOOD=0x8a7048,BEAM=0x6f5a3c,LINK=0x5d6663
const X90=rot(Math.PI/2),Z90=rot(0,0,Math.PI/2),SIDES=[-1,1]
const sacks=[0x9c8f6c,0x8d8160,0xa69a78,0x837856]
const model=(kind,w,h,d,mass,parts,{detail,hulls,casters}={})=>({kind,s:vec(w,h,d),mass,parts,detail,hulls,casters})
const seen=(a,coverage)=>Object.assign(a,{coverage})

export function put(kit,m,x,z,yaw=0,floor=.22){
  const o=kit.prop(m.kind,x,z,m.s,m.parts,rot(0,yaw),m.detail??null,floor),down=vec(0,-m.s.y*.5,0)
  o.mass=m.mass
  if(m.hulls)o.hulls=placed(m.hulls,down)
  if(m.casters)o.casters=placed(m.casters,down)
  return o
}

// ---- the fence ----
// Chain link between five posts, with three strands of wire on arms that lean
// out towards +z. From more than a few steps away the mesh is only a veil.
export function fence(length){
  const parts=[seen(part(0,1.18,0,length,2.16,.02,LINK,M.PLAIN),.22)],detail=[],bay=length/5
  for(let i=0;i<5;i++){
    const x=(i-2)*bay
    parts.push(part(x,1.25,0,.09,2.5,.09,GALV,M.METAL,ID,'rod'))
    detail.push(link(vec(x,2.44,0),vec(x,2.86,.36),.05,GALV,M.METAL))
  }
  for(const y of [.14,2.28])parts.push(part(0,y,0,length,.05,.05,GALV,M.METAL))
  for(let i=0;i<3;i++)detail.push(part(0,2.56+i*.135,.11+i*.115,length,.016,.016,0x59605e,M.METAL))
  return model('fence',length,2.5,.09,.42,parts,{detail,casters:parts.slice(1)})
}
// A drop arm of six metres on its post, down across the lane towards +x.
export function dropArm(){
  const parts=[part(0,.55,0,.42,1.1,.5,OLIVE,M.METAL),part(-.55,1.02,0,.5,.42,.34,DARK,M.METAL)]
  for(let i=0;i<8;i++)parts.push(part(.55+i*.68,1.02,0,.68,.16,.07,i%2?RED:IVORY,M.METAL))
  parts.push(part(5.4,.5,0,.07,1,.07,DARK,M.METAL))
  return model('barrier',.5,1.1,.5,.16,parts,{hulls:[part(0,.55,0,.42,1.1,.5),part(2.9,1.02,0,5.6,.16,.08)]})
}
export function block(length=3){
  return model('barrier',.62,.86,length,1.25*length/3,[part(0,.16,0,.62,.32,length,STONE,M.CONCRETE),part(0,.58,0,.3,.56,length,STONE,M.CONCRETE),
    part(0,.4,0,.44,.2,length,STONE,M.CONCRETE)],{detail:[-1,1].map(s=>part(s*.16,.66,0,.02,.16,length*.96,0xd0a13a,M.MARK))})
}

// ---- shelter and stores ----
// Filled sacks in four courses along a bow of `turn` radians, open towards -z.
export function sandbags(radius,turn){
  const parts=[],hulls=[],n=Math.max(3,Math.round(radius*turn/.55)),k=Math.max(1,Math.round(n/3))
  for(let row=0;row<4;row++)for(let i=0;i<n-row%2;i++){
    const a=((i+.5+row%2*.5)/n-.5)*turn,wobble=((row*7+i*5)%6-2.5)*.02,r=radius+wobble
    parts.push(part(Math.sin(a)*r,.1+row*.185,Math.cos(a)*r-radius,.57,.2,.44-row*.03,sacks[(row*3+i*5)%4],M.PLAIN,rot(0,a+wobble*3),'trim'))
  }
  for(let i=0;i<k;i++){
    const a=((i+.5)/k-.5)*turn
    hulls.push(part(Math.sin(a)*radius,.38,Math.cos(a)*radius-radius,radius*turn/k,.76,.44,0,0,rot(0,a)))
  }
  const w=2*radius*Math.sin(Math.min(turn,Math.PI)/2)
  return model('sandbags',Math.max(.6,w),.78,radius*(1-Math.cos(turn/2))+.5,.26*n,parts,{hulls})
}
export function crates(rows=2,high=2){
  const parts=[]
  for(let y=0;y<high;y++)for(let i=0;i<rows-(y&1&(rows>2));i++){
    const x=(i-(rows-(y&1&(rows>2))-1)/2)*1.16,q=rot(0,((i*5+y*3)%5-2)*.03),c=(i+y)%3===2?SAND:OLIVE
    parts.push(part(x,.41+y*.8,0,1.08,.7,1.5,c,M.PLAIN,q),part(x,.04+y*.8,0,1,.08,1.4,BEAM,M.WOOD,q),
      ...SIDES.map(s=>part(x+s*.36,.41+y*.8,0,.09,.74,1.54,DEEP,M.PLAIN,q)))
  }
  return model('crates',rows*1.16,high*.8,1.54,.16*rows*high,parts)
}
export function drums(n=6){
  const parts=[]
  for(let i=0;i<n;i++){
    const x=(i%3-1)*.64,z=(Math.floor(i/3)-.5)*.66,c=i%4===3?SAND:i%2?DEEP:OLIVE
    parts.push(part(x,.44,z,.58,.88,.58,c,M.METAL,ID,'drum'),part(x,.3,z,.6,.03,.6,DARK,M.METAL,ID,'drum'),part(x,.6,z,.6,.03,.6,DARK,M.METAL,ID,'drum'))
  }
  return model('drums',1.92,.88,1.28,.05*n,parts)
}
// Two rows of jerrycans on a pallet.
export function cans(){
  const parts=[part(0,.07,0,2.1,.14,1,BEAM,M.WOOD)]
  for(let i=0;i<10;i++){
    const x=(i%5-2)*.4,z=i<5?-.24:.24
    parts.push(part(x,.38,z,.34,.47,.16,i%4===1?SAND:OLIVE,M.METAL,rot(0,(i%3-1)*.05),'trim'),part(x,.65,z,.2,.06,.05,DEEP,M.METAL))
  }
  return model('crates',2.1,.68,1,.14,parts)
}
export function container(color,kit,text){
  const w=2.44,h=2.59,l=6.06,parts=[part(0,h/2,0,w-.12,h-.1,l-.12,color,M.METAL)]
  for(const s of SIDES)parts.push(steel(s*(w/2-.03),h/2,0,l-.2,h-.26,color,M.METAL,turned(s),.07))
  parts.push(steel(0,h/2,-l/2+.03,w-.2,h-.26,color,M.METAL,ID,.07))
  for(const u of SIDES)for(const v of SIDES)parts.push(part(u*(w/2-.07),h/2,v*(l/2-.07),.16,h,.16,color,M.METAL))
  for(const y of [.08,h-.07])for(const s of SIDES)parts.push(part(s*(w/2-.06),y,0,.12,.16,l,color,M.METAL),part(0,y,s*(l/2-.06),w,.16,.12,color,M.METAL))
  const detail=[-.8,-.35,.35,.8].map(u=>part(u,h/2,l/2-.02,.05,h-.3,.05,GALV,M.METAL,ID,'rod'))
  if(text)for(const s of SIDES)parts.push(...placed([kit.sign(text,0,h*.66,w/2+.03,2.5,.42,IVORY)],vec(),turned(s)))
  return model('container',w,h,l,2.4,parts,{detail})
}
// The set that keeps the signals on the air when the city is dark.
export function generator(){
  const parts=[part(0,.16,0,1.5,.2,3.2,DARK,M.METAL),part(0,1,0,1.44,1.5,3.1,OLIVE,M.METAL),part(0,1.79,0,1.5,.1,3.2,DEEP,M.METAL),
    part(.4,2.15,-1,.14,.7,.14,DARK,M.METAL,ID,'drum'),part(-.35,1.88,.7,.6,.08,.9,DARK,M.LOUVER)]
  for(const s of SIDES)parts.push(part(s*.73,1.05,.5,.03,.9,1.5,DEEP,M.LOUVER),part(s*.73,1.1,-.95,.03,.6,.7,SAND,M.METAL))
  return model('generator',1.5,1.9,3.2,1.9,parts)
}
// A net on poles over a parking place of nine metres square.
export function camouflage(){
  const poles=[]
  for(const u of SIDES)for(const w of SIDES)poles.push(part(u*2.9,1.75,w*2.9,.09,3.5,.09,BEAM,M.WOOD,ID,'rod'))
  const cloth=[seen(shaped('fortNet',0,0,0,0x59603f,M.PLAIN),.82),seen(shaped('fortNet',0,.03,0,0x776c4a,M.PLAIN,turned(1)),.82),
    seen(shaped('fortNet',0,.02,0,0x3a4230,M.PLAIN,turned(2)),.82)]
  return model('net',9,3.7,9,.2,[...poles,...cloth],{casters:[...poles,cloth[0]],hulls:[...poles,part(0,3.6,0,5.8,.14,5.8)]})
}
export function tent(){
  const parts=[part(0,.75,0,4.9,1.5,7.8,OLIVE,M.PLAIN),part(0,2.25,0,5.5,1.5,8.2,DEEP,M.PLAIN,ID,'fortPrism'),part(0,1,3.92,1.7,2,.05,0x24271c,M.PLAIN),
    ...SIDES.map(s=>part(s*1.05,1,3.99,.42,2,.06,SAND,M.PLAIN)),part(0,3.02,0,.12,.1,8.3,SAND,M.PLAIN)]
  const detail=[]
  for(const s of SIDES)for(const z of [-3.6,-1.2,1.2,3.6])detail.push(link(vec(s*2.72,1.55,z),vec(s*3.7,.02,z),.03,SAND,M.PLAIN))
  return model('tent',5,3,8,.24,parts,{detail,hulls:[part(0,.75,0,4.9,1.5,7.8),part(0,2,0,3.2,1,8)]})
}

// ---- parade ground ----
export function flagpole(high,color,mark){
  const parts=[part(0,.2,0,.9,.4,.9,STONE,M.CONCRETE,ID,'drum'),part(0,high/2,0,.13,high,.13,IVORY,M.METAL,ID,'rod'),part(0,high+.08,0,.24,.24,.24,0xc9a24a,M.METAL,ID,'ball'),
    shaped('fortFlag',.08,high-.2,0,color,M.PLAIN,ID,1.15),shaped('fortBadge',.08,high-.2,0,mark,M.PLAIN,ID,1.15)]
  return model('flagpole',.2,high,.2,.21,parts,{casters:parts.slice(0,4)})
}
// A field gun of the last century on a plinth, with its trail to the back (-z).
export function fieldGun(){
  const parts=[part(0,.3,0,3,.6,5.2,STONE,M.CONCRETE),part(0,.64,0,3.2,.12,5.4,SAND,M.CONCRETE)],lift=rot(Math.PI/2-.14)
  for(const s of SIDES)parts.push(part(s*.95,1.35,.2,1.34,.5,1.34,0x1c1e20,M.TIRE,Z90,'ring'),part(s*.95,1.35,.2,1.1,.1,1.1,OLIVE,M.METAL,Z90,'drum'),
    link(vec(s*.3,1.3,0),vec(s*.75,.8,-2.4),.16,OLIVE,M.METAL))
  parts.push(part(0,1.35,.2,1.8,.16,.16,DEEP,M.METAL),part(0,1.75,.42,1.9,1.1,.08,OLIVE,M.METAL,rot(-.16)),part(0,2.03,1.35,.24,3.1,.24,DEEP,M.METAL,lift,'barrel'),
    part(0,1.76,-.35,.42,1.2,.42,DEEP,M.METAL,lift,'barrel'),part(0,2.25,2.9,.32,.3,.32,DARK,M.METAL,lift,'barrel'))
  return model('gun',3.2,2.6,5.4,9,parts,{hulls:[part(0,.35,0,3.2,.7,5.4),part(0,1.55,.2,2.3,1.5,1.4),{...part(0,2.03,1.6,.24,3,.24),q:lift}]})
}
// A clipped hedge along x, or along z. It is part of the ground, like the
// hedges in the parks of the island.
export function hedge(kit,x,z,length,along=true){
  const n=Math.max(2,Math.round(length/1.7)),step=length/n,w=step*1.36
  for(let i=0;i<n;i++){
    const at=(i+.5-n/2)*step,seed=.5+kit.rng()*2.2,q=turned(along?0:1).multiply(rot(-1.39,i%2?Math.PI:0,(seed-1.6)*.14))
    kit.fixed(part(x+(along?at:0),.36,z+(along?0:at),w,.84+seed*.12,.92/w,i%3?0x51673e:0x6d7a40,M.TREE,q,'leaf',seed))
  }
}
// A covered stand with four steps, facing +z.
export function stand(){
  const parts=[],hulls=[]
  for(let i=0;i<4;i++){
    const a=part(0,.2+i*.2,1.6-i*.85,14,.4+i*.4,.85,STONE,M.CONCRETE)
    parts.push(a,part(0,.43+i*.4,1.6-i*.85,14,.06,.8,WOOD,M.WOOD))
    hulls.push(a)
  }
  for(const u of [-6.8,-2.3,2.3,6.8]){parts.push(part(u,2.4,-1.6,.18,4.8,.18,DEEP,M.METAL));hulls.push(part(u,2.4,-1.6,.18,4.8,.18))}
  parts.push(steel(0,4.62,0,15,4.7,OLIVE,M.METAL,rot(Math.PI/2-.12),.08),part(0,4.9,2.3,15,.3,.1,SAND,M.METAL),steel(0,3,-1.75,14,3,SAND,M.METAL,ID,.08))
  hulls.push(part(0,4.62,0,15,.12,4.7,0,0,rot(-.12)),part(0,3,-1.75,14,3,.1))
  return model('stand',15,5,4.4,9,parts,{hulls})
}
export function windsock(){
  const parts=[part(0,3,0,.1,6,.1,IVORY,M.METAL,ID,'rod')],q=rot(0,.5,-Math.PI/2+.16)
  for(let i=0;i<5;i++){
    const at=vec(0,.35+i*.5,0).applyQuaternion(q)
    parts.push(part(at.x,5.9+at.y,at.z,.62-i*.07,.5,.62-i*.07,i%2?IVORY:0xe2641f,M.PLAIN,q,'drum'))
  }
  return model('sign',.12,6,.12,.06,parts)
}
// A lamp of the fort: a plain post with one head, out over -x like in town.
export function yardLamp(kit,x,z,yaw=0){
  const parts=[part(0,3.6,0,.17,7.2,.17,DEEP,M.METAL,ID,'drum'),part(0,.3,0,.34,.6,.34,STONE,M.CONCRETE,ID,'drum'),link(vec(0,7.1,0),vec(-1.8,7.55,0),.09,DEEP,M.METAL),
    part(-2.3,7.55,0,1.1,.14,.36,DARK,M.METAL,ID,'trim'),part(-2.35,7.47,0,.8,.04,.26,LAMP,M.GLOW)]
  return put(kit,model('lamp',.34,7.4,.34,.17,parts),x,z,yaw)
}
export function notice(kit,text,w=3.2,color=OLIVE){
  const parts=[-1,1].map(s=>part(s*(w/2-.2),1,0,.1,2,.1,DEEP,M.METAL))
  parts.push(part(0,1.6,0,w,.9,.08,color,M.METAL),part(0,2.08,0,w+.06,.06,.12,SAND,M.METAL))
  for(const s of [0,2])parts.push(...placed([kit.sign(text,0,1.6,.055,w*.88,.42,IVORY)],vec(),turned(s)))
  return model('sign',w,2.1,.12,.09,parts)
}

// ---- the obstacle course, along x ----
export const obstacles={
  wall:()=>model('hurdle',.3,2.6,4,.42,[part(0,1.3,0,.16,2.6,4,WOOD,M.WOOD),...SIDES.map(s=>part(0,1.4,s*2.05,.24,2.8,.24,BEAM,M.WOOD))]),
  hurdles:()=>{
    const parts=[]
    for(const x of [-2.4,0,2.4])parts.push(part(x,.85,0,.2,.2,4,BEAM,M.WOOD,ID),...SIDES.map(s=>part(x,.42,s*1.8,.18,.85,.18,BEAM,M.WOOD)))
    return model('hurdle',5,.95,4,.2,parts,{hulls:parts.map(a=>({...a}))})
  },
  beam:()=>{
    const parts=[part(0,1.1,0,7,.26,.26,WOOD,M.WOOD),...[-3,0,3].map(x=>part(x,.5,0,.26,1,.26,BEAM,M.WOOD))]
    return model('hurdle',7,1.25,.3,.3,parts,{hulls:parts.map(a=>({...a}))})
  },
  net:()=>{
    const parts=[],lean=.62
    for(const s of SIDES){
      for(const z of [-2,2])parts.push(part(s*1.25,2,z,.2,4.35,.2,BEAM,M.WOOD,rot(0,0,s*lean*.95)))
      for(let i=1;i<9;i++)parts.push(part(s*(2.6-i*.3),i*.44,0,.05,.05,4,SAND,M.PLAIN))
      for(let i=0;i<7;i++)parts.push(part(s*1.25,2,(i-3)*.6,.04,4.2,.04,SAND,M.PLAIN,rot(0,0,s*lean*.95)))
    }
    parts.push(part(0,3.9,0,.24,.24,4.6,BEAM,M.WOOD))
    return model('hurdle',5,4,4.4,.4,parts,{hulls:[...SIDES.map(s=>part(s*1.25,2,0,.14,4.35,4.2,0,0,rot(0,0,s*lean*.95))),part(0,3.9,0,.24,.24,4.6)]})
  },
  pipes:()=>{
    const parts=[-1.5,0,1.5].flatMap(z=>[part(0,.62,z,1.24,4.4,1.24,STONE,M.CONCRETE,Z90,'barrel'),...SIDES.map(s=>part(s*2.21,.62,z,1,.02,1,0x14171a,M.PLAIN,Z90,'barrel'))])
    return model('pipes',4.4,1.24,4.3,5,parts)
  },
  tyres:()=>{
    const parts=[]
    for(let i=0;i<12;i++)parts.push(part((i%6-2.5)*.86,.13,(i<6?-.45:.45)+(i%2)*.12,.92,.9,.92,0x1a1c1f,M.PLAIN,X90,'ring'),part((i%6-2.5)*.86,.13,(i<6?-.45:.45)+(i%2)*.12,.96,.2,.96,0x1a1c1f,M.TIRE,ID,'ring'))
    return model('tyres',5.4,.26,2,.12,parts)
  },
  bars:()=>{
    const parts=[]
    for(const x of [-3,0,3])for(const s of SIDES)parts.push(part(x,1.4,s*.8,.14,2.8,.14,DEEP,M.METAL,ID,'rod'))
    for(const s of SIDES)parts.push(part(0,2.75,s*.8,6.2,.1,.1,DEEP,M.METAL))
    for(let i=0;i<13;i++)parts.push(part((i-6)*.48,2.75,0,.05,.05,1.6,GALV,M.METAL))
    return model('hurdle',6.2,2.8,1.7,.24,parts,{hulls:[...parts.slice(0,6).map(a=>({...a})),part(0,2.75,0,6.2,.12,1.7)]})
  },
  ropes:()=>{
    const parts=[...SIDES.map(s=>part(0,2.6,s*3,.26,5.2,.26,BEAM,M.WOOD)),part(0,5.2,0,.28,.28,6.6,BEAM,M.WOOD)]
    for(let i=0;i<4;i++)parts.push(part(0,2.9,(i-1.5)*1.3,.06,4.4,.06,0xb9a67a,M.PLAIN,ID,'rod'))
    return model('hurdle',.4,5.3,6.6,.5,parts,{hulls:parts.slice(0,3).map(a=>({...a}))})
  }
}
