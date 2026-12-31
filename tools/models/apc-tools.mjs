import {TAU} from '../../src/game/common.js'
import {Mesh,unit,cross,vertex,lathe,sheet,steps,mix} from '../../src/game/automotive-mesh.js'
import {FINISH as F} from '../../src/game/finishes.js'

// What armour is built of: plates on a wall, turned pieces that stand on it, tubes.
// Painted metal carries two numbers in its texture coordinates that the paint of
// materials/army.js reads: metres to the nearest edge, and one lot per plate.
export {F}
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2]
const plus=(a,b,k=1)=>[a[0]+b[0]*k,a[1]+b[1]*k,a[2]+b[2]*k]

// Meshes sorted by finish. `fine` tells the builders which of the two models
// they work on: the close-up, or the one for the rest of the street.
let fine=true
export class Model{
  constructor(close){this.fine=fine=close;this.finishes=new Map()}
  add(finish,...meshes){
    if(!this.finishes.has(finish))this.finishes.set(finish,new Mesh())
    for(const m of meshes)if(m)this.finishes.get(finish).add(m)
    return this
  }
  both(finish,...meshes){
    for(const m of meshes)if(m)this.add(finish,m,m.mirrored())
    return this
  }
  // Everything that `build` adds, once more on the other side.
  twice(build){
    const half=new Model(this.fine)
    build(half)
    for(const [finish,mesh] of half.finishes)this.add(finish,mesh,mesh.mirrored())
    return this
  }
  // Everything that `build` adds in the coordinates of a wall.
  on(f,build){
    const part=new Model(this.fine)
    build(part)
    for(const [finish,mesh] of part.finishes)this.add(finish,set(f,mesh))
    return this
  }
  get parts(){return [...this.finishes].filter(([,m])=>m.v.length)}
}

// A wall has an origin, a normal and an idea of up. Its x runs to the right of
// somebody who stands in front of it, z comes out of it.
export function wall(o,n,up=[0,1,0]){
  const z=unit(...n),y=unit(...plus(up,z,-dot(up,z)))
  return {o,u:cross(y,z),v:y,n:z}
}
export const FLAT={o:[0,0,0],u:[1,0,0],v:[0,1,0],n:[0,0,1]}
export const at=(f,x,y,z=0)=>f.o.map((o,k)=>o+f.u[k]*x+f.v[k]*y+f.n[k]*z)
export const shifted=(f,x,y,z=0)=>({...f,o:at(f,x,y,z)})
export const set=(f,mesh)=>mesh.map(v=>{
  const [x,y,z,a,b,c]=v
  for(let k=0;k<3;k++){
    v[k]=f.o[k]+f.u[k]*x+f.v[k]*y+f.n[k]*z
    v[3+k]=f.u[k]*a+f.v[k]*b+f.n[k]*c
  }
})
// The same wall turned about its own normal.
export function rolled(f,angle){
  const c=Math.cos(angle),s=Math.sin(angle)
  return {...f,u:f.u.map((x,k)=>x*c+f.v[k]*s),v:f.v.map((x,k)=>x*c-f.u[k]*s)}
}

let lots=0
export const lot=()=>lots=(lots+.6180339)%1
export const worn=(mesh,edge=.02,l=lot())=>mesh.map(v=>{v[6]=edge;v[7]=l})

