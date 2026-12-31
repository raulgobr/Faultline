import {Mesh,lathe,vertex,unit,cross} from '../../src/game/automotive-mesh.js'

// Flat timber, brick and sheet steel for the models of Fernhill and the petrol
// stations. Everything is in metres with y up and the front toward +z. Boxes
// are given by their middle, like the parts of the game.
const TAU=Math.PI*2
const minus=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]]
const plus=(a,b,k=1)=>[a[0]+b[0]*k,a[1]+b[1]*k,a[2]+b[2]*k]

// Meshes by finish. `with` takes another bag along, moved or turned by `edit`.
export class Bag{
  constructor(){this.sets=new Map()}
  put(finish,...meshes){
    if(!this.sets.has(finish))this.sets.set(finish,new Mesh())
    this.sets.get(finish).add(...meshes.flat())
    return this
  }
  with(bag,edit=m=>m){
    for(const [finish,mesh] of bag.sets)this.put(finish,edit(mesh))
    return this
  }
  // One bag with every surface in the same finish.
  get parts(){return [...this.sets]}
  get triangles(){return this.parts.reduce((n,[,m])=>n+m.triangles,0)}
}

// One flat face with its corners in order. Texture coordinates are metres.
export function face(...points){
  const n=unit(...cross(minus(points[1],points[0]),minus(points[2],points[0]))),mesh=new Mesh()
  const up=Math.abs(n[1])>.7?[0,0,-1]:[0,1,0],across=unit(...cross(up,n)),over=cross(n,across)
  const at=p=>vertex(p,n,p[0]*across[0]+p[1]*across[1]+p[2]*across[2],p[0]*over[0]+p[1]*over[1]+p[2]*over[2])
  const v=points.map(at)
  for(let i=2;i<v.length;i++)mesh.v.push(v[0],v[i-1],v[i])
  return mesh
}
// `skip` names the faces that nobody sees: l r b t n f (n is the back).
export function box(x,y,z,w,h,d,skip=''){
  const [a,b,c,e,g,k]=[x-w/2,x+w/2,y-h/2,y+h/2,z-d/2,z+d/2],mesh=new Mesh(),on=s=>!skip.includes(s)
  if(on('f'))mesh.add(face([a,c,k],[b,c,k],[b,e,k],[a,e,k]))
  if(on('n'))mesh.add(face([b,c,g],[a,c,g],[a,e,g],[b,e,g]))
  if(on('r'))mesh.add(face([b,c,k],[b,c,g],[b,e,g],[b,e,k]))
  if(on('l'))mesh.add(face([a,c,g],[a,c,k],[a,e,k],[a,e,g]))
  if(on('t'))mesh.add(face([a,e,k],[b,e,k],[b,e,g],[a,e,g]))
  if(on('b'))mesh.add(face([a,c,g],[b,c,g],[b,c,k],[a,c,k]))
  return mesh
}
// The front of a box with its edges broken, for what the hand touches.
export function soft(x,y,z,w,h,d,r=.008,skip='n'){
  const mesh=new Mesh(),at=(sx,sy,out)=>[x+sx*(w/2-(out?r:0)),y+sy*(h/2-(out?r:0)),z+(out?d/2:d/2-r)]
  const ring=[[-1,-1],[1,-1],[1,1],[-1,1]]
  mesh.add(face(...ring.map(([a,b])=>at(a,b,1))))
  for(let i=0;i<4;i++){
    const a=ring[i],b=ring[(i+1)%4]
    mesh.add(face(at(...a,0),at(...b,0),at(...b,1),at(...a,1)))
  }
  return mesh.add(box(x,y,z-r/2,w,h,d-r,'f'+skip))
}
// A convex outline in x and y, from z0 to z1.
export function prism(outline,z0,z1,skip=''){
  const mesh=new Mesh(),n=outline.length
  if(!skip.includes('f'))mesh.add(face(...outline.map(([x,y])=>[x,y,z1])))
  if(!skip.includes('n'))mesh.add(face(...outline.map(([x,y])=>[x,y,z0]).reverse()))
  if(!skip.includes('s'))for(let i=0;i<n;i++){
    const [a,b]=outline[i],[c,d]=outline[(i+1)%n]
    mesh.add(face([a,b,z1],[a,b,z0],[c,d,z0],[c,d,z1]))
  }
  return mesh
}
// A section given as [out, up] pairs from top to bottom, drawn along x.
export function moulding(section,x0,x1,caps=false){
  const mesh=new Mesh()
  for(let i=0;i<section.length-1;i++){
    const [z,y]=section[i],[w,v]=section[i+1]
    mesh.add(face([x0,v,w],[x1,v,w],[x1,y,z],[x0,y,z]))
  }
  if(caps)mesh.add(face(...section.map(([z,y])=>[x0,y,z])),face(...section.map(([z,y])=>[x1,y,z]).reverse()))
  return mesh
}
// A round bar from a to b.
export function rod(a,b,r,n=8,caps=false,r2=r){
  const axis=unit(...minus(b,a)),side=unit(...cross(Math.abs(axis[1])>.9?[1,0,0]:[0,1,0],axis)),up=cross(axis,side),mesh=new Mesh()
  const long=Math.hypot(...minus(b,a))
  const ring=(p,radius,v)=>Array.from({length:n+1},(_,i)=>{
    const t=i/n*TAU,d=[0,1,2].map(k=>side[k]*Math.cos(t)+up[k]*Math.sin(t))
    return vertex(plus(p,d,radius),d,i/n*radius*TAU,v)
  })
  const p=ring(a,r,0),q=ring(b,r2,long)
  for(let i=0;i<n;i++)mesh.quad(p[i],p[i+1],q[i+1],q[i])
  if(caps)for(const [ringOf,s] of [[p,-1],[q,1]]){
    const list=ringOf.slice(0,n).map(v=>vertex(v,axis.map(x=>x*s),v[0],v[2]))
    for(let i=2;i<n;i++)mesh.tri(list[0],list[i-1],list[i])
  }
  return mesh
}
// Bars through all points, with a ball of nothing at the bends: they overlap.
export const pipe=(points,r,n=6,caps=false)=>new Mesh().add(...points.slice(1).map((b,i)=>rod(points[i],b,r,n,caps)))
// A square bar from a to b, `w` wide and `h` high.
export function beam(a,b,w,h,skip=''){
  const axis=unit(...minus(b,a)),side=unit(...cross(Math.abs(axis[1])>.98?[0,0,1]:[0,1,0],axis)),up=cross(axis,side),mesh=new Mesh()
  const at=(p,s,t)=>plus(plus(p,side,s*w/2),up,t*h/2),ring=[[-1,-1],[1,-1],[1,1],[-1,1]]
  for(let i=0;i<4;i++){
    const c=ring[i],d=ring[(i+1)%4]
    mesh.add(face(at(a,...c),at(a,...d),at(b,...d),at(b,...c)))
  }
  if(!skip.includes('e'))mesh.add(face(...ring.map(c=>at(b,...c))),face(...ring.map(c=>at(a,...c)).reverse()))
  return outward(mesh,plus(a,minus(b,a),.5))
}
// Turns every flat face away from a point inside.
export function outward(mesh,[x,y,z]){
  for(let i=0;i<mesh.v.length;i+=3){
    const [a,b,c]=mesh.v.slice(i,i+3),n=[a[3],a[4],a[5]]
    if(n[0]*(a[0]-x)+n[1]*(a[1]-y)+n[2]*(a[2]-z)>=0)continue
    for(const v of new Set([a,b,c]))if(!v.turned){v[3]*=-1;v[4]*=-1;v[5]*=-1;v.turned=true}
    mesh.v[i+1]=c;mesh.v[i+2]=b
  }
  return mesh
}
export const turnedOn=(profile,n=12,x=0,y=0,z=0)=>lathe(profile,n).moved(x,y,z)
// A flat round plate that faces +z, and a tyre around a wheel in the same plane.
export const disc=(x,y,z,r,n=16,d=.01)=>lathe([[r,0],[r,d],[r,d],[0,d]],n).turned(0,Math.PI/2).moved(x,y,z)
export const hoop=(x,y,z,r,thick,n=20,m=6)=>{
  const mesh=new Mesh(),ring=i=>{
    const a=i/n*TAU,c=[Math.cos(a),Math.sin(a),0]
    return Array.from({length:m+1},(_,k)=>{
      const b=k/m*TAU,d=[c[0]*Math.cos(b),c[1]*Math.cos(b),Math.sin(b)]
      return vertex([x+c[0]*r+d[0]*thick,y+c[1]*r+d[1]*thick,z+d[2]*thick],d,i/n,k/m)
    })
  }
  for(let i=0;i<n;i++){
    const a=ring(i),b=ring(i+1)
    for(let k=0;k<m;k++)mesh.quad(a[k],b[k],b[k+1],a[k+1])
  }
  return mesh
}
export const ball=(x,y,z,r,n=10,m=6,squash=1)=>lathe(Array.from({length:m+1},(_,i)=>{
  const a=-Math.PI/2+Math.PI*i/m
  return [Math.max(0,Math.cos(a))*r,Math.sin(a)*r*squash]
}),n).moved(x,y,z)
// A raised field on a leaf: a sloping frame around a flat middle.
export function field(x,y,z,w,h,rise=.012,slope=.03){
  const mesh=new Mesh(),ring=[[-1,-1],[1,-1],[1,1],[-1,1]],at=([a,b],k)=>[x+a*(w/2-k*slope),y+b*(h/2-k*slope),z+k*rise]
  mesh.add(face(...ring.map(c=>at(c,1))))
  for(let i=0;i<4;i++)mesh.add(face(at(ring[i],0),at(ring[(i+1)%4],0),at(ring[(i+1)%4],1),at(ring[i],1)))
  return mesh
}
// Repeatable numbers for boards, shingles and leaves.
export function dice(seed){
  let a=seed>>>0
  return ()=>{
    a=a+0x6d2b79f5>>>0
    let t=Math.imul(a^a>>>15,1|a)
    t=t+Math.imul(t^t>>>7,61|t)^t
    return ((t^t>>>14)>>>0)/4294967296
  }
}
export const range=(n,f)=>Array.from({length:n},(_,i)=>f(i))
export const sides=[-1,1]
export {TAU}
