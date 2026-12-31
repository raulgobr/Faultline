// Tools for everything that hangs on a front: thin iron, sheet metal, cloth and
// leaves. An Iron collects meshes by finish, in metres, in the frame of a bay:
// x to the right, y up from the middle of the storey, z out of the wall, whose
// face is at .18. `fine` is the close-up, without it the same piece is plainer.
import {Mesh,block,cross,lathe,unit,vertex} from '../../src/game/automotive-mesh.js'
import {FINISH} from '../../src/game/finishes.js'
import {bend,tubeMesh} from './kit-core.mjs'

export const F=FINISH,TAU=Math.PI*2,WALL=.18
// The box of a model that is placed by its bay, as in front-fittings.js. A cube,
// because the file stores all three axes with the same reach.
export const BAY_BOX=[[0,0,1],[5.2,5.2,5.2]]
const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]]
export const plus=(a,b,t=1)=>[a[0]+b[0]*t,a[1]+b[1]*t,a[2]+b[2]*t]
export const between=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t)
const NAMES=['l','r','b','t','k','f']

// A box with sharp edges. `skip` names faces nobody can see: l r left and
// right, b t bottom and top, k f back and front.
export function crate([x,y,z],[w,h,d],skip=''){
  const m=new Mesh(),c=[x,y,z],half=[w/2,h/2,d/2]
  for(let k=0;k<3;k++)for(const s of [-1,1]){
    if(skip.includes(NAMES[k*2+(s>0)]))continue
    const i=(k+1)%3,j=(k+2)%3,n=[0,0,0]
    n[k]=s
    const at=(p,q)=>{
      const v=[0,0,0]
      v[k]=c[k]+s*half[k];v[i]=c[i]+p*half[i];v[j]=c[j]+q*half[j]
      return vertex(v,n,(p+1)/2,(q+1)/2)
    }
    m.quad(at(-1,-1),at(1,-1),at(1,1),at(-1,1))
  }
  return m
}
// Lays a mesh that was built around the Y axis along the line from a to b.
export function aim(mesh,a,b,ref){
  const along=unit(...sub(b,a)),r=ref??(Math.abs(along[1])>.9?[1,0,0]:[0,1,0])
  const x=unit(...cross(r,along)),z=cross(x,along),mid=between(a,b,.5)
  return mesh.map(v=>{
    for(const [o,base] of [[0,mid],[3,[0,0,0]]]){
      const [p,q,s]=[v[o],v[o+1],v[o+2]]
      for(let i=0;i<3;i++)v[o+i]=base[i]+x[i]*p+along[i]*q+z[i]*s
    }
  })
}
const reach=(a,b)=>Math.hypot(...sub(b,a))
export function rod(a,b,r,n=6,caps=false){
  const h=reach(a,b)/2,body=[[r,-h],[r,h]]
  return aim(lathe(caps?[[0,-h],[r,-h],...body,[r,h],[0,h]]:body,n),a,b)
}
// Any flat outline, one-sided, with the normal it should have.
export function face(points,n){
  const m=new Mesh(),v=points.map((p,i)=>vertex(p,n,i%2,i>1?1:0))
  for(let i=2;i<v.length;i++)m.tri(v[0],v[i-1],v[i])
  return m
}
// An outline of [out,up] pairs pushed from x0 to x1: angles, trays, brackets.
export function profile(outline,x0,x1,caps=true){
  const m=new Mesh(),n=outline.length
  let area=0
  outline.forEach((p,i)=>{const q=outline[(i+1)%n];area+=p[0]*q[1]-q[0]*p[1]})
  const turn=Math.sign(area)
  outline.forEach((p,i)=>{
    const q=outline[(i+1)%n],l=reach([...p,0],[...q,0])||1,d=[0,(p[0]-q[0])/l*turn,(q[1]-p[1])/l*turn]
    m.quad(vertex([x0,p[1],p[0]],d,0,0),vertex([x0,q[1],q[0]],d,1,0),vertex([x1,q[1],q[0]],d,1,1),vertex([x1,p[1],p[0]],d,0,1))
  })
  if(caps)for(const [x,s] of [[x0,-1],[x1,1]])m.add(face(outline.map(([z,y])=>[x,y,z]),[s,0,0]))
  return m
}

export class Iron{
  constructor(fine=true){this.fine=fine;this.bins=new Map()}
  put(finish,...meshes){
    const bin=this.bins.get(finish)??this.bins.set(finish,new Mesh()).get(finish)
    bin.add(...meshes)
    return this
  }
  // Pieces of the kit come as [finish, mesh] pairs.
  add(parts){for(const [finish,mesh] of parts)this.put(finish,mesh);return this}
  parts(){return [...this.bins]}
  // Solid pieces get a soft edge close up and a sharp one otherwise.
  box(f,x,y,z,w,h,d,bevel=.01,skip=''){
    return this.put(f,this.fine&&bevel?block([x,y,z],[w,h,d],bevel):crate([x,y,z],[w,h,d],skip))
  }
  crate(f,x,y,z,w,h,d,skip=''){return this.put(f,crate([x,y,z],[w,h,d],skip))}
  rod(f,a,b,r,n=8,caps=false){return this.put(f,rod(a,b,r,this.fine?n:Math.max(3,n>>1),caps))}
  // A flat bar from a to b, w wide and h high across `ref`.
  beam(f,a,b,w,h=w,ref){return this.put(f,aim(crate([0,0,0],[w,reach(a,b),h]),a,b,ref))}
  tube(f,points,r,{n=8,turn=0,caps=true}={}){
    return this.put(f,tubeMesh(turn?bend(points,turn,this.fine?5:2):points,r,{n:this.fine?n:Math.max(4,n>>1),caps}))
  }
  lathe(f,x,y,z,outline,n=16){return this.put(f,lathe(outline,this.fine?n:Math.max(6,n>>1)).moved(x,y,z))}
  // A flat ring around the axis d.
  ring(f,p,d,R,r,n=12,m=4){
    const outline=Array.from({length:m+1},(_,i)=>[R+r*Math.sin(TAU*i/m+.4),r*Math.cos(TAU*i/m+.4)])
    return this.put(f,aim(lathe(outline,this.fine?n:Math.max(6,n>>1)),plus(p,d,-.01),plus(p,d,.01)))
  }
  // Hexagon heads along a row of points, d is the way they look.
  bolts(f,points,d,r=.014){
    if(this.fine)for(const p of points)this.put(f,rod(p,plus(p,d,r*1.1),r,6,true))
    return this
  }
}
// One model of the set. The box is that of the part that carries it.
export function model(name,p,s,build,{reach:far=.4,strength=.9,fine=true,...more}={}){
  const k=new Iron(fine)
  build(k)
  return {name,box:{p,s},parts:k.parts(),shade:{reach:far,strength},...more}
}
export {Mesh,lathe,vertex,unit}