export const box=(x0,x1,y0,y1)=>[[x0,y0],[x1,y0],[x1,y1],[x0,y1]]
export const circle=(r,n,x=0,y=0,turn=0)=>Array.from({length:n},(_,i)=>[x+r*Math.cos(TAU*i/n+turn),y+r*Math.sin(TAU*i/n+turn)])
// A rectangle whose corners are cut off.
export const cropped=(x0,x1,y0,y1,c,d=c)=>[[x0+c,y0],[x1-c,y0],[x1,y0+d],[x1,y1-d],[x1-c,y1],[x0+c,y1],[x0,y1-d],[x0,y0+d]]
const area=o=>o.reduce((s,[x,y],i)=>{const q=o[(i+1)%o.length];return s+x*q[1]-q[0]*y},0)/2
export function inset(o,d){
  const n=o.length,dir=(a,b)=>{const x=b[0]-a[0],y=b[1]-a[1],l=Math.hypot(x,y)||1;return [-y/l,x/l]}
  return o.map((p,i)=>{
    const a=dir(o[(i+n-1)%n],p),b=dir(p,o[(i+1)%n]),k=d/Math.max(.35,1+a[0]*b[0]+a[1]*b[1])
    return [p[0]+(a[0]+b[0])*k,p[1]+(a[1]+b[1])*k]
  })
}
// Cuts any simple outline into triangles, the shortest cuts first.
function ears(o){
  const left=o.map((_,i)=>i),out=[]
  const turn=(a,b,c)=>(o[b][0]-o[a][0])*(o[c][1]-o[a][1])-(o[b][1]-o[a][1])*(o[c][0]-o[a][0])
  while(left.length>3){
    let best=-1,least=Infinity
    for(let i=0;i<left.length;i++){
      const n=left.length,a=left[(i+n-1)%n],b=left[i],c=left[(i+1)%n]
      if(turn(a,b,c)<=1e-10)continue
      const cut=Math.hypot(o[a][0]-o[c][0],o[a][1]-o[c][1])
      if(cut>=least||left.some(k=>k!==a&&k!==b&&k!==c&&turn(a,b,k)>-1e-9&&turn(b,c,k)>-1e-9&&turn(c,a,k)>-1e-9))continue
      best=i
      least=cut
    }
    if(best<0)break
    const n=left.length
    out.push([left[(best+n-1)%n],left[best],left[(best+1)%n]])
    left.splice(best,1)
  }
  if(left.length===3)out.push(left)
  return out
}

// A plate that lies on a wall: its sides, a bevel, and a border inside the edge
// where the paint of the shader knows how far the edge is.
export function plate(f,outline,thick=.02,{bevel=.005,rim=.05,base=0,l=lot()}={}){
  if(!fine)bevel=rim=0
  const o=area(outline)<0?[...outline].reverse():outline,mesh=new Mesh(),n=o.length
  const wide=Math.sqrt(Math.abs(area(o))),b=Math.min(bevel,wide*.2),r=rim?Math.min(rim,wide*.22):0
  const top=b?inset(o,b):o,core=r?inset(o,b+r):top
  const put=(p,z,N,edge)=>vertex(at(f,p[0],p[1],z),N,edge,l)
  for(let i=0;i<n;i++){
    const j=(i+1)%n,p=o[i],q=o[j],x=q[1]-p[1],y=p[0]-q[0],w=Math.hypot(x,y)||1
    const N=f.u.map((u,k)=>(u*x+f.v[k]*y)/w)
    if(thick-b>base)mesh.quad(put(p,base,N,thick-base),put(q,base,N,thick-base),put(q,thick-b,N,0),put(p,thick-b,N,0))
    if(b){
      const B=unit(...N.map((v,k)=>v+f.n[k]))
      mesh.quad(put(p,thick-b,B,0),put(q,thick-b,B,0),put(top[j],thick,B,0),put(top[i],thick,B,0))
    }
    if(r)mesh.quad(put(top[i],thick,f.n,0),put(top[j],thick,f.n,0),put(core[j],thick,f.n,r),put(core[i],thick,f.n,r))
  }
  const face=core.map(p=>put(p,thick,f.n,r||.06))
  for(const [a,b,c] of ears(core))mesh.tri(face[a],face[b],face[c])
  return mesh
}
// A frame between two outlines with the same number of corners. Its inner wall
// goes down to `floor`.
export function ring(f,outer,inner,thick,{base=0,floor=0,bevel=.004,l=lot()}={}){
  const mesh=new Mesh(),n=outer.length,put=(p,z,N,e)=>vertex(at(f,p[0],p[1],z),N,e,l)
  if(!fine)bevel=0
  const o=inset(outer,bevel),i2=inset(inner,-bevel)
  for(let i=0;i<n;i++){
    const j=(i+1)%n,side=(a,b,s)=>{const x=b[1]-a[1],y=a[0]-b[0],w=Math.hypot(x,y)||1;return f.u.map((u,k)=>s*(u*x+f.v[k]*y)/w)}
    const N=side(outer[i],outer[j],1),M=side(inner[i],inner[j],-1),half=v=>unit(...v.map((x,k)=>x+f.n[k]))
    mesh.quad(put(outer[i],base,N,.03),put(outer[j],base,N,.03),put(outer[j],thick-bevel,N,0),put(outer[i],thick-bevel,N,0))
    mesh.quad(put(outer[i],thick-bevel,half(N),0),put(outer[j],thick-bevel,half(N),0),put(o[j],thick,half(N),0),put(o[i],thick,half(N),0))
    mesh.quad(put(o[i],thick,f.n,.008),put(o[j],thick,f.n,.008),put(i2[j],thick,f.n,.008),put(i2[i],thick,f.n,.008))
    mesh.quad(put(i2[i],thick,half(M),0),put(i2[j],thick,half(M),0),put(inner[j],thick-bevel,half(M),0),put(inner[i],thick-bevel,half(M),0))
    mesh.quad(put(inner[i],thick-bevel,M,0),put(inner[j],thick-bevel,M,0),put(inner[j],floor,M,.03),put(inner[i],floor,M,.03))
  }
  return mesh
}
export function pane(f,outline,z=0){
  const o=area(outline)<0?[...outline].reverse():outline,mesh=new Mesh()
  const v=o.map(p=>vertex(at(f,p[0],p[1],z),f.n,p[0],p[1]))
  for(const [a,b,c] of ears(o))mesh.tri(v[a],v[b],v[c])
  return mesh
}
// A plain box in the coordinates of a wall, all six sides, no bevel.
export function brick(f,[x,y,z],[w,h,d],l=lot()){
  const mesh=new Mesh(),half=[w/2,h/2,d/2],axes=[f.u,f.v,f.n],middle=[x,y,z]
  for(let k=0;k<3;k++)for(const s of [-1,1]){
    const i=(k+1)%3,j=(k+2)%3,N=axes[k].map(v=>v*s)
    const corner=(a,b)=>{
      const p=[...middle]
      p[k]+=s*half[k];p[i]+=a*half[i];p[j]+=b*half[j]
      return vertex(at(f,...p),N,.02,l)
    }
    mesh.quad(corner(-1,-1),corner(1,-1),corner(1,1),corner(-1,1))
  }
  return mesh
}

