// What the models of Fort Calder and Ironside Docks are built of, on top of the
// shared kit: plain boxes, beams between two points, corrugated sheets, railings,
// stairs, lattice girders, sacks and letters. Everything is in metres.
import {readFileSync} from 'node:fs'
import {ShapeUtils} from 'three'
import {FontLoader} from 'three/addons/loaders/FontLoader.js'
import {FINISH as F} from '../../src/game/finishes.js'
import {Mesh,block,cross,merge,pod,sheet,steps,unit,vertex} from '../../src/game/automotive-mesh.js'
import * as kit from './kit.mjs'

export {F,kit,Mesh,merge,sheet,steps,vertex,block,pod}
export const TAU=Math.PI*2,SIDES=[-1,1],HALF=Math.PI/2

// Twelve triangles with sharp edges, for everything whose edges nobody sees.
export function slab(x,y,z,w,h,d){
  const m=new Mesh(),c=[x,y,z],half=[w/2,h/2,d/2]
  for(let k=0;k<3;k++)for(const s of SIDES){
    const i=(k+1)%3,j=(k+2)%3,n=[0,0,0]
    n[k]=s
    const at=(a,b)=>{
      const p=c.slice()
      p[k]+=s*half[k];p[i]+=a*half[i];p[j]+=b*half[j]
      return vertex(p,n,p[i],p[j])
    }
    m.quad(at(-1,-1),at(1,-1),at(1,1),at(-1,1))
  }
  return m
}
// Turn something that stands along +Y from 0 to 1 metre so that it runs from a to b.
function between(mesh,a,b,up=[0,1,0]){
  const d=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],l=Math.hypot(...d),y=unit(...d)
  const hint=Math.abs(y[0]*up[0]+y[1]*up[1]+y[2]*up[2])>.97?[1,0,0]:up,x=unit(...cross(hint,y)),z=cross(x,y)
  return mesh.map(v=>{
    const [p,q,r,n,o,t]=v,s=q*l
    for(let k=0;k<3;k++){
      v[k]=a[k]+x[k]*p+y[k]*s+z[k]*r
      v[3+k]=x[k]*n+y[k]*o+z[k]*t
    }
  })
}
// A square bar, `w` across and `h` high, from one point to another.
export const beam=(a,b,w,h=w,up)=>between(slab(0,.5,0,w,1,h),a,b,up)
// The same as a rolled section: two flanges and a web.
export const girder=(a,b,w,h,t=.016,up)=>between(merge(slab(0,.5,h/2-t/2,w,1,t),slab(0,.5,t/2-h/2,w,1,t),slab(0,.5,0,t,1,h-2*t)),a,b,up)

// An open profile [x,z] drawn upright from y0 to y1. Every fold keeps its edge.
export function profiled(line,y0,y1,rows=1,push=null){
  const m=new Mesh(),ys=steps(y0,y1,rows)
  for(let i=1;i<line.length;i++){
    const [x0,z0]=line[i-1],[x1,z1]=line[i],n=unit(z0-z1,0,x1-x0)
    const at=(x,z,y)=>{
      const p=[x,y,z]
      if(push)push(p)
      return vertex(p,n,x,y)
    }
    for(let k=1;k<ys.length;k++)m.quad(at(x0,z0,ys[k-1]),at(x1,z1,ys[k-1]),at(x1,z1,ys[k]),at(x0,z0,ys[k]))
  }
  return m
}
// Trapezoid ribs with the pitch and the phase that the paint of cargo.js has.
export function ribs(from,to,pitch,deep){
  const line=[[from,0]]
  for(let n=Math.floor(from/pitch)-1;n<=Math.ceil(to/pitch);n++)for(const [t,z] of [[-.3,0],[-.18,-deep],[.18,-deep],[.3,0]]){
    const x=(n+.5+t)*pitch
    if(x>from+.01&&x<to-.01)line.push([x,z])
  }
  line.push([to,0])
  return line
}
// Turned from +Z towards the side it is meant for: 0 +z, 1 +x, 2 -z, 3 -x, or up.
export const facing=(mesh,side)=>side==='up'?mesh.turned(0,-HALF):side?mesh.turned(1,side*HALF):mesh
export const flatDisc=(r,n=8,squash=1)=>{
  const m=new Mesh(),at=i=>vertex([Math.cos(i/n*TAU)*r,Math.sin(i/n*TAU)*r*squash,0],[0,0,1],i/n,0)
  for(let i=1;i<n-1;i++)m.tri(at(0),at(i),at(i+1))
  return m
}

