import {TAU} from './common.js'
import {Mesh,cross,unit,vertex} from './automotive-mesh.js'

// The workshop of the great machine: flat sheets, folded bodies, riveted plates.
// Everything is in metres. Faces are flat and have hard edges, because nothing on
// it was ever pressed: it was cut, bent and riveted.
const minus=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]]
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2]
const middle=ring=>[0,1,2].map(k=>ring.reduce((s,p)=>s+p[k],0)/ring.length)

// A flat face. Its normal points away from a place inside the body.
export function facet(mesh,points,inside){
  let n=[0,0,0]
  for(let i=0;i<points.length;i++){
    const a=points[i],b=points[(i+1)%points.length]
    n[0]+=(a[1]-b[1])*(a[2]+b[2])
    n[1]+=(a[2]-b[2])*(a[0]+b[0])
    n[2]+=(a[0]-b[0])*(a[1]+b[1])
  }
  n=unit(...n)
  if(dot(n,minus(middle(points),inside))<0)n=n.map(x=>-x)
  const corners=points.map(p=>vertex(p,n,(p[0]+p[2])*.2,p[1]*.2))
  for(let i=2;i<corners.length;i++)mesh.tri(corners[0],corners[i-1],corners[i])
  return mesh
}
// A closed body between outlines with the same number of corners.
export function loft(rings,{open=false}={}){
  const mesh=new Mesh(),mids=rings.map(middle)
  for(let i=1;i<rings.length;i++){
    const a=rings[i-1],b=rings[i],inside=middle([mids[i-1],mids[i]])
    for(let j=0;j<a.length;j++){
      const k=(j+1)%a.length
      facet(mesh,[a[j],a[k],b[k],b[j]],inside)
    }
  }
  if(!open)facet(mesh,rings[0],mids[1])
  return facet(mesh,rings.at(-1),mids.at(-2))
}
// A plain box, twelve triangles. `turn` bends every corner into its place.
export function brick([x,y,z],[w,h,d],turn=p=>p){
  const ring=k=>[[-1,-1],[1,-1],[1,1],[-1,1]].map(([a,b])=>turn([x+a*w*.5,y+b*h*.5,z+k*d*.5]))
  return loft([ring(-1),ring(1)])
}
// Eight corners across a hull that runs along z: roof, waist and keel.
export const rib=(z,[top,yt],[mid,y1,y2],[low,yb])=>
  [[-top,yt,z],[top,yt,z],[mid,y1,z],[mid,y2,z],[low,yb,z],[-low,yb,z],[-mid,y2,z],[-mid,y1,z]]
// And across a limb that runs along y. `c` takes off the corners.
export const girth=(y,w,d,c=.3,z=0)=>{
  const a=w*.5,b=d*.5
  return [[a-c,y,z+b],[a,y,z+b-c],[a,y,z-b+c],[a-c,y,z-b],[c-a,y,z-b],[-a,y,z-b+c],[-a,y,z+b-c],[c-a,y,z+b]]
}

// Outlines of plates, counterclockwise in the two axes of their surface.
export const oblong=(w,h,c=0,x=0,y=0)=>{
  const a=w*.5,b=h*.5
  const points=c?[[-a+c,-b],[a-c,-b],[a,-b+c],[a,b-c],[a-c,b],[-a+c,b],[-a,b-c],[-a,-b+c]]:[[-a,-b],[a,-b],[a,b],[-a,b]]
  return points.map(([u,v])=>[u+x,v+y])
}
const area=points=>points.reduce((s,p,i)=>{const q=points[(i+1)%points.length];return s+p[0]*q[1]-q[0]*p[1]},0)
// The outline moved inwards by the same distance on every side.
export const shrunk=(points,by)=>points.map((p,i)=>{
  const n=points.length,a=points[(i+n-1)%n],b=points[(i+1)%n]
  const l=Math.hypot(p[0]-a[0],p[1]-a[1]),m=Math.hypot(b[0]-p[0],b[1]-p[1])
  const x=-(p[1]-a[1])/l-(b[1]-p[1])/m,y=(p[0]-a[0])/l+(b[0]-p[0])/m,k=2*by/(x*x+y*y)
  return [p[0]+x*k,p[1]+y*k]
})

