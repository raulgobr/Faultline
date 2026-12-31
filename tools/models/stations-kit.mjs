import {ShapeUtils,Vector2} from 'three'
import {FINISH as F} from '../../src/game/finishes.js'
import {Mesh,cross,rounded,unit,vertex} from '../../src/game/automotive-mesh.js'

// Light pieces for the stations. Ironwork is hundreds of small things, so each of them
// has to do with a handful of triangles: a rivet is a cap of six.
export {F,Mesh}
export const TAU=Math.PI*2
const less=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]]
const plus=(a,b,k=1)=>[a[0]+b[0]*k,a[1]+b[1]*k,a[2]+b[2]*k]
export const spread=(from,to,n)=>Array.from({length:n},(_,i)=>n<2?(from+to)/2:from+(to-from)*i/(n-1))
// n places in the middle of n equal lengths, so that a pattern goes on in the next bay.
export const even=(length,n)=>Array.from({length:n},(_,i)=>((i+.5)/n-.5)*length)

const flatten=(outline,holes=[])=>{
  const points=loop=>loop.map(([x,y])=>new Vector2(x,y))
  return ShapeUtils.triangulateShape(points(outline),holes.map(points))
}

// What a model is made of: one mesh for each finish.
export class Work{
  constructor(){this.sets=new Map()}
  put(finish,...meshes){
    if(!this.sets.has(finish))this.sets.set(finish,new Mesh())
    this.sets.get(finish).add(...meshes)
    return this
  }
  add(work,edit=m=>m){
    for(const [finish,mesh] of work.sets)this.put(finish,edit(mesh))
    return this
  }
  get parts(){return [...this.sets]}
}

// A box from corner to corner. `skip` names faces that nobody sees: x X y Y z Z.
export function slab(x0,x1,y0,y1,z0,z1,skip=''){
  const mesh=new Mesh(),lo=[x0,y0,z0],hi=[x1,y1,z1],names=['xX','yY','zZ']
  for(let k=0;k<3;k++)for(const side of [0,1]){
    if(skip.includes(names[k][side]))continue
    const i=(k+1)%3,j=(k+2)%3,n=[0,0,0]
    n[k]=side?1:-1
    const at=(a,b)=>{
      const p=[0,0,0]
      p[k]=side?hi[k]:lo[k];p[i]=a?hi[i]:lo[i];p[j]=b?hi[j]:lo[j]
      return vertex(p,n,p[i],p[j])
    }
    mesh.quad(at(0,0),at(1,0),at(1,1),at(0,1))
  }
  return mesh
}
// The frame of a beam from a to b: its axis, its width and its height.
function axes(a,b,up=[0,1,0]){
  const d=unit(...less(b,a)),hint=Math.abs(d[0]*up[0]+d[1]*up[1]+d[2]*up[2])>.98?[1,0,0]:up
  const w=unit(...cross(d,hint))
  return [d,w,cross(w,d)]
}
// A closed outline [across, up] drawn from a to b. Edges are sharp unless `smooth`.
export function beam(a,b,outline,{up,smooth=false,caps=true}={}){
  const [d,w,h]=axes(a,b,up),mesh=new Mesh(),n=outline.length
  const turn=Math.sign(outline.reduce((sum,p,i)=>{const q=outline[(i+1)%n];return sum+p[0]*q[1]-q[0]*p[1]},0))||1
  const edge=outline.map((p,i)=>{const q=outline[(i+1)%n];return unit((q[1]-p[1])*turn,(p[0]-q[0])*turn,0)})
  const place=(o,[x,y])=>[0,1,2].map(k=>o[k]+w[k]*x+h[k]*y),lean=([x,y])=>[0,1,2].map(k=>w[k]*x+h[k]*y)
  const long=Math.hypot(...less(b,a))
  let run=0
  for(let i=0;i<n;i++){
    const j=(i+1)%n,p=outline[i],q=outline[j],l=Math.hypot(q[0]-p[0],q[1]-p[1])
    if(l<1e-6)continue
    const na=smooth?unit(edge[(i+n-1)%n][0]+edge[i][0],edge[(i+n-1)%n][1]+edge[i][1],0):edge[i]
    const nb=smooth?unit(edge[j][0]+edge[i][0],edge[j][1]+edge[i][1],0):edge[i]
    mesh.quad(vertex(place(a,p),lean(na),run,0),vertex(place(a,q),lean(nb),run+l,0),
      vertex(place(b,q),lean(nb),run+l,long),vertex(place(b,p),lean(na),run,long))
    run+=l
  }
  if(caps)for(const [o,s] of [[a,-1],[b,1]]){
    const normal=d.map(x=>x*s)
    for(const tri of flatten(outline))
      mesh.tri(...tri.map(i=>vertex(place(o,outline[i]),normal,...outline[i])))
  }
  return mesh
}
export const rect=(w,h,x=0,y=0)=>[[x-w/2,y-h/2],[x+w/2,y-h/2],[x+w/2,y+h/2],[x-w/2,y+h/2]]
export const flat=(a,b,w,h,options)=>beam(a,b,rect(w,h),options)
// An angle iron: one leg lies flat under the middle, the other one stands at its side.
export const angle=(a,b,leg=.08,t=.012,options)=>beam(a,b,[[-leg/2,0],[leg/2,0],[leg/2,t],[-leg/2+t,t],[-leg/2+t,leg],[-leg/2,leg]],options)
export const ring=(r,n,from=0)=>Array.from({length:n},(_,i)=>[r*Math.cos(from+TAU*i/n),r*Math.sin(from+TAU*i/n)])
export const pipe=(a,b,r,n=8,caps=false)=>beam(a,b,ring(r,n),{smooth:true,caps})
// A pipe through several points, with its bends cut short.
export const tube=(points,r,n=6)=>points.slice(1).reduce((mesh,p,i)=>mesh.add(pipe(points[i],p,r,n)),new Mesh())
export const sag=(a,b,drop,n=6)=>Array.from({length:n+1},(_,i)=>{
  const t=i/n
  return [a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t-drop*4*t*(1-t),a[2]+(b[2]-a[2])*t]
})