// Turned pieces: [radius, height] pairs around the normal of the wall.
export const stand=(f,profile,n=12,options)=>set(f,worn(lathe(profile,fine?n:Math.min(n,8),options).turned(0,Math.PI/2),.012))
export const disc=(f,r,h,n=12,b=Math.min(.004,h*.4))=>stand(f,[[r,0],[r,h-b],[r-b,h],[r-b,h],[0,h]],n)
export const rivet=(f,r=.009,h=.006,n=5)=>fine?stand(f,[[r,0],[r*.72,h*.8],[0,h]],n):null
export const bolt=(f,r=.012,h=.011)=>fine?stand(f,[[r*1.12,0],[r*.98,h],[r*.98,h],[0,h]],6):null
export const bolts=(f,points,r,h)=>points.map(([x,y,z=0])=>bolt(shifted(f,x,y,z),r,h))
export const rivets=(f,points,r,h)=>points.map(([x,y,z=0])=>rivet(shifted(f,x,y,z),r,h))
// n points from a to b, both ends included.
export const row=(a,b,n)=>steps(0,1,n-1).map(t=>a.map((x,k)=>mix(x,b[k],t)))
// Points along the outline of a rectangle, d inside its edge.
export function around(x0,x1,y0,y1,d,nx,ny){
  const a=[x0+d,y0+d],b=[x1-d,y0+d],c=[x1-d,y1-d],e=[x0+d,y1-d]
  return [...row(a,b,nx),...row(e,c,nx),...row(a,e,ny).slice(1,-1),...row(b,c,ny).slice(1,-1)]
}

