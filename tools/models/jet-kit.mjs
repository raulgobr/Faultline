import {FINISH as F} from '../../src/game/finishes.js'
import {TAU} from '../../src/game/common.js'
import {Mesh,merge,sheet,sweep,strip,round,lathe,block as bevelled,steps,vertex,unit,cross} from '../../src/game/automotive-mesh.js'

// Small pieces for the close-up models of the jet, its cockpit, its engine, its
// gear and what hangs under it. Metres everywhere.
export {F,TAU,Mesh,merge,sheet,sweep,strip,round,lathe,steps,vertex,unit,cross}
const minus=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]]
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2]

// A box with twelve triangles. Bevels only pay on what is longer than a hand.
function cube([x,y,z],s){
  const mesh=new Mesh(),c=[x,y,z]
  for(let k=0;k<3;k++)for(const side of [-1,1]){
    const n=[0,0,0],u=(k+1)%3,v=(k+2)%3
    n[k]=side
    mesh.quad(...[[-1,-1],[1,-1],[1,1],[-1,1]].map(([a,b])=>{
      const p=c.slice()
      p[k]+=side*s[k]/2;p[u]+=a*s[u]/2;p[v]+=b*s[v]/2
      return vertex(p,n)
    }))
  }
  return mesh
}
export const block=(p,s,bevel=.01)=>bevel<=.004||Math.max(...s)<.13?cube(p,s):bevelled(p,s,bevel)

// Meshes sorted by finish, in the form that bake.mjs reads.
export class Bag{
  constructor(){this.lists=new Map()}
  add(finish,...meshes){
    const list=this.lists.get(finish)??this.lists.set(finish,[]).get(finish)
    list.push(...meshes)
    return this
  }
  // The same on both sides of the aircraft.
  both(finish,...meshes){return this.add(finish,...meshes,...meshes.map(m=>m.mirrored()))}
  bag(other,edit=m=>m){
    for(const [finish,mesh] of other.parts)this.add(finish,edit(mesh))
    return this
  }
  twice(other){return this.bag(other).bag(other,m=>m.mirrored())}
  get parts(){return [...this.lists].map(([finish,list])=>[finish,merge(...list)])}
  get triangles(){return this.parts.reduce((n,[,m])=>n+m.triangles,0)}
}

// --- Placing things ---------------------------------------------------------
// A model with y up and z backwards, set on a point with that normal.
export function put(mesh,p,n=[0,1,0],back=[0,0,1]){
  const y=unit(...n),z=unit(...minus(back,y.map(x=>x*dot(back,y)))),x=cross(y,z)
  return mesh.map(v=>{
    for(const o of [0,3]){
      const [a,b,c]=[v[o],v[o+1],v[o+2]]
      for(let k=0;k<3;k++)v[o+k]=x[k]*a+y[k]*b+z[k]*c
    }
    for(let k=0;k<3;k++)v[k]+=p[k]
  })
}
// A turned body between two points.
export function rod(a,b,r,n=8,r2=r){
  const d=minus(b,a),l=Math.hypot(...d),side=Math.abs(d[1])>l*.9?[0,0,1]:[0,1,0]
  // Thin ones end in something else, so their ends stay open.
  const m=lathe(r<.013?[[r,0],[r2,l]]:[[.0001,0],[r,0],[r,0],[r2,l],[r2,l],[.0001,l]],n)
  return put(m,a,d,side)
}
// The same without ends, for bands of paint and barrels.
export const tube=(a,b,r,n=8)=>{
  const d=minus(b,a),l=Math.hypot(...d)
  return put(lathe([[r,0],[r,l]],n),a,d,Math.abs(d[1])>l*.9?[0,0,1]:[0,1,0])
}
// The point of a surface f(u,v) with its normal, as a vertex for sweep() and put().
export function on(f,u,v,flip=false,lift=0,h=.004){
  const p=f(u,v),du=minus(f(u+h,v),f(u-h,v)),dv=minus(f(u,v+h),f(u,v-h)),n=unit(...cross(du,dv)).map(x=>flip?-x:x)
  return vertex(p.map((x,k)=>x+n[k]*lift),n)
}
export const stick=(mesh,f,u,v,flip=false,back=[0,0,1],lift=0)=>{
  const s=on(f,u,v,flip,lift)
  return put(mesh,s.slice(0,3),s.slice(3,6),back)
}
// A strip along points of a surface.
export const line=(f,points,w,{flip=false,lift=.0025,closed=false}={})=>
  sweep(points.map(([u,v])=>on(f,u,v,flip)),strip(w,lift),{closed})
