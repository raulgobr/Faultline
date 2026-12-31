import {FINISH as F} from '../../src/game/finishes.js'
import {Mesh,vertex} from '../../src/game/automotive-mesh.js'
import * as K from './kit.mjs'

// Tools of the petrol station: sharp boxes for small and far things, panels,
// prisms, and lettering that is made of strokes. Metres, Y up, front at +Z.
export {F,K,Mesh}

const sides={
  f:(a,b)=>[[a[0],a[1],b[2]],[b[0],a[1],b[2]],[b[0],b[1],b[2]],[a[0],b[1],b[2]],[0,0,1]],
  b:(a,b)=>[[b[0],a[1],a[2]],[a[0],a[1],a[2]],[a[0],b[1],a[2]],[b[0],b[1],a[2]],[0,0,-1]],
  l:(a,b)=>[[a[0],a[1],a[2]],[a[0],a[1],b[2]],[a[0],b[1],b[2]],[a[0],b[1],a[2]],[-1,0,0]],
  r:(a,b)=>[[b[0],a[1],b[2]],[b[0],a[1],a[2]],[b[0],b[1],a[2]],[b[0],b[1],b[2]],[1,0,0]],
  u:(a,b)=>[[a[0],b[1],b[2]],[b[0],b[1],b[2]],[b[0],b[1],a[2]],[a[0],b[1],a[2]],[0,1,0]],
  d:(a,b)=>[[a[0],a[1],a[2]],[b[0],a[1],a[2]],[b[0],a[1],b[2]],[a[0],a[1],b[2]],[0,-1,0]]
}
export function quad(a,b,c,d,n){
  const m=new Mesh()
  m.quad(vertex(a,n,0,0),vertex(b,n,1,0),vertex(c,n,1,1),vertex(d,n,0,1))
  return m
}
// A box with sharp edges, by size and middle. `faces` names what can be seen.
export function crate(finish,w,h,d,x=0,y=0,z=0,faces='fblrud'){
  const m=new Mesh(),a=[x-w/2,y-h/2,z-d/2],b=[x+w/2,y+h/2,z+d/2]
  for(const f of faces)m.add(quad(...sides[f](a,b)))
  return [finish,m]
}
// The same with rounded edges that catch the light.
export const soft=(finish,w,h,d,x=0,y=0,z=0,bevel=Math.min(w,h,d)*.15)=>[finish,K.box(w,h,d,[x,y,z],bevel)]
// A sheet on a wall from depth z0 to z1 with rounded corners and front edge.
export const panel=(finish,w,h,x,y,z0,z1,{r=.01,bevel=Math.min(.003,(z1-z0)*.4),n=3,holes=[]}={})=>
  [finish,K.plate(K.rect(w,h,r,n),{z0,z1,bevel,holes}).moved(x,y,0)]
// A frame, laid as strips between loops of equally many points. A plate with a
// hole would do, but its triangulation fills the opening of some slim frames.
export function rim(finish,w,h,t,x,y,z0,z1,{r=.01,bevel=.003,n=3}={}){
  const m=new Mesh(),b=Math.min(bevel,t*.4,(z1-z0)*.5),s=Math.max(.002,r-t*.6)
  const outer=(d,z)=>K.rect(w-2*d,h-2*d,Math.max(.001,r-d),n,x,y).map(p=>[...p,z])
  const inner=(d,z)=>K.rect(w-2*t+2*d,h-2*t+2*d,s+d,n,x,y).map(p=>[...p,z])
  const loops=[outer(0,z0),outer(0,z1-b),outer(b,z1),inner(b,z1),inner(0,z1-b),inner(0,z0)]
  for(let k=1;k<loops.length;k++)loops[k].forEach((d,i)=>{
    const a=loops[k-1][i],j=(i+1)%loops[k].length,to=loops[k-1][j],u=to.map((v,c)=>v-a[c]),v=d.map((q,c)=>q-a[c])
    const nx=u[1]*v[2]-u[2]*v[1],ny=u[2]*v[0]-u[0]*v[2],nz=u[0]*v[1]-u[1]*v[0],l=Math.hypot(nx,ny,nz)
    if(l>1e-12)m.add(quad(a,to,loops[k][j],d,[nx/l,ny/l,nz/l]))
  })
  return [finish,m]
}
// A standing prism with rounded corners between two heights.
export const prism=(finish,w,d,y0,y1,{r=.02,bevel=.006,n=4,x=0,z=0}={})=>
  K.place([[finish,K.plate(K.rect(w,d,r,n),{z0:0,z1:y1-y0,bevel})]],{at:[x,y0,z],out:[0,1,0]})[0]
// Turned work that stands on Y, from [radius, height] pairs.
export const turned=(finish,profile,x=0,y=0,z=0,n=14)=>[finish,K.spin(profile,n).moved(x,y,z)]
export const pipe=(finish,path,r,options)=>[finish,K.tubeMesh(path,r,{n:8,...options})]
// Everything again on the other side of the station piece.
export const twice=parts=>K.gather([...parts,...K.place(parts,{yaw:Math.PI})])
export function dice(seed){
  return (a=0,b=1)=>{
    seed=(Math.imul(seed,1664525)+1013904223)>>>0
    return a+(b-a)*(seed/4294967296)
  }
}

