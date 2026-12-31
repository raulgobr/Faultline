// Small tools shared by the models of the LOBBY set. All shapes of an entrance
// share one frame: x to the right as seen from the street, y up from the floor,
// z out of the wall, with the middle of the doorway at x=0 and the middle of
// the wall at z=0. Their box is one metre around that origin, so a part of size
// one stands where it was drawn.
import {FINISH as F} from '../../src/game/finishes.js'
import {Mesh} from '../../src/game/automotive-mesh.js'
import * as kit from './kit.mjs'

export {F,kit}
export const TAU=Math.PI*2
export const unitBox={p:[0,0,0],s:[1,1,1]}
export const shape=(name,parts,more={})=>({name,box:unitBox,parts:kit.gather(parts),shade:{reach:.5,strength:1},...more})

// One piece each: [finish, mesh].
export const slab=(f,w,h,d,x,y,z,bevel)=>[f,kit.box(w,h,d,[x,y,z],bevel??Math.min(.008,Math.min(w,h,d)*.2))]
export const face=(f,w,h,x,y,z0,z1,bevel=.004,holes=[])=>[f,kit.plate(kit.rect(w,h,0,0,x,y),{z0,z1,bevel,holes})]
export const rimOf=(f,w,h,m,x,y,z0,z1,bevel=.004)=>[f,kit.border(kit.rect(w,h,0,0,x,y),kit.rect(w-2*m,h-2*m,0,0,x,y),{z0,z1,bevel})]
export const rod=(f,a,b,r=.012,n=10)=>[f,kit.bar(a,b,r,n)]
export const hose=(f,path,r=.012,n=8)=>[f,kit.tubeMesh(path,r,{n,caps:'round'})]
export const mirrorZ=parts=>kit.mirror(parts,2)

// A moulded panel: an outer bead, a hollow and a raised field.
export function panel(f,w,h,x,y,z,{m=.04,d=.016,field=f}={}){
  return [rimOf(f,w,h,m*.4,x,y,z,z+d,d*.3),rimOf(f,w-m*.8,h-m*.8,m*.35,x,y,z,z+d*.5,d*.2),
    face(field,w-m*2.6,h-m*2.6,x,y,z,z+d*.8,Math.min(m,d))]
}
// Screws in the corners of a plate.
export function corners(w,h,x,y,z,{r=.0045,inset=.018,more=[]}={}){
  const at=[-1,1].flatMap(a=>[-1,1].map(b=>[x+a*(w/2-inset),y+b*(h/2-inset)]))
  return [...at,...more].flatMap(([u,v])=>kit.screw({at:[u,v,z],r}))
}
// A pull bar on rosettes, standing off a door by `out`.
export function pull(f,x,y0,y1,z,{r=.014,out=.055,feet=2}={}){
  const parts=[],bar=[[x,y0-.05,z+out],[x,y1+.05,z+out]]
  parts.push(hose(f,bar,r,12))
  for(let i=0;i<feet;i++){
    const y=y0+(y1-y0)*i/(feet-1)
    parts.push(rod(f,[x,y,z],[x,y,z+out],r*.72,10),...kit.place([[f,kit.disc(r*1.9,0,.008,16)]],{at:[x,y,z]}),
      [f,kit.tubeMesh(kit.arc(r*1.12,0,TAU,12,[0,0,0]).slice(0,-1).map(([a,b])=>[x+a,y,z+out+b]),r*.28,{n:6,closed:true})])
  }
  return parts
}
// Door closer: body, spindle and two arms. Hangs on a face that looks to +z.
export function closer(x,y,z,side){
  return [slab(F.ALUMINIUM,.26,.062,.05,x,y,z+.025,.008),slab(F.DARK_STEEL,.03,.02,.054,x+side*.09,y+.04,z+.027,.004),
    ...kit.place([[F.DARK_STEEL,kit.disc(.016,0,.02,12)]],{at:[x+side*.06,y+.031,z+.026],out:[0,1,0]}),
    hose(F.ALUMINIUM,[[x+side*.06,y+.055,z+.026],[x-side*.12,y+.057,z+.17]],.009,8),
    hose(F.ALUMINIUM,[[x-side*.12,y+.062,z+.17],[x-side*.3,y+.07,z+.02]],.007,8),
    ...corners(.26,.062,x,y,z+.05,{inset:.012})]
}
// Little leaves over a ball: a clipped box tree. Each leaf has two sides.
export function bush(x,y,z,r,n=420,squash=1){
  const mesh=new Mesh(),golden=Math.PI*(3-Math.sqrt(5))
  for(let i=0;i<n;i++){
    const v=1-2*(i+.5)/n,a=i*golden,h=Math.sqrt(1-v*v),out=[h*Math.cos(a),v,h*Math.sin(a)]
    const wild=k=>{const s=Math.sin((i+1)*(12.9898+k*7.13))*43758.5453;return s-Math.floor(s)}
    const reach=r*(.86+.2*wild(1)),l=r*(.16+.09*wild(2))
    const c=[x+out[0]*reach,y+out[1]*reach*squash,z+out[2]*reach]
    const [u,w]=kit.frame(out),turn=wild(3)*TAU,lift=.35+.5*wild(4)
    const along=[0,1,2].map(k=>(u[k]*Math.cos(turn)+w[k]*Math.sin(turn))+out[k]*lift),side=[0,1,2].map(k=>-u[k]*Math.sin(turn)+w[k]*Math.cos(turn))
    const p=(s,t)=>[0,1,2].map(k=>c[k]+along[k]*l*s+side[k]*l*t),vert=(q,n_)=>[...q,...n_,0,0,0,0]
    const quad=[p(-.5,0),p(.05,.32),p(.62,0),p(.05,-.32)],n1=out,n2=out.map(k=>-k)
    mesh.quad(...quad.map(q=>vert(q,n1)))
    mesh.quad(...quad.slice().reverse().map(q=>vert(q,n2)))
  }
  return [F.LEAF,mesh]
}