// A pillow of sand with a flat belly.
export const sack=(x,y,z,w,h,d,nu=10,nv=5)=>pod([x,y,z],[w,h,d],.55,nu,nv)

// A list of [finish, mesh]. `fine` tells whether the close-up is being built.
export class Model{
  constructor(fine){this.fine=fine;this.parts=[]}
  put(f,...meshes){for(const m of meshes)this.parts.push([f,m]);return this}
  add(parts,o){this.parts.push(...(o?kit.place(parts,o):parts));return this}
  slab(f,x,y,z,w,h,d){return this.put(f,slab(x,y,z,w,h,d))}
  // Bevelled where it is seen from close by, plain otherwise.
  box(f,x,y,z,w,h,d,b=.012){return this.put(f,this.fine?block([x,y,z],[w,h,d],b):slab(x,y,z,w,h,d))}
  beam(f,a,b,w,h=w,up){return this.put(f,beam(a,b,w,h,up))}
  girder(f,a,b,w,h,t,up){return this.put(f,this.fine?girder(a,b,w,h,t,up):beam(a,b,w*.8,h,up))}
  bar(f,a,b,r,n=this.fine?8:4,caps=false){return this.put(f,kit.tubeMesh([a,b],r,{n,caps}))}
  tube(f,path,r,n=this.fine?7:4,o={}){return this.put(f,kit.tubeMesh(path,r,{n,caps:false,...o}))}
  // Round things that stand: [radius,height] pairs.
  spin(f,profile,n=this.fine?20:10,x=0,y=0,z=0){return this.put(f,kit.spin(profile,n).moved(x,y,z))}
  drum(f,x,y,z,r,h,n=this.fine?20:10){return this.spin(f,[[0,-h/2],[r,-h/2],[r,h/2],[0,h/2]],n,x,y,z)}
  // Round things that lie along x or z.
  axle(f,x,y,z,r,w,n=this.fine?20:10,axis=0){
    const m=kit.spin([[0,-w/2],[r,-w/2],[r,w/2],[0,w/2]],n)
    return this.put(f,(axis?m.turned(0,HALF):m.turned(2,HALF)).moved(x,y,z))
  }
  bolts(points,out,r=.018,f=F.STEEL){
    if(this.fine)for(const at of points)this.add(bolt({r,at,out,n:6,washer:false,finish:f}))
    return this
  }
  // Pieces that only the close-up has.
  near(build){if(this.fine)build(this);return this}
  far(build){if(!this.fine)build(this);return this}
  // The same once more on the other side.
  twice(axis,build){
    const m=new Model(this.fine)
    build(m)
    this.parts.push(...m.parts,...kit.mirror(m.parts,axis))
    return this
  }
  // Four copies, a quarter turn each.
  four(build){return this.around(4,build)}
  around(n,build){
    const m=new Model(this.fine)
    build(m)
    for(let k=0;k<n;k++)this.add(m.parts,{yaw:k*TAU/n})
    return this
  }
  // A handrail along points [x,y,z], with a knee rail, posts and a kick plate.
  rail(f,path,{high=1.05,gap=1.5,kick=true,r=.021}={}){
    const n=this.fine?6:3,up=h=>path.map(([x,y,z])=>[x,y+h,z])
    this.tube(f,up(high),r,n)
    this.tube(f,up(high*.52),r*.75,n)
    for(let i=1;i<path.length;i++){
      const a=path[i-1],b=path[i],count=Math.max(1,Math.round(Math.hypot(b[0]-a[0],b[1]-a[1],b[2]-a[2])/gap))
      for(let k=i>1?1:0;k<=count;k++){
        const t=k/count,p=a.map((v,j)=>v+(b[j]-v)*t)
        this.beam(f,p,[p[0],p[1]+high,p[2]],.04,.04)
      }
      if(kick&&this.fine)this.beam(f,[a[0],a[1]+.06,a[2]],[b[0],b[1]+.06,b[2]],.008,.12)
    }
    return this
  }
  // Steps between two points on stringers, `w` wide across `side`.
  stair(f,a,b,w,side=[1,0,0],step=.24){
    const n=Math.max(2,Math.round((b[1]-a[1])/step)),s=side.map(v=>v*w/2)
    for(const k of SIDES)this.beam(f,a.map((v,j)=>v+s[j]*k),b.map((v,j)=>v+s[j]*k),.03,.2)
    if(!this.fine)return this.beam(f,a,b,w,.05,[side[2],0,-side[0]].some(Boolean)?[0,1,0]:[0,1,0])
    for(let i=1;i<=n;i++){
      const p=a.map((v,j)=>v+(b[j]-v)*(i-.4)/n)
      this.put(f,slab(p[0],p[1],p[2],side[0]?w-.04:.24,.03,side[2]?w-.04:.24))
    }
    return this
  }
  // Four legs with zigzag bracing: a square lattice from y0 to y1, w wide.
  lattice(f,y0,y1,w0,w1,bays,leg=.09,brace=.045){
    const at=(k,t)=>{const w=(w0+(w1-w0)*t)/2,[x,z]=[[-1,-1],[1,-1],[1,1],[-1,1]][k%4];return [x*w,y0+(y1-y0)*t,z*w]}
    for(let k=0;k<4;k++){
      this.beam(f,at(k,0),at(k,1),leg)
      for(let i=0;i<bays;i++){
        const a=i/bays,b=(i+1)/bays
        this.beam(f,at(k+i%2,a),at(k+1-i%2,b),brace)
        if(this.fine)this.beam(f,at(k+1-i%2,a),at(k+i%2,b),brace)
        this.beam(f,at(k,b),at(k+1,b),brace)
      }
    }
    return this
  }
}

