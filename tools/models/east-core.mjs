// Tools for the models of the old quarter and the pier. Metres, y up, fronts look
// along +z. A Build collects meshes by finish and can be put into another one.
import {FINISH as F} from '../../src/game/finishes.js'
import {Mesh,lathe,block,pod,vertex,unit,cross} from '../../src/game/automotive-mesh.js'

export {F,Mesh,lathe,pod}
export const TAU=Math.PI*2
export const two=[-1,1]
export const count=n=>Array.from({length:n},(_,i)=>i)
export const mix=(a,b,t)=>a+(b-a)*t

function scaled(mesh,x,y,z){
  const m=mesh.map(v=>{v[0]*=x;v[1]*=y;v[2]*=z;v[3]/=x;v[4]/=y;v[5]/=z;const n=unit(v[3],v[4],v[5]);v[3]=n[0];v[4]=n[1];v[5]=n[2]})
  // Mirrored corners run the other way round.
  if(x*y*z<0)for(let i=0;i<m.v.length;i+=3)[m.v[i+1],m.v[i+2]]=[m.v[i+2],m.v[i+1]]
  return m
}
export function moved(mesh,{x=0,y=0,z=0,yaw=0,pitch=0,roll=0,s=1,sx=s,sy=s,sz=s}={}){
  let m=sx!==1||sy!==1||sz!==1?scaled(mesh,sx,sy,sz):mesh
  if(roll)m=m.turned(2,roll)
  if(pitch)m=m.turned(0,pitch)
  if(yaw)m=m.turned(1,yaw)
  return x||y||z?m.moved(x,y,z):m
}
export class Build{
  constructor(){this.map=new Map()}
  add(finish,...meshes){
    let m=this.map.get(finish)
    if(!m)this.map.set(finish,m=new Mesh())
    m.add(...meshes)
    return this
  }
  // Another build in its place. `as` gives finishes a new meaning.
  put(other,place,as){
    for(const [f,m] of other.map)this.add(as?.[f]??f,place?moved(m,place):m)
    return this
  }
  ring(other,n,r,{y=0,from=0,turn=0}={}){
    for(let i=0;i<n;i++){const a=from+i/n*TAU;this.put(other,{x:Math.sin(a)*r,y,z:Math.cos(a)*r,yaw:a+turn})}
    return this
  }
  parts(){return [...this.map]}
  get triangles(){return [...this.map.values()].reduce((n,m)=>n+m.triangles,0)}
}
export const build=fill=>{const b=new Build();fill(b);return b}

// ---- solids

