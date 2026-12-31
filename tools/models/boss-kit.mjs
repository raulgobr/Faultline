import {TAU,seeded} from '../../src/game/common.js'
import {FINISH as F} from '../../src/game/finishes.js'
import {Mesh,block,cross,lathe as turnedOn,merge,rounded,unit,vertex} from '../../src/game/automotive-mesh.js'

// The workshop for the close-up of Goliath. Everything is in metres and at the scale of
// the crew that works on it: rungs every thirty centimetres, handles for a glove.
// Small things are made flat in front of the reader (x right, y up, z towards him) and
// then put on a surface with onto().
export {F}
export const minus=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]]
export const plus=(a,b,k=1)=>[a[0]+b[0]*k,a[1]+b[1]*k,a[2]+b[2]*k]
export const between=(a,b,t)=>[0,1,2].map(k=>a[k]+(b[k]-a[k])*t)
export const far=(a,b)=>Math.hypot(...minus(a,b))
export const sides=[-1,1]
export const X=[1,0,0],Y=[0,1,0],Z=[0,0,1]

// Meshes by finish. `fine` is the close-up, else the version for the distance.
export class Body{
  constructor(fine){
    this.fine=fine
    this.sets=new Map()
  }
  add(finish,...meshes){
    let m=this.sets.get(finish)
    if(!m)this.sets.set(finish,m=new Mesh())
    m.add(...meshes)
    return this
  }
  // Another body, moved into the frame of this one.
  put(body,way=m=>m){
    for(const [finish,mesh] of body.sets)this.add(finish,way(mesh))
    return this
  }
  // What `work` builds on the right side is there on the left as well.
  both(work){
    const half=new Body(this.fine)
    work(half)
    return this.put(half).put(half,m=>m.mirrored())
  }
  part(work){
    const body=new Body(this.fine)
    work(body)
    return body
  }
  get parts(){return [...this.sets].filter(([,m])=>m.v.length)}
}

// A surface: a place on it and its two axes, the normal points out of it.
export const face=(at,u,v)=>{
  u=unit(...u)
  const n=unit(...cross(u,v))
  return {at,u,v:cross(n,u),n}
}
export const onto=(mesh,{at,u,v,n})=>mesh.map(p=>{
  for(const o of [0,3]){
    const [a,b,c]=[p[o],p[o+1],p[o+2]]
    for(let k=0;k<3;k++)p[o+k]=u[k]*a+v[k]*b+n[k]*c+(o?0:at[k])
  }
})
export const on=(body,f,work)=>body.put(body.part(work),m=>onto(m,f))
export const spot=({at,u,v,n},x,y,z=0)=>[0,1,2].map(k=>at[k]+u[k]*x+v[k]*y+n[k]*z)
// Flat things wound round an upright cylinder.
export const rolled=(mesh,radius)=>mesh.map(p=>{
  const a=p[0]/radius,c=Math.cos(a),s=Math.sin(a),r=radius+p[2],[nx,nz]=[p[3],p[5]]
  p[0]=r*s;p[2]=r*c
  p[3]=nx*c+nz*s;p[5]=nz*c-nx*s
})
// Along a line: y runs from a to b.
export const along=(a,b,side)=>{
  const v=unit(...minus(b,a)),u=unit(...cross(v,side??(Math.abs(v[1])<.9?Y:Z)))
  return {at:a,u,v,n:cross(u,v)}
}

