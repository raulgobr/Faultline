import {vec,rot,part,link,placed,quat,ID,TAU,MAT as M} from '../common.js'
import {fine} from './hills-carpentry.js'
import {surface} from './hills-grounds.js'
import {FLOOR,STRAW,WHITE,WOOD,ZINC,CONCRETE,box,bales} from './goldfield-parts.js'

// What stands and lies around the farms: verges, tracks, fences with their gates,
// troughs, bales, the orchard. Whatever stands is a prop, and a tractor takes it along.
export const TRACK=0x9a8566,GRASS=0x6f8148,MEADOW=0x7d9150,SOIL=0x6a5238,GRAVEL=0xa59a84
export const put=(kit,kind,x,z,size,parts,mass,{turn=0,detail=null,hulls=null,floor=.24}={})=>{
  const o=kit.prop(kind,x,z,size,parts,rot(0,turn),detail,floor)
  o.mass=mass
  if(hulls)o.hulls=hulls.map(h=>({...h,p:h.p.clone().setY(h.p.y-size.y/2)}))
  return o
}
// A track of two ruts with grass between them, along x or z.
export function track(kit,x0,z0,x1,z1,{ruts=true,wide=3.6,color=TRACK}={}){
  const along=Math.abs(x1-x0)>Math.abs(z1-z0),x=(x0+x1)/2,z=(z0+z1)/2,l=along?Math.abs(x1-x0):Math.abs(z1-z0)
  if(!ruts)return gravel(kit,x,z,along?l:wide,along?wide:l,color)
  surface(kit,x,z,along?l:wide,along?wide:l,GRASS,M.GRASS,.262)
  for(const s of [-1,1])surface(kit,along?x:x+s*wide*.28,along?z+s*wide*.28:z,along?l:wide*.26,along?wide*.26:l,color,M.CONCRETE,.27)
}
// Yards lie five centimetres above the grass, or the two would flicker from afar. On those
// that are not paved, pebbles, straw and weeds lie in tiles of some ten metres.
export function gravel(kit,x,z,w,d,color=GRAVEL){
  surface(kit,x,z,w,d,color,M.CONCRETE,.3,.07)
  if(color===CONCRETE)return
  const nx=Math.max(1,Math.round(w/10)),nz=Math.max(1,Math.round(d/10)),a=w/nx,b=d/nz
  for(let i=0;i<nx;i++)for(let k=0;k<nz;k++){
    const turn=Math.abs(Math.round(x+z*3+i*7+k*13))%4,across=turn%2
    kit.fixed(part(x+(i+.5)*a-w/2,.35,z+(k+.5)*b-d/2,across?b:a,.2,across?a:b,STRAW,M.PLAIN,rot(0,turn*TAU/4),'farmGround'))
  }
}
// The pavement of the city would be out of place here: grass runs up to the road, and
// gravel lies where a drive leaves it. `drives` are [from, to] along the street.
export function verge(kit,{x=null,z=null,from,to,wide=4.08,drives=[],color=GRASS}){
  const lay=(a,b,c,mat,top)=>{if(b-a>.1)surface(kit,x??(a+b)/2,z??(a+b)/2,x===null?b-a:wide,x===null?wide:b-a,c,mat,top,top>.29?.09:.03)}
  let start=from
  for(const [a,b] of [...drives].sort((p,q)=>p[0]-q[0])){
    lay(start,a,color,M.GRASS,.262)
    lay(a,b,GRAVEL,M.CONCRETE,.3)
    start=b
  }
  lay(start,to,color,M.GRASS,.262)
}

