import {Mesh,block,cross,lathe,rounded,steps,unit,vertex} from '../../src/game/automotive-mesh.js'
import {FINISH as F} from '../../src/game/finishes.js'

// Small words for the modellers of the airport. A Model is a bag of meshes, one
// for each finish, that can be moved and joined like a single mesh. A surface is a
// skin described by two numbers, on which outlines, frames and seams are laid.
export const TAU=Math.PI*2
const less=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]]
const plus=(a,b,k=1)=>[a[0]+b[0]*k,a[1]+b[1]*k,a[2]+b[2]*k]
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2]

export class Model{
  constructor(){this.meshes=new Map()}
  put(finish,...meshes){
    if(!this.meshes.has(finish))this.meshes.set(finish,new Mesh())
    this.meshes.get(finish).add(...meshes)
    return this
  }
  add(...models){
    for(const m of models)for(const [finish,mesh] of m.meshes)this.put(finish,mesh)
    return this
  }
  each(edit){
    const out=new Model()
    for(const [finish,mesh] of this.meshes)out.put(finish,edit(mesh))
    return out
  }
  moved(x,y,z){return this.each(m=>m.moved(x,y,z))}
  turned(axis,angle){return this.each(m=>m.turned(axis,angle))}
  mirrored(){return this.each(m=>m.mirrored())}
  scaled(x,y=x,z=x){return this.each(m=>m.map(v=>{v[0]*=x;v[1]*=y;v[2]*=z;v[3]/=x;v[4]/=y;v[5]/=z}))}
  // Everything of one finish in another one.
  as(from,to){
    const out=new Model()
    for(const [finish,mesh] of this.meshes)out.put(finish===from?to:finish,mesh)
    return out
  }
  get list(){return [...this.meshes]}
  get triangles(){return this.list.reduce((n,[,m])=>n+m.triangles,0)}
}
export const model=()=>new Model()