// A round head of six triangles, on a surface that looks towards n.
export function rivet(mesh,p,n,r=.016,sides=6){
  const [,w,h]=axes([0,0,0],n,[.13,.95,.21]),tip=vertex(plus(p,n,r*.62),n)
  const rim=ring(r,sides).map(([x,y])=>{
    const o=[0,1,2].map(k=>w[k]*x+h[k]*y)
    return vertex(plus(p,o),unit(...plus(n,o,1.25/r)))
  })
  for(let i=0;i<sides;i++)mesh.tri(rim[i],rim[(i+1)%sides],tip)
  return mesh
}
export function rivets(points,n,r,sides){
  const mesh=new Mesh()
  for(const p of points)rivet(mesh,p,n,r,sides)
  return mesh
}
// A row of them from a to b, `count` of them in the middle of equal lengths.
export const row=(a,b,count,n,r,sides)=>rivets(Array.from({length:count},(_,i)=>{
  const t=(i+.5)/count
  return [0,1,2].map(k=>a[k]+(b[k]-a[k])*t)
}),n,r,sides)
// A hexagon head or nut with a flat face.
export function bolt(p,n,r=.02,h=r*.8){
  return beam(p,plus(p,n,h),ring(r,6),{caps:false}).add(lid(plus(p,n,h),n,ring(r,6)))
}
function lid(p,n,outline){
  const [,w,h]=axes([0,0,0],n),mesh=new Mesh(),at=outline.map(([x,y])=>vertex([0,1,2].map(k=>p[k]+w[k]*x+h[k]*y),n,x,y))
  for(let i=2;i<at.length;i++)mesh.tri(at[0],at[i-1],at[i])
  return mesh
}
export const disc=(p,n,r,sides=12)=>lid(p,n,ring(r,sides))