const SIDES={r:[0,1],l:[0,-1],t:[1,1],u:[1,-1],f:[2,1],b:[2,-1]}
// A box; `skip` names the sides that nobody sees: r l t u(nder) f b.
export function box(x,y,z,w,h,d,{bevel=0,skip=''}={}){
  if(bevel)return block([x,y,z],[w,h,d],bevel)
  const m=new Mesh(),half=[w/2,h/2,d/2],c=[x,y,z]
  for(const [name,[k,s]] of Object.entries(SIDES)){
    if(skip.includes(name))continue
    const i=(k+1)%3,j=(k+2)%3,n=[0,0,0]
    n[k]=s
    const at=(u,v)=>{const p=[...c];p[k]+=s*half[k];p[i]+=u*half[i];p[j]+=v*half[j];return vertex(p,n,(u+1)/2,(v+1)/2)}
    m.quad(at(-1,-1),at(1,-1),at(1,1),at(-1,1))
  }
  return m
}
const minus=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]]
// A straight bar with four flat faces, `w` across and `d` high.
export function bar(a,b,w,d=w,{caps=true,up=[0,1,0]}={}){
  const along=unit(...minus(b,a))
  let side=cross(up,along)
  if(Math.hypot(...side)<.05)side=cross([0,0,1],along)
  side=unit(...side)
  const over=cross(along,side),m=new Mesh()
  const at=(p,i,j,n)=>vertex([0,1,2].map(k=>p[k]+side[k]*i*w/2+over[k]*j*d/2),n,i,j)
  const neg=v=>v.map(x=>-x)
  for(const s of two){
    const n=s>0?side:neg(side),o=s>0?over:neg(over)
    m.quad(at(a,s,-1,n),at(b,s,-1,n),at(b,s,1,n),at(a,s,1,n))
    m.quad(at(a,-1,s,o),at(b,-1,s,o),at(b,1,s,o),at(a,1,s,o))
  }
  if(caps)for(const [p,n] of [[a,neg(along)],[b,along]])m.quad(at(p,-1,-1,n),at(p,1,-1,n),at(p,1,1,n),at(p,-1,1,n))
  return m
}
// A round pipe through points; `r` may change along it.
export function pipe(points,r=.02,n=6,{closed=false,caps=false}={}){
  const m=new Mesh(),k=points.length,radius=typeof r==='function'?r:()=>r
  let side=null
  const rings=points.map((p,i)=>{
    const a=points[closed?(i+k-1)%k:Math.max(0,i-1)],b=points[closed?(i+1)%k:Math.min(k-1,i+1)],along=unit(...minus(b,a))
    // Carried on from ring to ring, so the pipe does not twist.
    let s=side??(Math.abs(along[1])>.9?[1,0,0]:[0,1,0])
    const dot=s[0]*along[0]+s[1]*along[1]+s[2]*along[2]
    side=s=unit(s[0]-along[0]*dot,s[1]-along[1]*dot,s[2]-along[2]*dot)
    const over=cross(along,s),q=radius(k>1?i/(k-1):0)
    return {along,list:count(n+1).map(j=>{
      const u=j/n*TAU,c=Math.cos(u),e=Math.sin(u),nn=[0,1,2].map(x=>s[x]*c+over[x]*e)
      return vertex([0,1,2].map(x=>p[x]+nn[x]*q),nn,j/n,i/k)
    })}
  })
  for(let i=0;i<(closed?k:k-1);i++){
    const a=rings[i].list,b=rings[(i+1)%k].list
    for(let j=0;j<n;j++)m.quad(a[j],b[j],b[j+1],a[j+1])
  }
  if(caps)for(const i of [0,k-1]){
    const {along,list}=rings[i],nn=along.map(x=>i?x:-x)
    for(let j=2;j<n;j++)m.tri(vertex(list[0],nn),vertex(list[j-1],nn),vertex(list[j],nn))
  }
  return m
}
export const rod=(a,b,r,n=6,caps=false)=>pipe([a,b],r,n,{caps})
export const turned=(profile,n=12,options)=>lathe(profile,n,options)
// The profile as sharp steps: every point is an edge.
export const crisp=profile=>profile.flatMap((p,i)=>i&&i<profile.length-1?[p,p]:[p])
export function ball(x,y,z,r,n=8,rows=5,squash=1){
  return lathe(count(rows+1).map(i=>{const a=i/rows*Math.PI;return [Math.sin(a)*r,-Math.cos(a)*r*squash]}),n).moved(x,y,z)
}
// Eight faces, for the hundreds of small round things.
export function gem(x,y,z,r,h=r){
  const m=new Mesh(),at=(a,b,c)=>vertex([x+a*r,y+b*h,z+c*r],unit(a,b,c))
  for(const i of two)for(const j of two)for(const k of two)m.tri(at(i,0,0),at(0,j,0),at(0,0,k))
  return m
}

// ---- outlines in the plane of the wall