export const lathe=(...a)=>whole(turnedOn(...a))
export const box=(p,s)=>{
  // Six faces with hard edges, twelve triangles.
  const m=new Mesh(),h=s.map(x=>x*.5)
  for(let k=0;k<3;k++)for(const e of sides){
    const i=(k+1)%3,j=(k+2)%3,n=[0,0,0]
    n[k]=e
    const at=(a,b)=>{
      const q=p.slice()
      q[k]+=e*h[k];q[i]+=a*h[i];q[j]+=b*h[j]
      return vertex(q,n,.3,.5)
    }
    m.quad(at(-1,-1),at(1,-1),at(1,1),at(-1,1))
  }
  return m
}
// What is no plate has no edge to wear off, see goliath.js.
export const whole=m=>m.map(v=>{v[6]=.3;v[7]=.5})
// Boxes with a bevel. On small ones nobody would see it.
export const soft=(p,s,b=.03)=>Math.max(...s)<.36?box(p,s):whole(block(p,s,b))
// Turned parts from a to b. The profile runs along the axis: [radius, metres from a].
export const spun=(a,b,profile,n=12,side)=>onto(lathe(profile,n),along(a,b,side))
export const rod=(a,b,r,n=8,caps=true)=>{
  const l=far(a,b)
  return spun(a,b,caps?[[0,0],[r,0],[r,0],[r,l],[r,l],[0,l]]:[[r,0],[r,l]],n)
}
// A cylinder with turned-off edges.
export const drum=(a,b,r,n=16,c=.03)=>{
  const l=far(a,b)
  if(r<.2)return rod(a,b,r,Math.min(n,10))
  return spun(a,b,[[0,0],[r-c,0],[r-c,0],[r,c],[r,c],[r,l-c],[r,l-c],[r-c,l],[r-c,l],[0,l]],n)
}
export const collar=(a,b,inner,outer,n=16)=>{
  const l=far(a,b)
  n=Math.min(n,outer<.12?8:outer<.3?12:20)
  return spun(a,b,[[inner,0],[outer,0],[outer,0],[outer,l],[outer,l],[inner,l]],n)
}

// Hoses, pipes and rails: a round section along a path.
export function tube(path,r,n=5){
  if(r<.035)n=3
  else if(r<.04)n=Math.min(n,4)
  else if(r<.07)n=Math.min(n,6)
  const mesh=new Mesh(),last=path.length-1
  let side=null,before=null
  path.forEach((p,i)=>{
    const t=unit(...minus(path[Math.min(last,i+1)],path[Math.max(0,i-1)]))
    side=side?unit(...plus(side,t,-(side[0]*t[0]+side[1]*t[1]+side[2]*t[2]))):unit(...cross(Math.abs(t[1])<.9?Y:X,t))
    const up=cross(t,side),ring=[]
    for(let k=0;k<=n;k++){
      const a=TAU*k/n,normal=[0,1,2].map(j=>side[j]*Math.cos(a)+up[j]*Math.sin(a))
      ring.push(vertex(plus(p,normal,r),normal,.3,.5))
    }
    if(before)for(let k=0;k<n;k++)mesh.quad(before[k],ring[k],ring[k+1],before[k+1])
    before=ring
  })
  return mesh
}
// A smooth curve through some points.
export function curve(points,steps=3){
  const out=[],at=i=>points[Math.min(points.length-1,Math.max(0,i))]
  for(let i=0;i<points.length-1;i++){
    const [a,b,c,d]=[at(i-1),at(i),at(i+1),at(i+2)]
    for(let s=0;s<steps;s++){
      const t=s/steps,t2=t*t,t3=t2*t
      out.push([0,1,2].map(k=>.5*(2*b[k]+(c[k]-a[k])*t+(2*a[k]-5*b[k]+4*c[k]-d[k])*t2+(3*b[k]-a[k]-3*c[k]+d[k])*t3)))
    }
  }
  out.push(points.at(-1))
  return out
}
export function spring(a,b,radius,r,turns,n=5,per=10){
  const f=along(a,b),l=far(a,b),path=[]
  for(let i=0;i<=turns*per;i++){
    const w=TAU*i/per
    path.push(spot(f,Math.sin(w)*radius,l*i/(turns*per),Math.cos(w)*radius))
  }
  return tube(path,r,n)
}

// Every corner of an outline moved inwards by `by`. Counterclockwise outlines only.
export const shrunk=(points,by)=>points.map((p,i)=>{
  const n=points.length,a=points[(i+n-1)%n],b=points[(i+1)%n]
  const l=Math.hypot(p[0]-a[0],p[1]-a[1]),m=Math.hypot(b[0]-p[0],b[1]-p[1])
  const x=-(p[1]-a[1])/l-(b[1]-p[1])/m,y=(p[0]-a[0])/l+(b[0]-p[0])/m,k=2*by/(x*x+y*y)
  return [p[0]+x*k,p[1]+y*k]
})
// Eight corners across a hull that runs along z: roof, waist and keel.
export const rib=(z,[top,yt],[mid,y1,y2],[low,yb])=>
  [[-top,yt,z],[top,yt,z],[mid,y1,z],[mid,y2,z],[low,yb,z],[-low,yb,z],[-mid,y2,z],[-mid,y1,z]]
