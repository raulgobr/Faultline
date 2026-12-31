import {ShapeUtils,Vector2} from 'three'
import {Mesh,vertex,unit,cross,mix,lathe,sweep} from '../../src/game/automotive-mesh.js'

// Small pieces that every truck is put together from. All in metres, and as few
// triangles as the eye allows at two metres: a lorry carries hundreds of them.
const minus=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]]
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2]
const along=(p,n,d)=>[p[0]+n[0]*d,p[1]+n[1]*d,p[2]+n[2]*d]

// Everything with the same finish goes into one mesh.
export class Model{
  constructor(){this.meshes=new Map()}
  put(finish,...meshes){
    if(!this.meshes.has(finish))this.meshes.set(finish,new Mesh())
    this.meshes.get(finish).add(...meshes)
    return this
  }
  // The same piece on both sides of the truck.
  pair(finish,...meshes){return this.put(finish,...meshes,...meshes.map(m=>m.mirrored()))}
  include(other,edit=m=>m){
    for(const [finish,mesh] of other.meshes)this.put(finish,edit(mesh))
    return this
  }
  get triangles(){return [...this.meshes.values()].reduce((n,m)=>n+m.triangles,0)}
  parts(){return [...this.meshes].filter(([,m])=>m.v.length).map(([finish,m])=>[finish,upright(m)])}
}
// Where a sheet runs together in one point, that corner faces nowhere. It takes
// the direction of its triangle.
function upright(mesh){
  const out=new Mesh()
  for(let i=0;i<mesh.v.length;i+=3){
    const t=mesh.v.slice(i,i+3),n=unit(...cross(minus(t[1],t[0]),minus(t[2],t[0])))
    for(const v of t)out.v.push(Math.hypot(v[3],v[4],v[5])>.5?v:[...v.slice(0,3),...n,...v.slice(6)])
  }
  return out
}

// A box with sharp edges. `hidden` names the faces nobody sees: x, y, z towards
// plus, X, Y, Z towards minus.
export function cube([x,y,z],[w,h,d],hidden=''){
  const mesh=new Mesh(),c=[x,y,z],half=[w/2,h/2,d/2]
  for(let k=0;k<3;k++)for(const s of [1,-1]){
    if(hidden.includes((s>0?'xyz':'XYZ')[k]))continue
    const i=(k+1)%3,j=(k+2)%3,n=[0,0,0]
    n[k]=s
    const at=(p,q)=>{
      const v=c.slice()
      v[k]+=s*half[k];v[i]+=p*half[i];v[j]+=q*half[j]
      return vertex(v,n,p*half[i],q*half[j])
    }
    mesh.quad(at(-1,-1),at(1,-1),at(1,1),at(-1,1))
  }
  return mesh
}

// Turns something modelled along Y so that it points along x, y, z or against X, Y, Z.
export const aim=(mesh,axis,[x,y,z]=[0,0,0])=>{
  const turned=axis==='y'?mesh:axis==='Y'?mesh.turned(0,Math.PI):axis==='x'?mesh.turned(2,-Math.PI/2):
    axis==='X'?mesh.turned(2,Math.PI/2):mesh.turned(0,axis==='z'?Math.PI/2:-Math.PI/2)
  return turned.moved(x,y,z)
}
export const spin=(profile,n,axis,at,options)=>aim(lathe(profile,n,options),axis,at)
// A short cylinder that stands on `at`. Only the end that can be seen is closed.
export const can=(at,axis,r,h,n=10,{bevel=0,foot=false}={})=>spin([
  ...(foot?[[0,0],[r,0]]:[]),[r,0],...(bevel?[[r,h-bevel],[r-bevel,h]]:[[r,h]]),[r-bevel,h],[0,h]],n,axis,at)
export const bolt=(at,axis,r=.011,h=.008)=>can(at,axis,r,h,6)