// ---- letters, cut from a font that comes with three ----
let font=null
export function letters(text,high,f=F.WHITE,{at=[0,0,0],yaw=0,centre=true}={}){
  font??=new FontLoader().parse(JSON.parse(readFileSync(new URL('../../node_modules/three/examples/fonts/helvetiker_bold.typeface.json',import.meta.url))))
  const m=new Mesh()
  for(const shape of font.generateShapes(text,high)){
    const {shape:outline,holes}=shape.extractPoints(2)
    if(ShapeUtils.area(outline)<0)outline.reverse()
    for(const hole of holes)if(ShapeUtils.area(hole)>0)hole.reverse()
    const all=[outline,...holes].flat()
    for(const tri of ShapeUtils.triangulateShape(outline,holes))m.tri(...tri.map(i=>vertex([all[i].x,all[i].y,0],[0,0,1],all[i].x,all[i].y)))
  }
  const {p}=m.bounds()
  return kit.place([[f,centre?m.moved(-p[0],-p[1],0):m]],{at,yaw})
}

// ---- light versions of what a crane carries by the hundred ----
// They take the same options as those of the kit and are built facing +z.
const hexagon=r=>Array.from({length:6},(_,i)=>[Math.cos(i/6*TAU)*r,Math.sin(i/6*TAU)*r])
export const bolt=({r=.02,finish=F.STEEL,at,out})=>kit.place([[finish,kit.plate(hexagon(r),{z1:r*.8})]],{at,out})
export function ladder({h=3,w=.42,step=.3,stand=.16,cage=false,finish=F.YELLOW,at=[0,0,0],out=[0,0,1],pitch=0}){
  const m=new Model(true)
  for(const s of SIDES)m.slab(finish,s*w/2,h/2,stand,.014,h,.055)
  for(let y=step*.7;y<h-.1;y+=step)m.beam(finish,[-w/2,y,stand],[w/2,y,stand],.026)
  if(stand>.02)for(let y=.4;y<h;y+=2.1)for(const s of SIDES)m.slab(finish,s*(w/2+.01),y,stand/2,.01,.05,stand)
  if(cage){
    const hoop=Array.from({length:8},(_,i)=>{const a=Math.PI*(1-i/7);return [Math.cos(a)*.36,stand+.34+Math.sin(a)*.36]})
    for(let y=2.2;y<h;y+=1.05)for(let i=0;i<7;i++)m.beam(finish,[hoop[i][0],y,hoop[i][1]],[hoop[i+1][0],y,hoop[i+1][1]],.012,.045)
    for(const k of [1,2,5,6])m.slab(finish,hoop[k][0],(h+2.2)/2,hoop[k][1],.035,h-2.2,.01)
  }
  return kit.place(m.parts,{at,out,pitch})
}
export function floodlight({w=.3,h=.22,at,out,finish=F.BLACK}){
  const m=new Model(true)
  m.box(finish,0,0,.06,w,h,.1,.014).slab(F.REFLECTOR,0,0,.112,w*.84,h*.78,.004)
  for(const s of SIDES)m.slab(finish,s*w*.14,0,.115,.01,h*.78,.004)
  m.slab(finish,0,0,.115,w*.84,.01,.004).slab(finish,0,-h*.5-.03,.03,.05,.1,.05)
  return kit.place(m.parts,{at,out})
}