function area(o){let s=0;for(let i=0;i<o.length;i++){const [a,b]=o[i],[c,d]=o[(i+1)%o.length];s+=a*d-c*b}return s/2}
// Ears cut off one after the other: good for any outline without holes.
export function triangles(outline){
  const list=outline.map((_,i)=>i),out=[],o=outline
  const turn=(a,b,c)=>(o[b][0]-o[a][0])*(o[c][1]-o[a][1])-(o[b][1]-o[a][1])*(o[c][0]-o[a][0])
  for(let guard=0;list.length>3&&guard<4000;guard++){
    let found=false
    for(let i=0;i<list.length;i++){
      const a=list[(i+list.length-1)%list.length],b=list[i],c=list[(i+1)%list.length]
      if(turn(a,b,c)<=1e-12)continue
      if(list.some(p=>p!==a&&p!==b&&p!==c&&turn(a,b,p)>=0&&turn(b,c,p)>=0&&turn(c,a,p)>=0))continue
      out.push([a,b,c]);list.splice(i,1);found=true
      break
    }
    if(!found)break
  }
  if(list.length===3)out.push(list)
  return out
}
// Cut out of a board between z0 and z1. `back` closes it behind.
export function plate(outline,z0,z1,{back=false,rim=true,soft=false}={}){
  const o=area(outline)<0?[...outline].reverse():outline,m=new Mesh(),n=o.length
  const face=(z,s)=>{for(const t of triangles(o))m.tri(...t.map(i=>vertex([o[i][0],o[i][1],z],[0,0,s],o[i][0],o[i][1])))}
  face(z1,1)
  if(back)face(z0,-1)
  if(rim)for(let i=0;i<n;i++){
    const p=o[i],q=o[(i+1)%n],flat=(a,b)=>unit(b[1]-a[1],a[0]-b[0],0),own=flat(p,q)
    const before=soft?flat(o[(i+n-1)%n],p):own,after=soft?flat(q,o[(i+2)%n]):own
    const a=soft?unit(own[0]+before[0],own[1]+before[1],0):own,b=soft?unit(own[0]+after[0],own[1]+after[1],0):own
    m.quad(vertex([p[0],p[1],z1],a,0,0),vertex([q[0],q[1],z1],b,1,0),vertex([q[0],q[1],z0],b,1,1),vertex([p[0],p[1],z0],a,0,1))
  }
  return m
}
// A moulding along a line in the plane of the wall, with mitred corners. The
// section is a list of [out, z]: `out` to the right of the way along the line.
export function mould(line,section,{closed=false,soft=false,caps=false}={}){
  const m=new Mesh(),n=line.length,dir=(a,b)=>{const l=Math.hypot(b[0]-a[0],b[1]-a[1])||1;return [(b[0]-a[0])/l,(b[1]-a[1])/l]}
  const corner=line.map((p,i)=>{
    const a=closed||i?dir(line[(i+n-1)%n],p):null,b=closed||i<n-1?dir(p,line[(i+1)%n]):null
    const u=a??b,v=b??a,na=[u[1],-u[0]],nb=[v[1],-v[0]],s=[na[0]+nb[0],na[1]+nb[1]],k=2/(s[0]*s[0]+s[1]*s[1]||1)
    return [s[0]*k,s[1]*k,na,nb]
  })
  const steps=closed?n:n-1
  for(let i=0;i<steps;i++){
    const j=(i+1)%n,p=line[i],q=line[j],cp=corner[i],cq=corner[j],side=cp[3]
    for(let k=0;k<section.length-1;k++){
      const [o0,z0]=section[k],[o1,z1]=section[k+1]
      if(o0===o1&&z0===z1)continue
      const l=Math.hypot(o1-o0,z1-z0),across=[-(z1-z0)/l,(o1-o0)/l]
      const normal=c=>{const w=soft?unit(c[0],c[1],0):[side[0],side[1],0];return [w[0]*across[0],w[1]*across[0],across[1]]}
      const at=(p,c,o,z,v)=>vertex([p[0]+c[0]*o,p[1]+c[1]*o,z],normal(c),v,o)
      m.quad(at(p,cp,o0,z0,0),at(q,cq,o0,z0,1),at(q,cq,o1,z1,1),at(p,cp,o1,z1,0))
    }
  }
  if(caps&&!closed)for(const i of [0,n-1]){
    const p=line[i],c=corner[i],d=i?dir(line[n-2],p):dir(p,line[1]),s=i?1:-1,normal=[d[0]*s,d[1]*s,0]
    const ring=section.map(([o,z])=>vertex([p[0]+c[0]*o,p[1]+c[1]*o,z],normal))
    for(let k=2;k<ring.length;k++)m.tri(ring[0],ring[k-1],ring[k])
  }
  return m
}
// A flat iron bent in the plane of the wall: `t` thick, from z0 to z1.
export const iron=(line,t,z0,z1,options)=>mould(line,[[-t/2,z0],[-t/2,z1],[t/2,z1],[t/2,z0],[-t/2,z0]],{soft:true,caps:true,...options})