// ---- solid pieces ----
// A flat face with its corners in order, facing `n` or the way they turn.
export function face(points,n){
  const mesh=new Mesh(),normal=n??unit(...cross(less(points[1],points[0]),less(points[2],points[0])))
  const v=points.map((p,i)=>vertex(p,normal,i%2,i>>1&1))
  for(let i=2;i<v.length;i++)mesh.tri(v[0],v[i-1],v[i])
  return mesh
}
// A box with sharp edges between two corners, twelve triangles. `skip` leaves
// faces out that nobody sees, such as 'y-' for the bottom.
export function box(x0,x1,y0,y1,z0,z1,skip=''){
  const mesh=new Mesh(),lo=[x0,y0,z0],hi=[x1,y1,z1]
  for(let k=0;k<3;k++)for(const s of [-1,1]){
    if(skip.includes('xyz'[k]+(s<0?'-':'+')))continue
    const i=(k+1)%3,j=(k+2)%3,n=[0,0,0]
    n[k]=s
    const at=(a,b)=>{const p=[0,0,0];p[k]=s<0?lo[k]:hi[k];p[i]=a?hi[i]:lo[i];p[j]=b?hi[j]:lo[j];return vertex(p,n,a,b)}
    mesh.quad(at(0,0),at(1,0),at(1,1),at(0,1))
  }
  return mesh
}
// The same with soft edges.
export const slab=(x0,x1,y0,y1,z0,z1,bevel=.012)=>block([(x0+x1)/2,(y0+y1)/2,(z0+z1)/2],[x1-x0,y1-y0,z1-z0],bevel)
// Two directions across a bar from a to b. The first one stays level.
function frameOf(a,b,up=[0,1,0]){
  const along=unit(...less(b,a)),level=Math.abs(dot(along,up))>.98?[1,0,0]:up
  const side=unit(...cross(level,along))
  return {along,side,over:cross(along,side)}
}
// A square bar between two points, `w` across and `h` high.
export function beam(a,b,w,h=w,caps=true){
  const {along,side,over}=frameOf(a,b),mesh=new Mesh()
  const at=(p,x,y,n)=>vertex(plus(plus(p,side,x*w/2),over,y*h/2),n)
  for(const [n,p,q] of [[side,[1,-1],[1,1]],[side.map(x=>-x),[-1,-1],[-1,1]],[over,[-1,1],[1,1]],[over.map(x=>-x),[-1,-1],[1,-1]]])
    mesh.quad(at(a,...p,n),at(b,...p,n),at(b,...q,n),at(a,...q,n))
  if(caps)for(const [p,n] of [[a,along.map(x=>-x)],[b,along]])mesh.quad(at(p,-1,-1,n),at(p,1,-1,n),at(p,1,1,n),at(p,-1,1,n))
  return mesh
}
// A round bar between two points.
export function rod(a,b,r,n=8,{r2=r,caps=true}={}){
  const {along,side,over}=frameOf(a,b),mesh=new Mesh(),long=Math.hypot(...less(b,a))||1,lean=(r-r2)/long
  const dir=i=>{const t=TAU*i/n;return plus(side.map(x=>x*Math.cos(t)),over,Math.sin(t))}
  const ring=(p,k)=>Array.from({length:n+1},(_,i)=>{const d=dir(i);return vertex(plus(p,d,k),unit(...plus(d,along,lean)),i/n,0)})
  const p=ring(a,r),q=ring(b,r2)
  for(let i=0;i<n;i++)mesh.quad(p[i],p[i+1],q[i+1],q[i])
  if(caps)for(const [c,k,s] of [[a,r,-1],[b,r2,1]])if(k>1e-4){
    const v=Array.from({length:n},(_,i)=>vertex(plus(c,dir(i),k),along.map(x=>x*s)))
    for(let i=2;i<n;i++)mesh.tri(v[0],v[i-1],v[i])
  }
  return mesh
}
// A round pipe or hose through points, with soft corners.
export function hose(points,r,n=6){
  const mesh=new Mesh()
  let last=null,side=null
  points.forEach((p,i)=>{
    const along=unit(...less(points[Math.min(points.length-1,i+1)],points[Math.max(0,i-1)]))
    side=unit(...(side?plus(side,along,-dot(side,along)):frameOf([0,0,0],along).side))
    const over=cross(along,side)
    const ring=Array.from({length:n+1},(_,k)=>{const t=TAU*k/n,d=plus(side.map(x=>x*Math.cos(t)),over,Math.sin(t));return vertex(plus(p,d,r),d,k/n,i)})
    if(last)for(let k=0;k<n;k++)mesh.quad(last[k],last[k+1],ring[k+1],ring[k])
    last=ring
  })
  return mesh
}
// Turned around the Z axis from pairs of [z, radius], around X from [x, radius].
// Going forward gives an outside, going back the inside of a tube.
export const turnedZ=(profile,n=24,o)=>lathe(profile.map(([z,r])=>[r,z]),n,o).turned(0,Math.PI/2)
export const turnedX=(profile,n=24,o)=>lathe(profile.map(([x,r])=>[r,x]),n,o).turned(2,-Math.PI/2)
export const turnedY=(profile,n=24,o)=>lathe(profile.map(([y,r])=>[r,y]),n,o)
// Bolt heads: six sides and a lid, eighteen triangles, or a flat dot of four.
export function bolt(p,n,r=.012,h=.008){
  const mesh=new Mesh(),{side,over}=frameOf([0,0,0],n),top=plus(p,n,h)
  const at=(c,i)=>plus(plus(c,side,r*Math.cos(TAU*i/6)),over,r*Math.sin(TAU*i/6))
  const lid=Array.from({length:6},(_,i)=>vertex(at(top,i),n))
  for(let i=2;i<6;i++)mesh.tri(lid[0],lid[i-1],lid[i])
  for(let i=0;i<6;i++){
    const d=unit(...less(at(p,i+.5),p)),k=(i+1)%6
    mesh.quad(vertex(at(p,i),d),vertex(at(p,k),d),vertex(at(top,k),d),vertex(at(top,i),d))
  }
  return mesh
}