// Corners of a pipe are bent, not mitred.
export function bent(points,radius,k=4){
  const out=[points[0]]
  for(let i=1;i<points.length-1;i++){
    const p=points[i],reach=q=>{
      const l=Math.hypot(...minus(q,p)),d=Math.min(radius,l*.48)/l
      return p.map((x,j)=>mix(x,q[j],d))
    }
    const a=reach(points[i-1]),b=reach(points[i+1])
    for(let s=0;s<=k;s++){
      const t=s/k,u=1-t
      out.push(p.map((x,j)=>u*u*a[j]+2*u*t*x+t*t*b[j]))
    }
  }
  return [...out,points[points.length-1]]
}
// A pipe, rail or hose through points in space.
export function tube(points,r,{n=8,bend=0,steps:k=bend<.07?2:4,caps=true,closed=false}={}){
  const path=bend?bent(points,bend,k):points,count=path.length,mesh=new Mesh(),rings=[]
  let side=null,length=0
  for(let i=0;i<count;i++){
    const a=path[closed?(i+count-1)%count:Math.max(0,i-1)],b=path[closed?(i+1)%count:Math.min(count-1,i+1)]
    const way=unit(...minus(b,a))
    if(!side)side=Math.abs(way[1])<.9?[0,1,0]:[1,0,0]
    side=unit(...along(side,way,-dot(side,way)))
    const up=cross(way,side)
    if(i)length+=Math.hypot(...minus(path[i],path[i-1]))
    rings.push({way,ring:Array.from({length:n+1},(_,j)=>{
      const t=j/n*Math.PI*2,m=side.map((x,q)=>x*Math.cos(t)+up[q]*Math.sin(t))
      return vertex(along(path[i],m,r),m,j/n,length)
    })})
  }
  for(let i=0;i<(closed?count:count-1);i++){
    const a=rings[i].ring,b=rings[(i+1)%count].ring
    for(let j=0;j<n;j++)mesh.quad(a[j],b[j],b[j+1],a[j+1])
  }
  if(caps&&!closed)for(const [i,s] of [[0,-1],[count-1,1]]){
    const {way,ring}=rings[i],m=way.map(x=>x*s),flat=ring.slice(0,n).map(v=>vertex(v,m,v[6],v[7]))
    for(let j=2;j<n;j++)mesh.tri(flat[0],flat[j-1],flat[j])
  }
  return mesh
}
// A coil of hose around the axis, as it hangs behind a cab or lies on a reel.
export function coil([x,y,z],axis,radius,length,turns,r,{n=6,around=12}={}){
  const points=Array.from({length:turns*around+1},(_,i)=>{
    const t=i/around*Math.PI*2
    return [radius*Math.cos(t),length*(i/(turns*around)-.5),radius*Math.sin(t)]
  })
  return aim(tube(points,r,{n}),axis,[x,y,z])
}

// A flat plate with this outline in x and y, facing +z. The outline may be concave.
export function plate(outline,depth=.004,{back=false}={}){
  const mesh=new Mesh(),n=outline.length,flat=outline.map(([x,y])=>new Vector2(x,y))
  const area=ShapeUtils.area(flat),points=area<0?outline.slice().reverse():outline
  const shape=area<0?flat.slice().reverse():flat
  const corners=(z,s)=>points.map(([x,y])=>vertex([x,y,z],[0,0,s],x,y))
  const front=corners(depth,1),rear=back?corners(0,-1):null
  for(const [a,b,c] of ShapeUtils.triangulateShape(shape,[])){
    mesh.tri(front[a],front[b],front[c])
    if(back)mesh.tri(rear[a],rear[b],rear[c])
  }
  if(depth)for(let i=0;i<n;i++){
    const p=points[i],q=points[(i+1)%n],m=unit(q[1]-p[1],p[0]-q[0],0)
    mesh.quad(vertex([p[0],p[1],0],m),vertex([q[0],q[1],0],m),vertex([q[0],q[1],depth],m),vertex([p[0],p[1],depth],m))
  }
  return mesh
}
export function soft(w,h,r,k=3,x=0,y=0){
  const out=[]
  for(const [sx,sy,from] of [[1,1,0],[-1,1,1],[-1,-1,2],[1,-1,3]])for(let i=0;i<=k;i++){
    const t=(from+i/k)*Math.PI/2
    out.push([x+sx*(w/2-r)+r*Math.cos(t),y+sy*(h/2-r)+r*Math.sin(t)])
  }
  return out
}

// Rolled and pressed profiles along a straight or bent line.
export const beam=(w,h)=>[[-w/2,0,-1,0],[-w/2,h,-1,0],[-w/2,h,0,1],[w/2,h,0,1],[w/2,h,1,0],[w/2,0,1,0],[w/2,0,0,-1],[-w/2,0,0,-1]]
export const run=(points,section,up=[0,1,0],options={caps:true})=>sweep(points.map(p=>vertex(p,up)),section,options)
