import {vec,rot,part,placed,ID,TAU,MAT as M} from '../common.js'
import {QUARTER,box,member,turned,turnBox} from './hills-carpentry.js'

// What the buildings of Goldfield are put together from: panels of boards, sheets
// of steel, bales of straw. The shapes are models, see tools/models/goldfield-*.mjs.
// A building stands at its own origin, metres, y=0 on the ground, its front to +z.
export const RED=0x8f382a,TIN=0x9aa1a3,STEEL=0x7e8588,ZINC=0xb4babc,STRAW=0xb8a065,WHITE=0xe9e6dc,WOOD=0x8a6b4a,CONCRETE=0xa8a49a
export const FLOOR=.25                 // top of the farmyards
export {QUARTER,box,member,turned,turnBox,placed}

// What burns says so: `burn` is how many seconds it feeds the flames.
const weak=mass=>34+12*Math.sqrt(mass)
export const timber=(id,parts,mass,hulls,on=[],more={})=>member(id,parts,mass,hulls,on,{hp:weak(mass),joint:.35,brittle:true,burn:32,...more})
export const steel=(id,parts,mass,hulls,on=[],more={})=>member(id,parts,mass,hulls,on,{hp:50+18*Math.sqrt(mass),joint:.8,...more})
export const round=(x,y,z,d,h)=>({p:vec(x,y,z),s:vec(d,h,d),q:ID,round:true})

// A panel in its own frame: `shape` stretched to w by h, its foot at y.
export const panel=(shape,w,h,color,mat=M.WOOD,y=0,t=.16)=>part(0,y+h/2,0,w,h,t,color,mat,ID,shape)
// Sheet steel as a wall, ribs upright, outside at +z.
export const cladding=(w,h,color,y=0)=>{
  const n=Math.max(1,Math.round(w/6)),list=[]
  for(let i=0;i<n;i++)list.push(part((i+.5)*w/n-w/2,y+h/2,.05,w/n,h,.1,color,M.METAL,ID,'farmSheet'))
  return list
}
// One slope of a sheet roof over x0 to x1, from its eave up to the ridge; heights are
// those of the underside. `cap` covers the ridge.
export function pitch({x0,x1,eaveY,eaveZ,ridgeY,ridgeZ=0,color=TIN,cap=false,shape='farmSheet'}){
  const w=x1-x0,run=eaveZ-ridgeZ,rise=ridgeY-eaveY,long=Math.hypot(run,rise),angle=Math.atan2(rise,run)
  const q=rot(angle-TAU/4),p=vec((x0+x1)/2,(eaveY+ridgeY)/2,(eaveZ+ridgeZ)/2),n=Math.max(1,Math.round(w/6)),list=[]
  for(let i=0;i<n;i++)list.push(part((i+.5)*w/n-w/2,0,.05,w/n,long,.1,color,M.METAL,ID,shape))
  const parts=placed(list,p,q)
  if(cap)parts.push(part((x0+x1)/2,ridgeY+.14,ridgeZ,w,.16,.7,color,M.METAL,ID,'farmCap'))
  return {parts,hull:{p,s:vec(w,long,.2),q}}
}
// The same slope turned by quarters. A roof whose ridge runs along z takes k=1 for
// the side toward +x, where x0 to x1 become -z, and k=3 for the other one.
export const turnPitch=({parts,hull},k,x=0,z=0)=>({parts:turned(parts,k,x,z),hull:turnBox(hull,k,x,z)})
export const sideways=(s,z0,z1,more)=>turnPitch(pitch({...more,x0:s>0?-z1:z0,x1:s>0?-z0:z1}),s>0?1:3)
export const post=(x,z,h,t=.2,color=WOOD,y=0,mat=M.WOOD)=>part(x,y+h/2,z,t,h,t,color,mat)
export const bales=(x,y,z,w,h,d,q=ID)=>part(x,y+h/2,z,w,h,d,STRAW,M.PLAIN,q,'farmBales')