// A plate in the plane of the page, [x,y] from z0 to z1, with holes. Both faces are
// drawn unless `back` is false. put() turns it to where it belongs.
export function plate(outline,z0,z1,{holes=[],back=true,rim=true,smooth=false}={}){
  const mesh=new Mesh(),area=loop=>loop.reduce((sum,p,i)=>{const q=loop[(i+1)%loop.length];return sum+p[0]*q[1]-q[0]*p[1]},0)
  const wind=(loop,s)=>area(loop)*s<0?loop.slice().reverse():loop,loops=[wind(outline,1),...holes.map(h=>wind(h,-1))],all=loops.flat()
  const tris=flatten(loops[0],loops.slice(1))
  for(const [z,s] of back?[[z1,1],[z0,-1]]:[[z1,1]])
    for(const tri of tris)mesh.tri(...tri.map(i=>vertex([...all[i],z],[0,0,s],...all[i])))
  if(rim)for(const loop of loops){
    const n=loop.length,edge=loop.map((p,i)=>{const q=loop[(i+1)%n];return unit(q[1]-p[1],p[0]-q[0],0)})
    loop.forEach((p,i)=>{
      const j=(i+1)%n,q=loop[j],a=smooth?unit(...plus(edge[(i+n-1)%n],edge[i])):edge[i],b=smooth?unit(...plus(edge[j],edge[i])):edge[i]
      mesh.quad(vertex([...p,z0],a,0,z0),vertex([...q,z0],b,1,z0),vertex([...q,z1],b,1,z1),vertex([...p,z1],a,0,z1))
    })
  }
  return mesh
}
export const soft=(w,h,r,x=0,y=0,n=3)=>rounded(rect(w,h,x,y),r,n)
// A frame: the space between two outlines of the same shape.
export const frame=(w,h,r,wide,z0,z1,x=0,y=0,n=3)=>plate(soft(w,h,r,x,y,n),z0,z1,
  {holes:[soft(w-2*wide,h-2*wide,Math.max(.004,r-wide),x,y,n)],back:false,smooth:true})

// The plane of the page to a side wall: its front looks towards +x or -x.
export const toSide=(mesh,side)=>mesh.turned(1,side*Math.PI/2)
export const flipped=mesh=>mesh.turned(1,Math.PI)

// An open outline [y, z] drawn along x: the skin of a wall that looks towards +z when
// the outline goes upward.
export function band(points,x0,x1,{smooth=true}={}){
  const mesh=new Mesh(),n=points.length
  const lean=(p,q)=>unit(0,-(q[1]-p[1]),q[0]-p[0])
  const at=i=>smooth?unit(...plus(lean(points[Math.max(0,i-1)],points[Math.max(1,i)]),lean(points[Math.min(n-2,i)],points[Math.min(n-1,i+1)]))):null
  for(let i=0;i<n-1;i++){
    const p=points[i],q=points[i+1]
    if(p[0]===q[0]&&p[1]===q[1])continue
    const a=at(i)??lean(p,q),b=at(i+1)??lean(p,q)
    mesh.quad(vertex([x0,...p],a,x0,p[0]),vertex([x1,...p],a,x1,p[0]),vertex([x1,...q],b,x1,q[0]),vertex([x0,...q],b,x0,q[0]))
  }
  return mesh
}
// [radius, place along the axis] turned about a line from p along n. A point that is
// there twice makes an edge.
export function turned(p,n,profile,sides=16){
  const [,w,h]=axes([0,0,0],n),mesh=new Mesh(),m=profile.length
  const same=(a,b)=>a&&b&&a[0]===b[0]&&a[1]===b[1]
  const slope=profile.map((q,i)=>{
    const a=i&&!same(q,profile[i-1])?profile[i-1]:q,b=i<m-1&&!same(q,profile[i+1])?profile[i+1]:q
    return unit(b[1]-a[1],a[0]-b[0],0)
  })
  const at=(i,k)=>{
    const t=TAU*i/sides,c=Math.cos(t),s=Math.sin(t),[r,d]=profile[k],[o,f]=slope[k]
    return vertex([0,1,2].map(j=>p[j]+(w[j]*c+h[j]*s)*r+n[j]*d),[0,1,2].map(j=>(w[j]*c+h[j]*s)*o+n[j]*f),i/sides,d)
  }
  for(let k=0;k<m-1;k++){
    if(same(profile[k],profile[k+1]))continue
    let a=at(0,k),b=at(0,k+1)
    for(let i=1;i<=sides;i++){
      const c=at(i,k),d=at(i,k+1)
      mesh.quad(a,c,d,b)
      a=c;b=d
    }
  }
  return mesh
}
// Coils that stand between two heights, drawn as rings: cheap, and round from all sides.
export const spring=(p,n,r,wire,height,coils,sides=10)=>turned(p,n,Array.from({length:coils*4+1},(_,i)=>
  [r+wire*Math.sin(i/4*TAU),height*i/(coils*4)]),sides)

