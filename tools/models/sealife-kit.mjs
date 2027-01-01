// Tools for bodies with a skin: lofts along a curved spine, fins and wings. Two
// numbers go with every corner in place of a texture coordinate, and the material
// (src/render/materials/sealife.js) reads them:
//   u  what moves the corner: 0 the spine, 1 a wing, 2 to 3 the neck, by how far
//   v  its place in the row of colours of the animal, 0 to 7, blended between
import {Mesh,sheet,spline,steps,unit,cross} from '../../src/game/automotive-mesh.js'

const HALF=Math.PI/2
const constant=x=>typeof x==='function'?x:()=>x
// A closed body. `rows` run from the tail to the nose, or from the breast up to
// the bill: [x, y, above, below, half the width], measured square to the spine.
// `tone(t,a,p)` and `code(t,a,p)` get the place along the spine in rows, the
// angle around it (0 starboard, PI/2 top) and the point.
export function trunk(rows,{fine=3,round=20,tone=0,code=0,power=1}={}){
  const n=rows.length-1,line=spline(rows.map((_,i)=>i),rows),row=[],next=[],e=.02
  const paint=constant(tone),part=constant(code),bulge=x=>Math.sign(x)*Math.abs(x)**power
  const at=(t,a)=>{
    line(t,row)
    const [x,y,above,below,wide]=row
    line(t+e,next)
    let dx=next[0],dy=next[1]
    line(t-e,next)
    dx-=next[0];dy-=next[1]
    const l=Math.hypot(dx,dy)||1,s=bulge(Math.sin(a)),h=(s>0?above:below)*s
    return [x-dy/l*h,y+dx/l*h,wide*bulge(Math.cos(a))]
  }
  return sheet(steps(0,n,n*fine),steps(-HALF,3*HALF,round),at,{h:.01,k:.01,uv:(t,a,p)=>[part(t,a,p),paint(t,a,p)]})
}
// A fin, a fluke or a wing: `rows` from its root to its tip, each with the
// leading and the trailing edge and half the thickness: [[x,y,z],[x,y,z],d].
// `normal` is the way out of its flat side.
export function blade(rows,{fine=3,round=10,normal=[0,1,0],tone=0,code=0}={}){
  const flat=rows.map(([a,b,d])=>[...a,...b,d]),n=rows.length-1,line=spline(flat.map((_,i)=>i),flat),row=[]
  const paint=constant(tone),part=constant(code)
  const at=(t,a)=>{
    line(t,row)
    const c=.5+.5*Math.cos(a),d=row[6]*Math.sin(a)*(.5+.9*Math.sqrt(c))
    return [0,1,2].map(k=>row[3+k]+(row[k]-row[3+k])*c+normal[k]*d)
  }
  const mesh=sheet(steps(0,n,n*fine),steps(0,Math.PI*2,round),at,{h:.01,k:.01,uv:(t,a,p)=>[part(t,a,p),paint(t,a,p)]})
  return outward(mesh)
}
// Which way a blade was drawn decides on which side its normals fall. The sum of
// its volume says whether they look out.
function outward(mesh){
  let sum=0
  for(let i=0;i<mesh.v.length;i+=3){
    const [a,b,c]=[mesh.v[i],mesh.v[i+1],mesh.v[i+2]],m=cross(b,c)
    sum+=a[0]*m[0]+a[1]*m[1]+a[2]*m[2]
  }
  const mid=mesh.bounds().p
  let out=0
  for(let i=0;i<mesh.v.length;i++){
    const v=mesh.v[i]
    out+=(v[0]-mid[0])*v[3]+(v[1]-mid[1])*v[4]+(v[2]-mid[2])*v[5]
  }
  return out<0?mesh.reversed():mesh
}
// The other side of the animal.
export const twin=mesh=>{
  const m=mesh.map(v=>{v[2]=-v[2];v[5]=-v[5]})
  for(let i=0;i<m.v.length;i+=3)[m.v[i+1],m.v[i+2]]=[m.v[i+2],m.v[i+1]]
  return m
}
export const pair=mesh=>new Mesh(mesh.v.slice()).add(twin(mesh))
// A ball, or an egg.
export function bead([x,y,z],[a,b,c],{tone=0,code=0,round=8}={}){
  return sheet(steps(-HALF,HALF,Math.max(3,round>>1)),steps(0,Math.PI*2,round),(t,s)=>
    [x+a*Math.sin(t),y+b*Math.cos(t)*Math.sin(s),z+c*Math.cos(t)*Math.cos(s)],{h:.01,k:.01,uv:()=>[code,tone]})
}
// A line on a skin, such as a mouth: a thin tube through points.
export function seam(points,r,{tone=0,code=0,round=5}={}){
  const line=spline(points.map((_,i)=>i),points),p=[],q=[]
  return sheet(steps(0,points.length-1,(points.length-1)*3),steps(0,Math.PI*2,round),(t,a)=>{
    line(t,p)
    line(t+.02,q)
    const along=unit(q[0]-p[0],q[1]-p[1],q[2]-p[2]),side=unit(...cross(along,[0,1,0])),over=cross(side,along)
    const l=typeof r==='function'?r(t/(points.length-1)):r
    return [0,1,2].map(k=>p[k]+(side[k]*Math.cos(a)+over[k]*Math.sin(a))*l)
  },{h:.01,k:.01,uv:()=>[code,tone]})
}
export const mixed=(a,b,t)=>a+(b-a)*Math.min(1,Math.max(0,t))
export const soft=(a,b,x)=>{const t=Math.min(1,Math.max(0,(x-a)/(b-a)));return t*t*(3-2*t)}