// ---- fences ----
const KIND={rail:{shape:'farmRail',w:3,h:1.35,color:WHITE,mat:M.WOOD,mass:.028},wire:{shape:'farmWire',w:4,h:1.25,color:WOOD,mat:M.WOOD,mass:.01}}
// A straight run in panels of some twelve metres, each panel one prop.
export function fence(kit,x0,z0,x1,z1,kind='rail',color=null){
  const k=KIND[kind],dx=x1-x0,dz=z1-z0,long=Math.hypot(dx,dz),turn=Math.atan2(-dz,dx),pieces=Math.max(1,Math.round(long/12))
  for(let i=0;i<pieces;i++){
    const l=long/pieces,n=Math.max(1,Math.round(l/k.w)),s=l/n,t=(i+.5)/pieces
    const parts=Array.from({length:n},(_,j)=>part((j+.5)*s-l/2,k.h/2,0,s,k.h,.2,color??k.color,k.mat,ID,k.shape))
    put(kit,'fence',x0+dx*t,z0+dz*t,vec(l-.06,k.h,.12),parts,k.mass*l,{turn})
  }
}
export function gate(kit,x,z,turn=0,open=1.2,w=4){
  const q=rot(0,open),at=vec(-w/2+Math.cos(open)*w/2,.65,-Math.sin(open)*w/2)
  put(kit,'gate',x,z,vec(w,1.3,.16),[part(at.x,at.y,at.z,w,1.3,.2,ZINC,M.METAL,q,'farmGate')],.09,
    {turn,hulls:[{p:at,s:vec(w,1.3,.12),q}]})
}
// A field with a fence around it. `gates` are [side, offset] with side n, e, s or w.
export function paddock(kit,x0,z0,x1,z1,{kind='rail',gates=[],color=null}={}){
  const sides={n:[x0,z0,x1,z0],s:[x0,z1,x1,z1],w:[x0,z0,x0,z1],e:[x1,z0,x1,z1]}
  for(const [name,[ax,az,bx,bz]] of Object.entries(sides)){
    const along=ax!==bx,holes=gates.filter(g=>g[0]===name).map(g=>g[1]).sort((a,b)=>a-b)
    let start=along?ax:az
    const end=along?bx:bz,run=(a,b)=>{if(b-a>1)along?fence(kit,a,az,b,bz,kind,color):fence(kit,ax,a,bx,b,kind,color)}
    for(const at of holes){
      run(start,at-2.05)
      along?gate(kit,at,az,0,1.1+at%.5):gate(kit,ax,at,TAU/4,1.1+at%.5)
      start=at+2.05
    }
    run(start,end)
  }
}
export function trough(kit,x,z,turn=0){
  put(kit,'trough',x,z,vec(2.4,.64,.8),[part(0,.32,0,2.4,.64,.8,ZINC,M.METAL,ID,'farmTrough')],.22,{turn})
}
export function hens(kit,x,z,turn=0,color=0x8c4a38){
  put(kit,'henhouse',x,z,vec(3,2.6,2.4),[part(0,1.3,.5,3,2.6,3.2,color,M.WOOD,ID,'farmHens')],.42,{turn,hulls:[box(0,1.2,0,2.7,1.4,1.9),box(0,.3,0,2.2,.6,1.9)]})
}

// ---- straw ----
export function stack(kit,x,z,turn=0,rows=[2,1]){
  rows.forEach((n,y)=>{
    for(let i=0;i<n;i++){
      const u=(i-(n-1)/2)*2.5,p=vec(u,0,0).applyQuaternion(rot(0,turn))
      const o=put(kit,'bale',x+p.x,z+p.z,vec(2.4,1.24,2.4),[bales(0,0,0,2.4,1.24,2.4)],.32,{turn,floor:.24+y*1.25})
      o.hay=true
    }
  })
}
export function roundBales(kit,list){
  for(const [x,z,turn=0] of list){
    const o=put(kit,'bale',x,z,vec(1.2,1.5,1.5),[part(0,.75,0,1.2,1.5,1.5,STRAW,M.PLAIN,ID,'farmRound')],.3,{turn,hulls:[{p:vec(0,.75,0),s:vec(1.2,1.4,1.4),q:ID}]})
    o.hay=true
  }
}

// ---- the orchard ----
export function orchard(kit,x0,z0,nx,nz,dx,dz){
  for(let i=0;i<nx;i++)for(let k=0;k<nz;k++){
    const x=x0+i*dx+Math.sin(i*3.1+k)*.35,z=z0+k*dz+Math.cos(i+k*2.7)*.35
    kit.tree(x,z,.52+((i*7+k*3)%5)*.03,'pear')
    if((i+k)%3===0)put(kit,'crate',x+1.7,z+.8,vec(1.1,.7,1.1),[part(0,.33,0,1.1,.66,1.1,WOOD,M.WOOD),part(0,.68,0,.96,.1,.96,(i+k)%2?0xb03a2a:0xc9a63a,M.PLAIN,ID,'rock')],.3,{turn:i})
  }
}