// ---- on a skin ----
// `f(u,v)` gives a point, `out(p)` roughly the way to the outside.
export function surface(f,out){
  const h=1e-3
  const normal=(u,v)=>{
    const n=unit(...cross(less(f(u+h,v),f(u-h,v)),less(f(u,v+h),f(u,v-h))))
    return dot(n,out(f(u,v)))<0?n.map(x=>-x):n
  }
  const corner=(u,v,lift=0)=>{const n=normal(u,v);return vertex(plus(f(u,v),n,lift),n,u,v)}
  return {f,normal,corner,at:(u,v,lift=0)=>plus(f(u,v),normal(u,v),lift)}
}
export const plane=(at,n)=>surface(at,()=>n)
export const rect=(u,v,w,h,r=0,n=3)=>{
  const p=[[u-w/2,v-h/2],[u+w/2,v-h/2],[u+w/2,v+h/2],[u-w/2,v+h/2]]
  return r?rounded(p,r,n):p
}
// Both sides of a line at a distance, with mitred corners.
function borders(points,w,closed){
  const n=points.length
  return points.map((p,i)=>{
    const a=closed||i?points[(i+n-1)%n]:p,b=closed||i<n-1?points[(i+1)%n]:p
    const d0=[p[0]-a[0],p[1]-a[1]],d1=[b[0]-p[0],b[1]-p[1]],l0=Math.hypot(...d0)||1,l1=Math.hypot(...d1)||1
    const t=[d0[0]/l0+d1[0]/l1,d0[1]/l0+d1[1]/l1],l=Math.hypot(...t)||1,q=[-t[1]/l,t[0]/l]
    const straight=Math.max(.35,Math.hypot(...d0)<1e-9||Math.hypot(...d1)<1e-9?1:l/2)
    return [q[0]*w/2/straight,q[1]*w/2/straight]
  })
}
// A flat line on the skin: seams, gaps, painted edges.
export function trace(s,points,w,{closed=true,lift=.004}={}){
  const mesh=new Mesh(),off=borders(points,w,closed),n=points.length
  const row=points.map(([u,v],i)=>[s.corner(u+off[i][0],v+off[i][1],lift),s.corner(u-off[i][0],v-off[i][1],lift)])
  for(let i=closed?0:1;i<n;i++){const a=row[(i+n-1)%n],b=row[i];mesh.quad(a[0],b[0],b[1],a[1])}
  return mesh
}
// A raised rim with sloping sides: frames, seals, handles.
export function bead(s,points,w,h,{closed=true,lift=0}={}){
  const mesh=new Mesh(),off=borders(points,w,closed),n=points.length
  const row=points.map(([u,v],i)=>{
    const [x,y]=off[i],c=s.normal(u,v),base=[1,-1].map(k=>s.at(u+x*k,v+y*k,lift)),top=[.62,-.62].map(k=>s.at(u+x*k,v+y*k,lift+h))
    const slope=k=>unit(...plus(unit(...less(base[k],base[1-k])),c,.9))
    return [vertex(base[0],slope(0)),vertex(top[0],unit(...plus(slope(0),c,2))),vertex(top[1],unit(...plus(slope(1),c,2))),vertex(base[1],slope(1))]
  })
  for(let i=closed?0:1;i<n;i++){const a=row[(i+n-1)%n],b=row[i];for(let k=0;k<3;k++)mesh.quad(a[k],b[k],b[k+1],a[k+1])}
  return mesh
}
// A filled outline without holes, for small pieces.
export function patch(s,points,lift=.004){
  const mesh=new Mesh(),n=points.length,m=[0,1].map(k=>points.reduce((a,p)=>a+p[k],0)/n)
  const middle=s.corner(...m,lift),v=points.map(p=>s.corner(p[0],p[1],lift))
  for(let i=0;i<n;i++)mesh.tri(middle,v[i],v[(i+1)%n])
  return mesh
}
// The space between two outlines with the same number of corners.
export function rim(s,outer,inner,lift0,lift1=lift0){
  const mesh=new Mesh(),n=outer.length,a=outer.map(p=>s.corner(p[0],p[1],lift0)),b=inner.map(p=>s.corner(p[0],p[1],lift1))
  for(let i=0;i<n;i++){const k=(i+1)%n;mesh.quad(a[i],a[k],b[k],b[i])}
  return mesh
}
// Four corners filled with a grid that follows a strongly curved skin.
export function curved(s,[a,b,c,d],nu,nv,lift=.004){
  const mesh=new Mesh(),at=(x,y)=>[0,1].map(k=>(a[k]*(1-x)+b[k]*x)*(1-y)+(d[k]*(1-x)+c[k]*x)*y)
  const grid=steps(0,1,nu).map(x=>steps(0,1,nv).map(y=>s.corner(...at(x,y),lift)))
  for(let i=0;i<nu;i++)for(let j=0;j<nv;j++)mesh.quad(grid[i][j],grid[i+1][j],grid[i+1][j+1],grid[i][j+1])
  return mesh
}
// A sheet over rows and columns of a surface.
export function hide(s,us,vs,lift=0){
  const mesh=new Mesh(),grid=us.map(u=>vs.map(v=>s.corner(u,v,lift)))
  for(let i=1;i<us.length;i++)for(let j=1;j<vs.length;j++)mesh.quad(grid[i-1][j-1],grid[i][j-1],grid[i][j],grid[i-1][j])
  return mesh
}