const area=points=>points.reduce((s,p,i)=>{const q=points[(i+1)%points.length];return s+p[0]*q[1]-q[0]*p[1]},0)
export const counter=points=>area(points)<0?points.slice().reverse():points
let panels=0
// Every plate gets a number of its own, for its shade of the paint.
export const nextPanel=()=>(++panels*.618034)%1
// A flat face that knows in u how far its nearest edge is, in v which plate it belongs to.
export function sheetOf(points,n,panel=nextPanel()){
  const mesh=new Mesh(),mid=[0,1,2].map(k=>points.reduce((s,p)=>s+p[k],0)/points.length)
  points.forEach((a,i)=>{
    const b=points[(i+1)%points.length],e=unit(...minus(b,a)),d=minus(mid,a)
    const away=Math.hypot(...cross(e,d))
    mesh.tri(vertex(mid,n,away,panel),vertex(a,n,0,panel),vertex(b,n,0,panel))
  })
  return mesh
}
// A plate of armour in its own plane: sides, a soft bevel and the face.
export function slab(outline,thick,{bevel=.05,from=-.04,panel=nextPanel(),r=0,turns=2,closed=false}={}){
  outline=counter(outline)
  if(r)outline=rounded(outline,r,turns)
  const mesh=new Mesh(),count=outline.length,rim=shrunk(outline,bevel)
  for(let i=0;i<count;i++){
    const j=(i+1)%count,[a,b]=[outline[i],outline[j]],l=Math.hypot(b[0]-a[0],b[1]-a[1]),n=[(b[1]-a[1])/l,(a[0]-b[0])/l,0]
    const at=([x,y],z,normal,u)=>vertex([x,y,z],normal,u,panel)
    const low=[at(a,from,n,.1),at(b,from,n,.1)],mid=[at(a,thick-bevel,n,0),at(b,thick-bevel,n,0)],top=[at(rim[i],thick,Z,0),at(rim[j],thick,Z,0)]
    mesh.quad(low[0],low[1],mid[1],mid[0])
    mesh.quad(mid[0],mid[1],top[1],top[0])
  }
  mesh.add(sheetOf(rim.map(([x,y])=>[x,y,thick]),Z,panel))
  if(closed)mesh.add(sheetOf(outline.map(([x,y])=>[x,y,from]),[0,0,-1],panel))
  return mesh
}
export const flat=(outline,z=0,panel)=>sheetOf(counter(outline).map(([x,y])=>[x,y,z]),Z,panel)
export const oblong=(w,h,c=0,x=0,y=0)=>{
  const a=w*.5,b=h*.5
  const points=c?[[-a+c,-b],[a-c,-b],[a,-b+c],[a,b-c],[a-c,b],[-a+c,b],[-a,b-c],[-a,-b+c]]:[[-a,-b],[a,-b],[a,b],[-a,b]]
  return points.map(([u,v])=>[u+x,v+y])
}
// A body between outlines, every face with its distances for the wear.
export function hollow(rings,{ends=true}={}){
  const mesh=new Mesh(),middle=ring=>[0,1,2].map(k=>ring.reduce((s,p)=>s+p[k],0)/ring.length),mids=rings.map(middle)
  const put=(points,inside)=>{
    let n=[0,0,0]
    points.forEach((a,i)=>{
      const b=points[(i+1)%points.length]
      n[0]+=(a[1]-b[1])*(a[2]+b[2]);n[1]+=(a[2]-b[2])*(a[0]+b[0]);n[2]+=(a[0]-b[0])*(a[1]+b[1])
    })
    n=unit(...n)
    const out=minus(middle(points),inside)
    if(n[0]*out[0]+n[1]*out[1]+n[2]*out[2]<0)n=n.map(x=>-x)
    // Slim faces are all edge. They need no middle.
    if(Math.min(...points.map((p,i)=>far(p,points[(i+1)%points.length])))>.3)mesh.add(sheetOf(points,n))
    else for(let i=2;i<points.length;i++)mesh.tri(...[0,i-1,i].map(k=>vertex(points[k],n,.05,.5)))
  }
  for(let i=1;i<rings.length;i++)for(let j=0;j<rings[i].length;j++){
    const k=(j+1)%rings[i].length
    put([rings[i-1][j],rings[i-1][k],rings[i][k],rings[i][j]],between(mids[i-1],mids[i],.5))
  }
  if(ends){put(rings[0],mids[1]);put(rings.at(-1),mids.at(-2))}
  return mesh
}
export const rand=seeded(0x90117)
export {merge,Mesh,TAU,unit,cross,vertex,rounded}