// ---- machines that stand about ----
// What nobody drives is a prop that goes flying in one piece. Their fronts are at -z.
const MACHINES={
  trailer:{shape:'farmTrailer',s:[2.5,2.7,7],mass:5.5,hulls:[box(0,1.75,.3,2.4,1.7,5.4),box(0,.6,1.4,2.2,1.1,2),box(0,.75,-3,.2,.3,1.8)]},
  plough:{shape:'farmPlough',s:[2.2,1.6,4],mass:1.1,hulls:[box(.05,.6,0,1.5,1.1,3.6)]},
  sprayer:{shape:'farmSprayer',s:[2.8,2.7,3.6],mass:2.4,hulls:[box(0,1.4,0,2.3,1.9,2.9),box(0,.45,.35,2.2,.9,1.2)]},
  plane:{shape:'farmPlane',s:[13.6,3.3,8.8],mass:2.1,hulls:[box(0,1.7,.2,1.1,1.4,8),box(0,1.35,-.65,13.2,.3,1.6),box(0,1.95,3.85,3.8,.2,1),box(0,.4,-1.95,2.6,.8,.8)]}
}
export function machine(kit,kind,x,z,turn,color){
  const {shape,s:[w,h,d],mass,hulls}=MACHINES[kind]
  return put(kit,kind,x,z,vec(w,h,d),[part(0,h/2,0,w,h,d,color,M.METAL,ID,shape)],mass,{turn,hulls})
}

// ---- small works ----
export const pumpkins=(kit,x,z,turn=0)=>put(kit,'pumpkins',x,z,vec(2.4,.9,2),[part(0,.55,0,2.8,1.1,2.4,0xd07a2a,M.PLAIN,ID,'farmPumpkins')],.35,{turn})
export const petrolPump=(kit,x,z,color,turn=0)=>put(kit,'fuelpump',x,z,vec(1.1,2.3,.8),[part(0,1.15,0,1.1,2.3,.8,color,M.METAL,ID,'farmPump')],.3,{turn})
export function board(kit,text,x,z,turn,{w=5,h=1.1,y=2.3,color=0x2f4a34,ink=0xf0e6c8}={}){
  const parts=[part(0,y,0,w,h,.1,color,M.WOOD),part(0,y+h/2+.05,0,w+.2,.1,.16,WOOD,M.WOOD)]
  for(const s of [-1,1]){
    parts.push(part(s*(w/2-.25),(y+h/2)/2,-.12,.16,y+h/2,.16,WOOD,M.WOOD))
    parts.push(...placed([Object.assign(kit.sign(text,0,0,0,w*.88,h*.66,ink,ID),{cosmetic:true})],vec(0,y,s*.065),rot(0,s>0?0:Math.PI)))
  }
  put(kit,'sign',x,z,vec(w,y+h/2,.3),parts,.2,{turn,hulls:[box(0,y,0,w,h,.14),box(-w/2+.25,y/2,-.12,.18,y,.18),box(w/2-.25,y/2,-.12,.18,y,.18)]})
}
// Poles along a lane with their wires, one length of them a structure of light things.
export const poles=(kit,x0,z0,x1,z1,n)=>{
  const members=[],at=i=>vec(x0+(x1-x0)*i/n,0,z0+(z1-z0)*i/n),dir=vec(x1-x0,0,z1-z0).normalize(),side=vec(-dir.z,0,dir.x),q=quat().setFromUnitVectors(vec(1,0,0),side)
  for(let i=0;i<=n;i++){
    const p=at(i),parts=[part(p.x,4.2,p.z,.26,8.4,.26,0x6b5a48,M.BARK,ID,'drum'),part(p.x,7.7,p.z,2,.14,.14,0x6b5a48,M.WOOD,q)]
    for(const s of [-1,0,1])parts.push(fine(part(p.x+side.x*s*.85,7.88,p.z+side.z*s*.85,.12,.24,.12,0x4f6f66,M.GLASS,ID,'drum')))
    if(i%3===1)parts.push(part(p.x+side.x*.42,6.6,p.z+side.z*.42,.6,1,.6,0x8c9598,M.METAL,ID,'drum'))
    members.push({id:'pole'+i,parts,mass:.4,hulls:[box(p.x,4.2,p.z,.3,8.4,.3)],on:[],hp:34,joint:.3})
  }
  for(let i=0;i<n;i++){
    const a=at(i),b=at(i+1),parts=[],hulls=[]
    for(const s of [-1,0,1]){
      let last=null
      for(let k=0;k<=5;k++){
        const t=k/5,p=a.clone().lerp(b,t).addScaledVector(side,s*.85).setY(7.98-1.1*4*t*(1-t))
        if(last)parts.push(link(last,p,.028,0x24282a,M.PLAIN))
        last=p
      }
    }
    const mid=a.clone().lerp(b,.5)
    hulls.push({p:mid.clone().setY(7.1),s:vec(2,.1,a.distanceTo(b)*.8),q:quat().setFromUnitVectors(vec(0,0,1),dir)})
    members.push({id:'wire'+i,parts,mass:.02,hulls,on:['pole'+i,'pole'+(i+1)],needs:2,hp:12,joint:0,wire:true})
  }
  return {name:'Overhead line',category:'structure',members,role:'wires'}
}
export {surface,FLOOR,CONCRETE}