const SIDES=5
// The head of a rivet on a surface with the axes u, v and the normal n.
function rivet(mesh,p,u,v,n,r){
  const at=(i,out,up,lean)=>{
    const c=Math.cos(i*TAU/SIDES),s=Math.sin(i*TAU/SIDES),way=[0,1,2].map(k=>u[k]*c+v[k]*s)
    return vertex([0,1,2].map(k=>p[k]+way[k]*out*r+n[k]*up*r),unit(...[0,1,2].map(k=>way[k]*lean+n[k]*(1-lean))))
  }
  const top=vertex([0,1,2].map(k=>p[k]+n[k]*.72*r),n)
  for(let i=0;i<SIDES;i++){
    const a=at(i,1,0,.8),b=at(i+1,1,0,.8),c=at(i+1,.66,.52,.45),d=at(i,.66,.52,.45)
    mesh.quad(a,b,c,d)
    mesh.tri(d,c,top)
  }
}
// Plates of armour and their rivets on one body. `on` picks a surface: a place on it
// and its two axes. The plate lies on top of that, with a bevelled rim.
export class Armour{
  constructor(){
    this.plates=new Mesh()
    this.studs=new Mesh()
  }
  plate({at,u,v},outline,{thick=.16,bevel=.06,pitch=.72,inset=.19,head=.082}={}){
    if(area(outline)<0)outline=outline.slice().reverse()
    u=unit(...u);v=unit(...v)
    const n=cross(u,v),place=([a,b],h)=>[0,1,2].map(k=>at[k]+u[k]*a+v[k]*b+n[k]*h)
    const rim=shrunk(outline,bevel)
    this.plates.add(loft([outline.map(p=>place(p,-.05)),outline.map(p=>place(p,thick-bevel)),rim.map(p=>place(p,thick))],{open:true}))
    if(!pitch)return this
    const line=shrunk(outline,inset)
    line.forEach((a,i)=>{
      const b=line[(i+1)%line.length],count=Math.max(1,Math.round(Math.hypot(b[0]-a[0],b[1]-a[1])/pitch))
      for(let k=0;k<count;k++)rivet(this.studs,place([a[0]+(b[0]-a[0])*k/count,a[1]+(b[1]-a[1])*k/count],thick),u,v,n,head)
    })
    return this
  }
  // The same on the other side of the machine.
  both(){
    this.plates=this.plates.both()
    this.studs=this.studs.both()
    return this
  }
}
// Slanted bars of hazard paint across a strip of a surface.
export function hazard({at,u,v},length,height,{bar=.42,lift=.02,slant=.8}={}){
  u=unit(...u);v=unit(...v)
  const mesh=new Mesh(),n=cross(u,v),place=(a,b)=>[0,1,2].map(k=>at[k]+u[k]*a+v[k]*b+n[k]*lift)
  const inside=[0,1,2].map(k=>at[k]-n[k]),count=Math.max(1,Math.floor(length/(bar*2)))
  const from=-(count*2-1)*bar*.5-slant*height*.25
  for(let i=0;i<count;i++){
    const a=from+i*bar*2,s=slant*height*.5
    facet(mesh,[place(a-s*.5,-height*.5),place(a+bar-s*.5,-height*.5),place(a+bar+s*.5,height*.5),place(a+s*.5,height*.5)],inside)
  }
  return mesh
}
// Painted figures, cut like a stencil: outlines on a field three wide and five high.
const glyphs={
  0:[[[0,0],[1.2,0],[1.2,.8],[.8,.8],[.8,4.2],[1.2,4.2],[1.2,5],[0,5]],[[3,0],[1.8,0],[1.8,.8],[2.2,.8],[2.2,4.2],[1.8,4.2],[1.8,5],[3,5]]],
  7:[[[0,4.2],[3,4.2],[3,5],[0,5]],[[.7,0],[1.55,0],[3,4],[2.15,4]]]
}
export function stencil({at,u,v},text,size,lift){
  u=unit(...u);v=unit(...v)
  const mesh=new Mesh(),n=cross(u,v),k=size/5,wide=text.length*3.8-.8
  const inside=[0,1,2].map(i=>at[i]-n[i])
  ;[...text].forEach((c,i)=>{
    for(const outline of glyphs[c]){
      const points=outline.map(([a,b])=>{
        const x=(a+i*3.8-wide*.5)*k,y=(b-2.5)*k
        return [0,1,2].map(j=>at[j]+u[j]*x+v[j]*y+n[j]*lift)
      })
      // Halves of a zero are hollow. Cut them into strips that a fan can fill.
      if(points.length>4)for(const [a,b,c2,d] of [[0,1,2,3],[0,3,4,7],[4,5,6,7]])facet(mesh,[points[a],points[b],points[c2],points[d]],inside)
      else facet(mesh,points,inside)
    }
  })
  return mesh
}