// ---- pieces that return ----
// A pneumatic tyre with grooves on its rim, the axle along X, its middle at x=0.
export function wheel(r,w,{fine=true,sides=fine?28:14,rim:hub=.56,finish=F.ALUMINIUM,holes=9}={}){
  const m=model(),h=w/2,t=r*hub
  const tyre=fine?[[-h*.72,t],[-h*.98,t*1.12],[-h,r*.84],[-h*.86,r*.965],[-h*.62,r],[-h*.4,r],[-h*.38,r*.975],[-h*.3,r*.975],[-h*.28,r],[-h*.05,r],[-h*.04,r*.975],
    [h*.04,r*.975],[h*.05,r],[h*.28,r],[h*.3,r*.975],[h*.38,r*.975],[h*.4,r],[h*.62,r],[h*.86,r*.965],[h,r*.84],[h*.98,t*1.12],[h*.72,t]]:
    [[-h*.72,t],[-h,r*.84],[-h*.6,r],[h*.6,r],[h,r*.84],[h*.72,t]]
  m.put(F.TYRE,turnedX(tyre,sides))
  for(const s of [-1,1]){
    const dish=turnedX([[h*.86,t*1.06],[h*.9,t*.98],[h*.5,t*.84],[h*.44,t*.5],[h*.7,t*.44],[h*.78,t*.3],[h*.8,0]],sides)
    m.put(finish,s>0?dish:dish.mirrored())
    if(!fine)continue
    for(let i=0;i<holes;i++){
      const a=TAU*i/holes,p=[s*h*.52,Math.cos(a)*t*.67,Math.sin(a)*t*.67]
      m.put(F.GAP,rod(p,[s*(h*.52+.006),p[1],p[2]],t*.085,8))
    }
    for(let i=0;i<8;i++){const a=TAU*(i+.5)/8;m.put(F.DARK_STEEL,bolt([s*h*.72,Math.cos(a)*t*.37,Math.sin(a)*t*.37],[s,0,0],t*.045,.01))}
  }
  return m
}
export const at=(x,y,z,m)=>m.moved(x,y,z)
export {F,Mesh,steps,rounded,unit,vertex}
