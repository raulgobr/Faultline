import {seeded,TAU} from '../../src/game/common.js'
import {Mesh,vertex,unit,cross,mix} from '../../src/game/automotive-mesh.js'
import {SPROUT as S} from '../../src/game/greens.js'

// Leaves, petals, stems and soil for the models of small plants. A corner says
// which colour of the palette it has and how open it lies, see greens.js.
export {S,seeded,TAU,Mesh,unit,cross,mix}
export const dice=rng=>.02+.93*rng()
export const add=(a,b,k=1)=>[a[0]+b[0]*k,a[1]+b[1]*k,a[2]+b[2]*k]
export const around=(a,y=0)=>[Math.sin(a),y,Math.cos(a)]
export const blend=(a,b,k)=>unit(mix(a[0],b[0],k),mix(a[1],b[1],k),mix(a[2],b[2],k))
export const any=(rng,up=0)=>{const a=rng()*TAU,y=2*rng()-1,r=Math.sqrt(1-y*y);return unit(Math.sin(a)*r,y+up,Math.cos(a)*r)}

// The frame of a leaf that grows along `dir` and faces `face`.
function frame(dir,face){
  let side=cross(dir,face)
  if(Math.hypot(...side)<1e-3)side=cross(dir,[.3,.2,.9])
  side=unit(...side)
  return [side,unit(...cross(side,dir))]
}
// A folded leaf of two triangles. `out` is where the plant faces: light on a
// plant follows its outline more than the single leaf.
export function leaf(mesh,p,dir,face,long,wide,color,open,{out=face,fold=.12,droop=.1,own=.45}={}){
  const [side,up]=frame(dir,face),n=blend(out,up,own)
  const at=(u,v,h)=>add(add(add(p,dir,long*v),side,wide*u),up,long*h)
  const base=vertex(at(0,0,0),n,color,open*.62),tip=vertex(at(0,1,-droop),n,color,Math.min(1,open*1.08))
  const l=vertex(at(-.5,.45,fold),blend(n,side,-.22),color,open),r=vertex(at(.5,.45,fold),blend(n,side,.22),color,open)
  mesh.v.push(base,r,tip,base,tip,l)
}
// A larger leaf with a rounded outline that hangs over at its end.
export function blade(mesh,p,dir,face,long,wide,color,open,{out=face,rows=3,droop=.35,fold=.1,own=.55,shape=v=>Math.sin(Math.PI*Math.pow(v,.75))}={}){
  const [side,up]=frame(dir,face),row=[]
  for(let i=0;i<=rows;i++){
    const v=i/rows,w=wide*.5*Math.max(i&&i<rows?.12:0,shape(v)),mid=add(add(p,dir,long*v*(1-.18*droop*v)),up,-long*droop*v*v)
    const n=blend(out,unit(...add(up,dir,droop*v*1.4)),own),o=open*mix(.6,1.05,v)
    row.push([vertex(add(add(mid,side,-w),up,fold*w),blend(n,side,-.25),color,Math.min(1,o)),vertex(mid,n,color,Math.min(1,o*.93)),vertex(add(add(mid,side,w),up,fold*w),blend(n,side,.25),color,Math.min(1,o))])
  }
  for(let i=0;i<rows;i++){
    const [a,b,c]=row[i],[d,e,f]=row[i+1]
    if(i<rows-1)mesh.v.push(a,b,e,a,e,d,b,c,f,b,f,e)
    else mesh.v.push(a,b,e,b,c,e)
  }
}
// A stem of three sides between two points.
export function stem(mesh,a,b,r0,r1,color,open=.5,shut=open*.5){
  const dir=unit(b[0]-a[0],b[1]-a[1],b[2]-a[2]),[side,up]=frame(dir,Math.abs(dir[1])>.9?[1,0,0]:[0,1,0]),low=[],high=[]
  for(let i=0;i<=3;i++){
    const t=i/3*TAU,n=unit(...add([side[0]*Math.cos(t),side[1]*Math.cos(t),side[2]*Math.cos(t)],up,Math.sin(t)))
    low.push(vertex(add(a,n,r0),n,color,shut));high.push(vertex(add(b,n,r1),n,color,open))
  }
  for(let i=0;i<3;i++)mesh.quad(low[i],low[i+1],high[i+1],high[i])
}
// A flower seen from its face: petals round a heart.
export function floret(mesh,p,face,r,petals,color,open,rng,{heart=0,cup=.25,wide=.95,waist=.72}={}){
  const [side,up]=frame(unit(...cross(face,[.31,.12,.94])),face),turn=rng()*TAU,mid=vertex(p,face,color,open*.6)
  for(let i=0;i<petals;i++){
    const at=(t,k,h)=>add(add(add(p,side,Math.cos(t)*r*k),unit(...cross(face,side)),Math.sin(t)*r*k),face,r*h),t=turn+i/petals*TAU,w=wide*Math.PI/petals
    const l=vertex(at(t-w*.62,waist,cup*waist),face,color,open),r1=vertex(at(t+w*.62,waist,cup*waist),face,color,open),tip=vertex(at(t,1,cup),face,color,Math.min(1,open*1.1))
    mesh.v.push(mid,l,tip,mid,tip,r1)
  }
  if(heart){
    const ring=[],top=vertex(add(p,face,r*.22),face,S.HEART+.5,open),n=5
    for(let i=0;i<=n;i++){const t=i/n*TAU;ring.push(vertex(add(add(add(p,side,Math.cos(t)*r*heart),unit(...cross(face,side)),Math.sin(t)*r*heart),face,r*.1),face,S.HEART+.5,open*.8))}
    for(let i=0;i<n;i++)mesh.v.push(top,ring[i],ring[i+1])
  }
  void up
}
// A closed dark body under the leaves, so that nobody sees through a hedge.
export function core([x,y,z],[w,h,d],color,open=.1){
  const mesh=new Mesh(),half=[w/2,h/2,d/2]
  for(let k=0;k<3;k++)for(const s of [-1,1]){
    const i=(k+1)%3,j=(k+2)%3,n=[0,0,0]
    n[k]=s
    const at=(a,b)=>{const p=[x,y,z];p[k]+=s*half[k];p[i]+=a*half[i];p[j]+=b*half[j];return vertex(p,n,color,open)}
    mesh.quad(at(-1,-1),at(1,-1),at(1,1),at(-1,1))
  }
  return mesh
}
export function ball(p,r,squash,color,open=.1,nu=8,nv=5){
  const mesh=new Mesh(),at=(i,j)=>{
    const a=i/nu*TAU,b=(j/nv-.5)*Math.PI,n=[Math.sin(a)*Math.cos(b),Math.sin(b),Math.cos(a)*Math.cos(b)]
    return vertex([p[0]+n[0]*r,p[1]+n[1]*r*squash,p[2]+n[2]*r],n,color,open)
  }
  for(let i=0;i<nu;i++)for(let j=0;j<nv;j++)mesh.quad(at(i,j),at(i+1,j),at(i+1,j+1),at(i,j+1))
  return mesh
}
// Soil with crumbs, a slightly domed sheet of w by d metres.
export function soil(mesh,w,d,y,rng,{nx=6,nz=6,rise=.02,color=S.SOIL,open=.5}={}){
  const rows=[]
  for(let i=0;i<=nx;i++)rows.push(Array.from({length:nz+1},(_,j)=>{
    const u=i/nx-.5,v=j/nz-.5,edge=(1-4*u*u)*(1-4*v*v)
    return vertex([u*w,y+rise*edge+(edge>.01?.012*(rng()-.5):0),v*d],unit((rng()-.5)*.5,1,(rng()-.5)*.5),color+dice(rng),open*(.7+.5*rng()))
  }))
  for(let i=0;i<nx;i++)for(let j=0;j<nz;j++)mesh.quad(rows[i][j],rows[i][j+1],rows[i+1][j+1],rows[i+1][j])
}