// Rounds the corners of a line through space.
export function softened(points,r,k=3){
  if(points.length<3)return points
  const out=[points[0]]
  for(let i=1;i<points.length-1;i++){
    const p=points[i],to=q=>{
      const d=q.map((x,j)=>x-p[j]),l=Math.hypot(...d)
      return p.map((x,j)=>x+d[j]/l*Math.min(r,l*.48))
    }
    const a=to(points[i-1]),b=to(points[i+1])
    for(let j=0;j<=k;j++){
      const t=j/k,s=1-t
      out.push(p.map((x,m)=>s*s*a[m]+2*s*t*x+t*t*b[m]))
    }
  }
  return [...out,points.at(-1)]
}
export function tube(points,r,{n=6,bend=0,k=3,caps=true,edge=.012}={}){
  if(!fine){n=Math.min(n,4);k=1}
  const path=bend?softened(points,bend,k):points,mesh=new Mesh(),l=lot(),last=path.length-1
  const radius=typeof r==='function'?r:()=>r
  const along=path.map((_,i)=>unit(...plus(path[Math.min(last,i+1)],path[Math.max(0,i-1)],-1)))
  let side=unit(...cross(along[0],Math.abs(along[0][1])<.8?[0,1,0]:[1,0,0]))
  let before=null
  for(let i=0;i<=last;i++){
    side=unit(...plus(side,along[i],-dot(side,along[i])))
    const up=cross(along[i],side),R=radius(i/last)
    const loop=Array.from({length:n+1},(_,j)=>{
      const a=TAU*j/n,N=side.map((x,m)=>x*Math.cos(a)+up[m]*Math.sin(a))
      return vertex(plus(path[i],N,R),N,edge,l)
    })
    if(before)for(let j=0;j<n;j++)mesh.quad(before[j],loop[j],loop[j+1],before[j+1])
    if(caps&&(i===0||i===last)){
      const N=along[i].map(x=>i?x:-x),v=loop.map(p=>vertex(p,N,.004,l))
      for(let j=2;j<n;j++)mesh.tri(v[0],v[j-1],v[j])
    }
    before=loop
  }
  return mesh
}
// The bead of a weld between two plates: lumps in a row, `n` looks out of the
// corner that it fills.
export function weld(points,n,r=.009,pitch=.045){
  const mesh=new Mesh(),l=lot(),N=unit(...n)
  if(!fine)return mesh
  for(let s=1;s<points.length;s++){
    const a=points[s-1],b=points[s],long=Math.hypot(...plus(b,a,-1)),count=Math.max(2,Math.round(long/pitch))
    const along=unit(...plus(b,a,-1)),side=cross(N,along)
    let last=null
    for(let i=0;i<=count;i++){
      const p=a.map((x,k)=>mix(x,b[k],i/count)),high=r*(i%2?.95:.6),wide=r*(i%2?1.25:.95)
      const tilt=i%2?.0:.35
      const loop=[[-wide,-r*.4,-.95,.3],[0,high,0,1],[wide,-r*.4,.95,.3]].map(([x,y,nx,ny])=>
        vertex(p.map((v,k)=>v+side[k]*x+N[k]*y),unit(...p.map((_,k)=>side[k]*nx+N[k]*ny+along[k]*tilt)),.014,l))
      if(last)for(let j=0;j<2;j++)mesh.quad(last[j],loop[j],loop[j+1],last[j+1])
      last=loop
    }
  }
  return mesh
}
// A lump of cloth: a brick with soft corners that sags and bulges.
export function sack([w,h,d],{e=.45,bulge=.06,nu=16,nv=8,seed=1}={}){
  const power=t=>Math.sign(t)*Math.abs(t)**e
  const mesh=sheet(steps(0,TAU,nu),steps(-Math.PI/2+.001,Math.PI/2-.001,nv),(u,v)=>{
    const c=power(Math.cos(v)),lump=1+bulge*Math.sin(u*3+seed*2.1)*Math.cos(v*4+seed)+bulge*.6*Math.sin(u*7+v*5+seed*4)
    const y=power(Math.sin(v))
    return [w*.5*c*power(Math.sin(u))*lump,h*.5*y*(1+bulge*.4*Math.sin(u*2+seed)),d*.5*c*power(Math.cos(u))*lump]
  },{h:.01,k:.01})
  return mesh
}