// ---- Lettering -----------------------------------------------------------
// Letters are strokes of one width in a box that is one unit high: arcs as a
// ribbon, slanted strokes with level ends. Strokes may overlap, their faces
// lie in one plane and have one colour.
const W=.2,Q=Math.PI/2
const arc=(x,y,r,from,to,n=5)=>K.arc(r,from,to,n,[x,y,0]).map(p=>p.slice(0,2))
const bowl=(x,top,bottom,r)=>[[.1,top],[x,top],...arc(x,top-r,r,Q,0).slice(1),...arc(x,bottom+r,r,0,-Q),[.1,bottom]]
const stem=(x=.1)=>[[x,0],[x,1]],bar=(y,w)=>[[0,y],[w,y]]
const alphabet={
  A:[.76,[[.1,0],[.38,1]],[[.66,0],[.38,1]],[[.2,.3],[.56,.3]]],
  D:[.68,stem(),bowl(.28,.9,.1,.3)],
  E:[.56,stem(),bar(.9,.56),bar(.5,.5),bar(.1,.56)],
  F:[.54,stem(),bar(.9,.54),bar(.48,.48)],
  H:[.68,stem(),stem(.58),bar(.5,.6)],
  I:[.2,stem()],
  K:[.66,stem(),[[.16,.36],[.54,1]],[[.28,.6],[.55,0]]],
  L:[.52,stem(),bar(.1,.52)],
  N:[.7,stem(),stem(.6),[[.12,1],[.58,0]]],
  O:[.74,[[.37,.9],...arc(.37,.63,.27,Q,2*Q).slice(1),...arc(.37,.37,.27,2*Q,3*Q),...arc(.37,.37,.27,-Q,0).slice(1),...arc(.37,.63,.27,0,Q)]],
  P:[.6,stem(),bowl(.28,.9,.44,.23)],
  R:[.64,stem(),bowl(.28,.9,.44,.23),[[.32,.46],[.53,0]]],
  S:[.6,[...arc(.3,.7,.2,.35,3*Q,9),...arc(.3,.3,.2,Q,-Math.PI+.35,9).slice(1)]],
  T:[.62,bar(.9,.62),stem(.31)],
  U:[.68,[[.1,1],[.1,.34],...arc(.34,.34,.24,Math.PI,2*Math.PI,8).slice(1),[.58,1]]],
  W:[.96,[[.1,1],[.29,0]],[[.48,1],[.29,0]],[[.48,1],[.67,0]],[[.86,1],[.67,0]]]
}
function ribbon(path){
  const left=[],right=[]
  path.forEach((p,i)=>{
    const way=(a,b)=>{const l=Math.hypot(b[0]-a[0],b[1]-a[1])||1;return [(a[1]-b[1])/l,(b[0]-a[0])/l]}
    const a=i?way(path[i-1],p):null,b=path[i+1]?way(p,path[i+1]):null,n=a&&b?[a[0]+b[0],a[1]+b[1]]:a??b
    const k=a&&b?1/Math.max(.4,1+a[0]*b[0]+a[1]*b[1]):1
    left.push([p[0]+n[0]*k*W/2,p[1]+n[1]*k*W/2])
    right.push([p[0]-n[0]*k*W/2,p[1]-n[1]*k*W/2])
  })
  return [...left,...right.reverse()]
}
function outline(path){
  const [a,b]=path,slant=path.length===2&&a[0]!==b[0]&&a[1]!==b[1]
  if(!slant)return ribbon(path)
  const w=W*.52*Math.hypot(b[0]-a[0],b[1]-a[1])/Math.abs(b[1]-a[1])
  return [[a[0]-w,a[1]],[a[0]+w,a[1]],[b[0]+w,b[1]],[b[0]-w,b[1]]]
}
// Outlines of a word, centred, `w` wide and `h` high.
function strokes(text,w,h){
  const gap=.13,list=[...text].map(c=>alphabet[c])
  const total=list.reduce((sum,[wide])=>sum+wide+gap,-gap)
  let x=-total/2
  return list.flatMap(([wide,...paths])=>{
    const at=x
    x+=wide+gap
    return paths.map(path=>outline(path).map(([a,b])=>[(at+a)*w/total,(b-.5)*h]))
  })
}
// Raised letters: a face that may shine and sides of folded metal.
export function letters(text,w,h,{face=F.OWN,side=F.ALUMINIUM,z0=0,z1=.045,bevel=.004}={}){
  const list=strokes(text,w,h)
  if(!side)return K.gather(list.map(o=>[face,K.plate(o,{z0,z1,bevel:0})]))
  return K.gather(list.flatMap(o=>[[side,K.plate(o,{z0,z1:z1-.004,bevel:0})],[face,K.plate(o,{z0:z1-.004,z1,bevel})]]))
}