// Rolled sections as outlines for beam(), standing upright in the middle.
export const iron=(w,h,t=.014)=>[[-w/2,-h/2],[w/2,-h/2],[w/2,t-h/2],[t/2,t-h/2],[t/2,h/2-t],[w/2,h/2-t],[w/2,h/2],[-w/2,h/2],[-w/2,h/2-t],[-t/2,h/2-t],[-t/2,t-h/2],[-w/2,t-h/2]]
export const channel=(w,h,t=.012)=>[[-w/2,-h/2],[w/2,-h/2],[w/2,t-h/2],[t-w/2,t-h/2],[t-w/2,h/2-t],[w/2,h/2-t],[w/2,h/2],[-w/2,h/2]]
export const tee=(w,h,t=.012)=>[[-t/2,-h/2],[t/2,-h/2],[t/2,h/2-t],[w/2,h/2-t],[w/2,h/2],[-w/2,h/2],[-w/2,h/2-t],[-t/2,h/2-t]]
// A rolled beam between two points.
export const rolled=(a,b,section,options)=>beam(a,b,section,options)
// A flat bar bent along points in the plane x-y or z-y, `wide` across that plane.
export function strap(points,wide,t,across=[0,0,1]){
  const mesh=new Mesh(),n=points.length
  const lean=points.map((p,i)=>{
    const d=unit(...less(points[Math.min(n-1,i+1)],points[Math.max(0,i-1)]))
    return unit(...cross(across,d))
  })
  const at=(i,side,edge)=>plus(plus(points[i],lean[i],side*t/2),across,edge*wide/2)
  for(let i=0;i<n-1;i++)for(const side of [-1,1]){
    const f=k=>lean[k].map(x=>x*side)
    mesh.quad(vertex(at(i,side,-1),f(i),i,0),vertex(at(i+1,side,-1),f(i+1),i+1,0),vertex(at(i+1,side,1),f(i+1),i+1,1),vertex(at(i,side,1),f(i),i,1))
    const e=across.map(x=>x*side)
    mesh.quad(vertex(at(i,-1,side),e),vertex(at(i+1,-1,side),e),vertex(at(i+1,1,side),e),vertex(at(i,1,side),e))
  }
  return mesh
}
// Points of an arc about a centre, from one angle to another, in the plane x-y or z-y.
export const bow=([x,y,z],r,from,to,n,plane='x')=>Array.from({length:n+1},(_,i)=>{
  const a=from+(to-from)*i/n,c=r*Math.cos(a),s=r*Math.sin(a)
  return plane==='x'?[x+c,y+s,z]:[x,y+s,z+c]
})
// Two scrolls and a sweep between them: the ironwork under a bracket.
export const curl=([x,y,z],r,turns,n,plane='x',from=0,way=1)=>Array.from({length:n+1},(_,i)=>{
  const t=i/n,a=from+way*t*turns*TAU,q=r*(1-.78*t),c=q*Math.cos(a),s=q*Math.sin(a)
  return plane==='x'?[x+c,y+s,z]:[x,y+s,z+c]
})