export const arc=(x,y,r,from,to,n)=>count(n+1).map(i=>{const a=mix(from,to,i/n);return [x+Math.cos(a)*r,y+Math.sin(a)*r]})
export const spiral=(x,y,r0,r1,from,to,n)=>count(n+1).map(i=>{const t=i/n,a=mix(from,to,t),r=mix(r0,r1,t);return [x+Math.cos(a)*r,y+Math.sin(a)*r]})
export const rect=(x,y,w,h)=>[[x-w/2,y-h/2],[x+w/2,y-h/2],[x+w/2,y+h/2],[x-w/2,y+h/2]]
export const circle=(x,y,r,n)=>arc(x,y,r,0,TAU,n).slice(0,n)
// A row of hanging lobes, from x0 to x1 below y.
export function lobes(x0,x1,y,n,drop,steps=5){
  const w=(x1-x0)/n,out=[[x1,y],[x0,y]]
  for(let i=0;i<n;i++)for(let k=0;k<=steps;k++){
    if(i&&!k)continue
    const t=k/steps
    out.push([x0+(i+t)*w,y-drop*(.35+.65*Math.sin(t*Math.PI)**.6)])
  }
  return out
}
// Cloth between two edges given as functions of t, seen from both sides.
export function cloth(us,vs,at,{both=true}={}){
  const m=new Mesh(),h=.004
  const point=(u,v)=>{
    const p=at(u,v),n=unit(...cross(minus(at(u+h,v),at(u-h,v)),minus(at(u,v+h),at(u,v-h))))
    return [p,n]
  }
  const grid=us.map(u=>vs.map(v=>point(u,v)))
  for(const s of both?two:[1])for(let i=0;i<us.length-1;i++)for(let j=0;j<vs.length-1;j++){
    const at=(a,b)=>{const [p,n]=grid[a][b];return vertex(p,n.map(x=>x*s),us[a],vs[b])}
    m.quad(at(i,j),at(i+1,j),at(i+1,j+1),at(i,j+1))
  }
  return m
}
export const span=(a,b,n)=>count(n+1).map(i=>mix(a,b,i/n))
// Numbers that look random and are the same in every bake.
export function dice(seed=1){
  let s=seed*7919+17
  return ()=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return s/4294967296}
}
// Leaves as folded blades: position, size, how far they lean and where to.
export function blade(x,y,z,long,wide,yaw,pitch){
  const m=new Mesh(),dx=Math.sin(yaw)*Math.cos(pitch),dy=Math.sin(pitch),dz=Math.cos(yaw)*Math.cos(pitch),ex=Math.cos(yaw)*wide/2,ez=-Math.sin(yaw)*wide/2
  const tip=[x+dx*long,y+dy*long,z+dz*long],mid=s=>[x+dx*long*.45+s*ex,y+dy*long*.45+.12*wide,z+dz*long*.45+s*ez],root=[x,y,z]
  for(const s of two)for(const way of two){
    const n=unit(-dx*dy*way+s*ex*.6,Math.max(.25,Math.cos(pitch))*way,-dz*dy*way+s*ez*.6)
    m.tri(vertex(root,n),vertex(mid(s),n),vertex(tip,n))
  }
  return m
}