const corner=(cu,cv,ru,rv,from,n)=>steps(from,from+TAU/4,n).map(a=>[cu+ru*Math.cos(a),cv+rv*Math.sin(a)])
// A rectangle with round corners in the coordinates of a surface.
export function frameOf(u0,u1,v0,v1,ru,rv=ru,n=3){
  return [...corner(u1-ru,v1-rv,ru,rv,0,n),...corner(u0+ru,v1-rv,ru,rv,TAU/4,n),
    ...corner(u0+ru,v0+rv,ru,rv,TAU/2,n),...corner(u1-ru,v0+rv,ru,rv,TAU*.75,n)]
}
export const outline=(f,box,w,{r=.02,rv=r,flip=false,lift=.0025,every=.16}={})=>{
  const points=frameOf(...box,r,rv,2),long=[]
  points.forEach((p,i)=>{
    const q=points[(i+1)%points.length],n=Math.max(1,Math.ceil(Math.hypot(q[0]-p[0],q[1]-p[1])/every))
    for(let k=0;k<n;k++)long.push([p[0]+(q[0]-p[0])*k/n,p[1]+(q[1]-p[1])*k/n])
  })
  return line(f,long,w,{flip,lift,closed:true})
}
// A plate that lies on a surface, h thick, with a bevelled rim.
export function plate(f,u0,u1,v0,v1,h,{nu=1,nv=2,flip=false,e=.006,ev=e}={}){
  const us=[u0,u0+e,...steps(u0+e,u1-e,nu).slice(1,-1),u1-e,u1],vs=[v0,v0+ev,...steps(v0+ev,v1-ev,nv).slice(1,-1),v1-ev,v1]
  return sheet(us,vs,(u,v)=>{
    const k=Math.max(0,Math.min(1,(u-u0)/e,(u1-u)/e,(v-v0)/ev,(v1-v)/ev)),s=on(f,u,v,flip,h*k-.001)
    return [s[0],s[1],s[2]]
  },{flip,h:.0012,k:.0012,uv:(u,v)=>[u,v]})
}

// --- Small hardware ---------------------------------------------------------
// Six triangles from the side to the top: enough for a head of a centimetre.
export const bolt=(r=.006,h=.003,n=6)=>r<.012?lathe([[r,0],[.0001,h]],n):lathe([[r,0],[r*.92,h],[r*.92,h],[.0001,h]],n)
// A screw head with a dark cross in it, seen from two metres.
export function screw(bag,at,finish=F.STEEL,r=.0055){
  bag.add(finish,at(bolt(r,.0022,7)))
}
export const slab=(x,y,z,w,h,d,b=.004)=>block([x,y,z],[w,h,d],b)
// A flat band around a turned body: one row of faces.
export const band=(r,wide,n=24)=>lathe([[r,-wide/2],[r,wide/2]],n)
// A hose or a cable through some points.
export function hose(points,r=.008,n=6,more=6){
  const path=[]
  const at=(i)=>points[Math.max(0,Math.min(points.length-1,i))]
  for(let i=0;i<points.length-1;i++)for(let k=0;k<more;k++){
    const t=k/more,[a,b,c,d]=[at(i-1),at(i),at(i+1),at(i+2)]
    path.push([0,1,2].map(j=>.5*(2*b[j]+(c[j]-a[j])*t+(2*a[j]-5*b[j]+4*c[j]-d[j])*t*t+(3*b[j]-a[j]-3*c[j]+d[j])*t**3)))
  }
  path.push(points.at(-1))
  return sweep(path.map((p,i)=>{
    const d=minus(path[Math.min(path.length-1,i+1)],path[Math.max(0,i-1)]),l=Math.hypot(...d)||1
    return vertex(p,Math.abs(d[1])>l*.95?[1,0,0]:[0,1,0])
  }),round(r,n))
}
// A flat wing-shaped plate: chord along z, standing up along y. Closed at its tip.
export function fin(root,tip,high,thick,sweepBack,us=[0,.06,.3,.65,1]){
  const camber=u=>2.6*Math.sqrt(Math.max(0,u))*(1-u)*(1-.35*u)+.015
  const at=side=>(t,u)=>{
    const c=root+(tip-root)*t
    return [side*thick*.5*camber(u),high*t,sweepBack*t+u*c]
  }
  const m=merge(sheet([0,1],us,at(1),{flip:false,h:.004,k:.0015}),sheet([0,1],us,at(-1),{flip:true,h:.004,k:.0015}))
  const cap=new Mesh()
  for(let i=1;i<us.length;i++)cap.quad(...[[1,us[i-1]],[1,us[i]],[-1,us[i]],[-1,us[i-1]]].map(([s,u])=>vertex(at(s)(1,u),[0,1,0])))
  return merge(m,cap)
}
// A static discharger: a base and a thin wick, pointing backwards.
export function wick(length=.15){
  return lathe([[.0001,0],[.0052,.004],[.0052,.03],[.002,.036],[.0013,length]],5).turned(0,TAU/4)
}
// Rows of slots with a lip behind each.
export function louvres(bag,f,u0,u1,v0,v1,n,{flip=false,skin=F.OWN}={}){
  bag.add(F.GAP,line(f,[[u0,(v0+v1)/2],[u1,(v0+v1)/2]],Math.abs(v1-v0),{flip,lift:.0022}))
  for(let i=0;i<n;i++){
    const u=u0+(u1-u0)*(i+.62)/n,w=(u1-u0)/n
    bag.add(skin,plate(f,u-w*.3,u+w*.42,v0-.004,v1+.004,.0085,{nu:1,nv:2,flip,e:w*.28}))
  }
}
// A box with its axes given by a centre, a direction for its length and one for its top.
export const beam=(a,b,w,h,bevel=.004,up=[0,1,0])=>{
  const d=minus(b,a),l=Math.hypot(...d)
  return put(block([0,0,l/2],[w,h,l],bevel),a,cross(d,cross(up,d)),d)
}
export const ring=(r,wide,thick,n=24)=>lathe([[r,-wide/2],[r+thick,-wide/2],[r+thick,-wide/2],[r+thick,wide/2],[r+thick,wide/2],[r,wide/2]],n)
// Along z instead of y.
export const lying=m=>m.turned(0,TAU/4)
export const disc=(r,n=16)=>lathe([[r,0],[.0001,0]],n)
export const fan=(count,make)=>merge(...Array.from({length:count},(_,i)=>make(TAU*i/count,i)))
