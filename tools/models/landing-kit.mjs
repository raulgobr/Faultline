import {Mesh,block,cross,merge,sheet,steps,unit,vertex} from '../../src/game/automotive-mesh.js'
import {TAU,gather,measure as kitMeasure,pointAt,tubeMesh} from './kit-core.mjs'

// What the landing craft and the motor boat have in common: thin plating, rust,
// tyres, painted figures. Bow along +X, starboard +Z, metres.
export class Build{
  constructor(fine){this.fine=fine;this.list=[]}
  put(finish,...meshes){
    for(const mesh of meshes)this.list.push([finish,mesh])
    return this
  }
  // Pieces of the kit, or another build.
  add(...lists){
    for(const list of lists)this.list.push(...(list.list??list))
    return this
  }
  get parts(){return gather(this.list)}
}
// A box without bevels, for whatever is too small to show them.
export function brick([x,y,z],[w,h,d]){
  const mesh=new Mesh(),c=[x,y,z],half=[w/2,h/2,d/2]
  for(let k=0;k<3;k++)for(const s of [-1,1]){
    const i=(k+1)%3,j=(k+2)%3,n=[0,0,0]
    n[k]=s
    const at=(a,b)=>{const p=c.slice();p[k]+=s*half[k];p[i]+=a*half[i];p[j]+=b*half[j];return vertex(p,n,(a+1)/2,(b+1)/2)}
    mesh.quad(at(-1,-1),at(1,-1),at(1,1),at(-1,1))
  }
  return mesh
}
export const cube=(fine,at,size,bevel=.01)=>fine?block(at,size,bevel):brick(at,size)
export const rod=(a,b,r,n=8,caps=true)=>tubeMesh([a,b],r,{n,caps})
export const quad=(a,b,c,d,n)=>{
  const mesh=new Mesh(),normal=n??unit(...cross(b.map((x,k)=>x-a[k]),d.map((x,k)=>x-a[k])))
  mesh.quad(...[a,b,c,d].map(p=>vertex(p,normal,p[0],p[1])))
  return mesh
}
// The same on the port side.
export const mirrorZ=mesh=>{
  const out=mesh.map(v=>{v[2]=-v[2];v[5]=-v[5]})
  for(let i=0;i<out.v.length;i+=3)[out.v[i+1],out.v[i+2]]=[out.v[i+2],out.v[i+1]]
  return out
}
export const mirrored=parts=>parts.map(([f,m])=>[f,mirrorZ(m)])
export const random=seed=>k=>{const x=Math.sin(seed*127.1+k*311.7)*43758.5453;return x-Math.floor(x)}

// Plating between frames `pitch` apart: it has sunk a little in every field.
export const plating=(x0,x1,y0,y1,z,{pitch=.7,dent=.012,rows=5,cols=4,from=x0}={})=>{
  const n=Math.max(1,Math.round((x1-x0)/pitch*cols))
  return sheet(steps(x0,x1,n),steps(y0,y1,rows),(x,y)=>[x,y,
    z-dent*Math.sin(Math.PI*(x-from)/pitch)**2*Math.sin(Math.PI*Math.min(1,Math.max(0,(y-y0)/(y1-y0))))**2])
}
// Threads of rust that run down a wall from (x,y). Flat, facing +Z.
export function runs(x,y,z,width,length,seed=1,n=5){
  const mesh=new Mesh(),f=random(seed),up=[0,0,1]
  for(let i=0;i<n;i++){
    const a=x+(f(i)-.5)*width,l=length*(.35+.65*f(i+20)),w=width*(.05+.12*f(i+40)),lift=z+i*.0004
    const at=(u,v)=>vertex([a+u*w,y-v*l,lift],up,a+u*w,y-v*l)
    mesh.quad(at(-.5,.4),at(.45,.4),at(.5,0),at(-.6,0))
    mesh.quad(at(-.22,.8),at(.2,.8),at(.45,.4),at(-.5,.4))
    mesh.tri(at(-.22,.8),at(.02,1),at(.2,.8))
  }
  return mesh
}
// A ragged spot where the paint has gone. Flat, facing +Z.
export function spot(x,y,z,w,h,seed=1,n=11){
  const mesh=new Mesh(),f=random(seed),up=[0,0,1],middle=vertex([x,y,z],up,x,y)
  const ring=Array.from({length:n},(_,i)=>{
    const a=i*TAU/n,r=.55+.45*f(i),p=[x+Math.cos(a)*w*.5*r,y+Math.sin(a)*h*.5*r,z]
    return vertex(p,up,p[0],p[1])
  })
  for(let i=0;i<n;i++)mesh.tri(middle,ring[i],ring[(i+1)%n])
  return mesh
}
// The same lying on a deck.
export const flat=(mesh,y=0)=>mesh.turned(0,-Math.PI/2).moved(0,y,0)
// A weld bead along a line, cheap enough to run around every plate.
export const bead=(a,b,r=.006)=>tubeMesh([a,b],r,{n:4,caps:false})

// A lorry tyre that hangs on the side of a hull, axle along z.
export function tyre(r=.44,w=.24,n=20){
  const profile=[[r*.58,-w*.4],[r*.7,-w*.5],[r*.92,-w*.44],[r,-w*.28],[r,w*.28],[r*.92,w*.44],[r*.7,w*.5],[r*.58,w*.4],[r*.54,0],[r*.58,-w*.4]]
  const mesh=sheet(steps(0,TAU,n),steps(0,profile.length-1,profile.length-1),(a,t)=>{
    const i=Math.min(profile.length-2,Math.max(0,Math.floor(t))),k=t-i,[p,q]=[profile[i],profile[i+1]],x=p[0]+(q[0]-p[0])*k
    return [Math.cos(a)*x,Math.sin(a)*x,p[1]+(q[1]-p[1])*k]
  },{h:.01,k:.01})
  const lugs=new Mesh()
  for(let i=0;i<n;i++)for(const s of [-1,1])lugs.add(brick([r+.004,0,s*w*.17],[.024,r*.17,w*.24]).turned(2,(i+(s>0?.5:0))*TAU/n))
  return merge(mesh,lugs)
}
const GLYPHS={
  A:'0,0 0,4.6 1.2,6 2.8,6 4,4.6 4,0|0,2.5 4,2.5',B:'0,0 0,6 3,6 4,5 4,4 3,3.1 0,3.1|3,3.1 4,2.2 4,1 3,0 0,0',C:'4,4.8 3,6 1,6 0,5 0,1 1,0 3,0 4,1.2',
  D:'0,0 0,6 2.6,6 4,4.6 4,1.4 2.6,0 0,0',E:'4,6 0,6 0,0 4,0|0,3.1 3.2,3.1',G:'4,4.8 3,6 1,6 0,5 0,1 1,0 3,0 4,1 4,2.8 2.2,2.8',H:'0,0 0,6|4,0 4,6|0,3.1 4,3.1',
  I:'2,0 2,6',K:'0,0 0,6|4,6 0,2.6|1.3,3.7 4,0',L:'0,6 0,0 4,0',M:'0,0 0,6 2,3 4,6 4,0',N:'0,0 0,6 4,0 4,6',O:'1,0 0,1 0,5 1,6 3,6 4,5 4,1 3,0 1,0',
  P:'0,0 0,6 3,6 4,5 4,3.9 3,2.9 0,2.9',R:'0,0 0,6 3,6 4,5 4,4 3,3.1 0,3.1|2,3.1 4,0',S:'4,5 3,6 1,6 0,5 0,4 1,3.1 3,3.1 4,2.2 4,1 3,0 1,0 0,1',T:'0,6 4,6|2,6 2,0',
  U:'0,6 0,1 1,0 3,0 4,1 4,6',V:'0,6 2,0 4,6',W:'0,6 1,0 2,3.4 3,0 4,6',X:'0,0 4,6|0,6 4,0',Y:'0,6 2,3 4,6|2,3 2,0',
  0:'1,0 0,1 0,5 1,6 3,6 4,5 4,1 3,0 1,0',1:'.8,4.8 2.2,6 2.2,0',2:'0,5 1,6 3,6 4,5 4,3.8 0,0 4,0',3:'0,5 1,6 3,6 4,5 4,4 3,3.1 1.6,3.1|3,3.1 4,2.2 4,1 3,0 1,0 0,1',
  4:'3,0 3,6 0,2 4,2',5:'4,6 0,6 0,3.5 3,3.5 4,2.6 4,1 3,0 0,0',6:'4,5 3,6 1,6 0,5 0,1 1,0 3,0 4,1 4,2.4 3,3.3 0,3.3',7:'0,6 4,6 1.4,0','-':'.8,3 3.2,3'
}
// Block capitals as they are painted on ships, facing +Z, centred on x.
export function lettering(text,height,{x=0,y=0,z=0,bold=.16}={}){
  const k=height/6,step=5.5*k,mesh=new Mesh(),from=x-((text.length-1)*step+4*k)/2,w=height*bold/2,n=[0,0,1]
  ;[...text].forEach((letter,i)=>{
    for(const line of GLYPHS[letter]?.split('|')??[]){
      const dots=line.split(' ').map(p=>p.split(',').map(Number)).map(([a,b])=>[from+i*step+a*k,y+b*k])
      for(let j=1;j<dots.length;j++){
        const [a,b]=[dots[j-1],dots[j]],l=Math.hypot(b[0]-a[0],b[1]-a[1])||1,u=(b[0]-a[0])/l*w,v=(b[1]-a[1])/l*w
        mesh.quad(...[[a[0]-u+v,a[1]-v-u],[b[0]+u+v,b[1]+v-u],[b[0]+u-v,b[1]+v+u],[a[0]-u-v,a[1]-v+u]].map(p=>vertex([...p,z+j*.0003],n,...p)))
      }
    }
  })
  return mesh
}
// Coil of rope lying flat.
export function coil(r=.28,turns=4,layers=2,thick=.02){
  const points=[],n=14
  for(let l=0;l<layers;l++)for(let i=0;i<turns*n;i++){
    const t=i/(turns*n),q=l%2?r*.45+r*.55*t:r-r*.55*t
    points.push([Math.cos(i*TAU/n)*q,thick*(1+l*1.8),Math.sin(i*TAU/n)*q])
  }
  return tubeMesh(points,thick,{n:5})
}
// Lifebuoy facing +Z: ring, bands and grab line.
export function lifebuoy(r=.36,n=20){
  const round=(q,t,m,from=0,to=TAU)=>tubeMesh(steps(from,to,m).map(a=>[Math.cos(a)*q,Math.sin(a)*q,.06]),t,{n:8,caps:false})
  const line=tubeMesh(steps(0,TAU,32).map(a=>{const q=r+.012+.03*Math.abs(Math.sin(a*2));return [Math.cos(a+TAU/8)*q,Math.sin(a+TAU/8)*q,.06]}),.007,{n:4,caps:false})
  return [['ring',round(r-.055,.055,n)],['bands',merge(...[0,1,2,3].map(i=>round(r-.055,.0585,4,(i+.5)*TAU/4-.15,(i+.5)*TAU/4+.15)))],['line',line]]
}

// Chain as light as it can be: links of six corners, every other one on edge.
export function links(path,pitch=.09,r=.011){
  const total=kitMeasure(path),n=Math.max(2,Math.round(total/pitch)),mesh=new Mesh(),half=total/n/2+r,w=pitch*.32
  for(let i=0;i<n;i++){
    const {p,dir}=pointAt(path,total*(i+.5)/n),side=unit(...cross(Math.abs(dir[1])>.9?[1,0,0]:[0,1,0],dir)),up=cross(dir,side),across=i%2?side:up
    mesh.add(tubeMesh([[-half+w,-w],[half-w,-w],[half,0],[half-w,w],[-half+w,w],[-half,0]].map(([a,b])=>p.map((x,k)=>x+dir[k]*a+across[k]*b)),r,{n:4,closed:true}))
  }
  return mesh
}
export const loop=(r,thick,n=12,sides=5)=>tubeMesh(steps(0,TAU,n).slice(0,-1).map(a=>[Math.cos(a)*r,Math.sin(a)*r,0]),thick,{n:sides,closed:true})
