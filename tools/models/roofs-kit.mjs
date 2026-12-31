// Helpers for everything that stands on roofs and hangs on facades. A Kit
// collects meshes by finish, in metres. `fine` is true for the close-up: the
// same builder makes both versions, so that a piece never changes its outline.
import {Mesh,merge,block,lathe,vertex,unit,cross} from '../../src/game/automotive-mesh.js'
import {FINISH} from '../../src/game/finishes.js'

export const F=FINISH
export const TAU=Math.PI*2
const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]]
const plus=(a,b,t=1)=>[a[0]+b[0]*t,a[1]+b[1]*t,a[2]+b[2]*t]
const sides=['l','r','b','t','k','f']

// A box with sharp edges. `skip` names faces nobody can see:
// l r left and right, b t bottom and top, k f back and front.
export function crate([x,y,z],[w,h,d],skip=''){
  const m=new Mesh(),c=[x,y,z],half=[w/2,h/2,d/2]
  for(let k=0;k<3;k++)for(const s of [-1,1]){
    if(skip.includes(sides[k*2+(s>0)]))continue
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
// Lay a mesh that was built around the Y axis along the line from a to b.
export function aim(mesh,a,b,ref){
  const along=unit(...sub(b,a)),r=ref??(Math.abs(along[1])>.9?[1,0,0]:[0,1,0])
  const x=unit(...cross(r,along)),z=cross(x,along),mid=a.map((v,i)=>(v+b[i])/2)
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
export const beam=(a,b,w,h,ref)=>aim(crate([0,0,0],[w,reach(a,b),h]),a,b,ref)
// Round the corners of a line of points, then draw a tube along it.
export function bent(points,radius,steps=4){
  const out=[points[0]]
  for(let i=1;i<points.length-1;i++){
    const p=points[i],a=unit(...sub(points[i-1],p)),b=unit(...sub(points[i+1],p))
    const from=plus(p,a,radius),to=plus(p,b,radius)
    for(let k=0;k<=steps;k++){
      const t=k/steps,s=1-t
      out.push([0,1,2].map(j=>s*s*from[j]+2*s*t*p[j]+t*t*to[j]))
    }
  }
  out.push(points.at(-1))
  return out
}
export function tube(path,r,n=8,caps=false){
  const m=new Mesh(),radius=typeof r==='function'?r:()=>r
  let side
  const rings=path.map((p,i)=>{
    const along=unit(...sub(path[Math.min(i+1,path.length-1)],path[Math.max(0,i-1)]))
    side=side?unit(...plus(side,along,-(side[0]*along[0]+side[1]*along[1]+side[2]*along[2]))):
      unit(...cross(Math.abs(along[1])>.9?[1,0,0]:[0,1,0],along))
    const over=cross(along,side),k=radius(i/(path.length-1))
    return Array.from({length:n+1},(_,j)=>{
      const a=j/n*TAU,c=Math.cos(a),s=Math.sin(a),d=side.map((v,q)=>v*c+over[q]*s)
      return vertex(plus(p,d,k),d,j/n,i/(path.length-1))
    })
  })
  for(let i=0;i<rings.length-1;i++)for(let j=0;j<n;j++)m.quad(rings[i][j],rings[i+1][j],rings[i+1][j+1],rings[i][j+1])
  if(caps)for(const i of [0,rings.length-1]){
    const q=path[i],o=path[i?i-1:1],d=unit(...sub(q,o)),ring=rings[i]
    for(let j=1;j<n-1;j++)m.tri(vertex(ring[0],d),vertex(ring[j],d),vertex(ring[j+1],d))
  }
  return m
}
// A hoop around the Y axis through (x,y,z).
export const hoop=(x,y,z,R,r,n=24,m=4)=>lathe(Array.from({length:m+1},(_,i)=>{
  const a=TAU*i/m+.4
  return [R+r*Math.sin(a),r*Math.cos(a)]
}),n).moved(x,y,z)
// Any flat outline, one-sided, with the normal it should have.
export function face(points,n){
  const m=new Mesh(),v=points.map((p,i)=>vertex(p,n,i%2,i>1?1:0))
  for(let i=2;i<v.length;i++)m.tri(v[0],v[i-1],v[i])
  return m
}
// An outline in (x,y), or (z,y) for axis 0, pushed out along the other axis.
export function extrude(outline,from,to,axis=2,caps=true){
  const m=new Mesh(),n=outline.length
  const put=([a,b],t)=>axis===2?[a,b,t]:axis===0?[t,b,a]:[a,t,b]
  let area=0
  outline.forEach((p,i)=>{const q=outline[(i+1)%n];area+=p[0]*q[1]-q[0]*p[1]})
  const turn=Math.sign(area)
  outline.forEach((p,i)=>{
    const q=outline[(i+1)%n],l=Math.hypot(q[0]-p[0],q[1]-p[1])||1
    const d=put([(q[1]-p[1])/l*turn,(p[0]-q[0])/l*turn],0)
    m.quad(vertex(put(p,from),d,0,0),vertex(put(q,from),d,1,0),vertex(put(q,to),d,1,1),vertex(put(p,to),d,0,1))
  })
  if(caps)for(const [t,s] of [[from,-1],[to,1]]){
    const d=put([0,0],s*Math.sign(to-from))
    m.add(face(outline.map(p=>put(p,t)),d))
  }
  return m
}

export class Kit{
  constructor(fine){this.fine=fine;this.bins=new Map()}
  put(finish,...meshes){
    const bin=this.bins.get(finish)??this.bins.set(finish,new Mesh()).get(finish)
    bin.add(...meshes)
    return this
  }
  parts(){return [...this.bins]}
  // Solid pieces get a soft edge close up and a sharp one otherwise.
  box(f,x,y,z,w,h,d,bevel=.012,skip=''){
    return this.put(f,this.fine&&bevel?block([x,y,z],[w,h,d],bevel):crate([x,y,z],[w,h,d],skip))
  }
  crate(f,x,y,z,w,h,d,skip=''){return this.put(f,crate([x,y,z],[w,h,d],skip))}
  rod(f,a,b,r,n=8,caps=false){return this.put(f,rod(a,b,r,this.fine?n:Math.max(4,n>>1),caps))}
  beam(f,a,b,w,h=w,ref){return this.put(f,beam(a,b,w,h,ref))}
  tube(f,points,r,{n=8,bend=0,steps=4,caps=false}={}){
    const path=bend?bent(points,bend,this.fine?steps:2):points
    return this.put(f,tube(path,r,this.fine?n:Math.max(4,n>>1),caps))
  }
  hoop(f,x,y,z,R,r,n=28,m=4){return this.put(f,hoop(x,y,z,R,r,this.fine?n:Math.max(8,n>>1),this.fine?m:3))}
  lathe(f,x,y,z,profile,n=24){return this.put(f,lathe(profile,this.fine?n:Math.max(8,n>>1)).moved(x,y,z))}
  // Hexagon heads along a row of points, `d` is the way they look.
  bolts(f,points,d,r=.014){
    if(this.fine)for(const p of points)this.put(f,rod(p,plus(p,d,r*1.1),r,6,true))
    return this
  }
  // Sloping slats between two uprights, looking towards +z.
  slats(f,x0,x1,y0,y1,z,{pitch=.09,deep=.06,back=true}={}){
    const n=Math.max(2,Math.round((y1-y0)/(this.fine?pitch:pitch*1.9))),h=(y1-y0)/n,m=new Mesh()
    for(let i=0;i<n;i++){
      const y=y0+i*h,t=h*.16,k=Math.hypot(h*.8,deep)
      const slope=[0,deep/k,h*.8/k]
      m.quad(vertex([x0,y+t,z],slope,0,0),vertex([x1,y+t,z],slope,1,0),
        vertex([x1,y+t+h*.8,z-deep],slope,1,1),vertex([x0,y+t+h*.8,z-deep],slope,0,1))
      if(this.fine){
        m.quad(vertex([x0,y,z],[0,0,1]),vertex([x1,y,z],[0,0,1]),vertex([x1,y+t,z],[0,0,1]),vertex([x0,y+t,z],[0,0,1]))
        m.quad(vertex([x0,y,z],[0,-1,0]),vertex([x1,y,z],[0,-1,0]),vertex([x1,y,z-deep],[0,-1,0]),vertex([x0,y,z-deep],[0,-1,0]))
      }
    }
    this.put(f,m)
    if(back)this.put(F.GAP,face([[x0,y0,z-deep-.004],[x1,y0,z-deep-.004],[x1,y1,z-deep-.004],[x0,y1,z-deep-.004]],[0,0,1]))
    return this
  }
  // Wire guard over a fan that blows up, with its blades and motor below.
  fan(x,y,z,R,{rings=6,spokes=8,blades=5,wire=F.STEEL,paint=F.DARK_STEEL,drop=.14}={}){
    const {fine}=this,n=fine?rings:2
    for(let i=1;i<=n;i++)this.put(wire,hoop(x,y+.012*(1-i/n),z,R*i/n*.985,fine?.0055:.009,fine?26:14,fine?3:3))
    for(let i=0;i<(fine?spokes:4);i++){
      const a=TAU*i/(fine?spokes:4)+.2,c=Math.cos(a),s=Math.sin(a)
      this.put(wire,rod([x+c*R*.06,y+.016,z+s*R*.06],[x+c*R,y+.004,z+s*R],fine?.006:.009,3))
    }
    const m=new Mesh()
    for(let i=0;i<blades;i++){
      const a=TAU*i/blades,rows=[]
      for(const [r,w,t] of [[.14,.26,.09],[.5,.36,.07],[.9,.42,.045]]){
        const q=w/2/Math.max(r,.3)*.8,p=(b,h)=>[x+Math.cos(b)*r*R,y-drop+h,z+Math.sin(b)*r*R]
        rows.push([p(a-q,-t),p(a+q,t)])
      }
      for(let k=0;k<2;k++)for(const s of [1,-1]){
        const [p,q]=rows[k],[u,v]=rows[k+1]
        m.quad(...[p,q,v,u].map(c=>vertex(c,[0,s,0])))
      }
    }
    this.put(paint,m)
    this.lathe(paint,x,y-drop,z,[[0,.09],[R*.15,.08],[R*.17,.05],[R*.17,-.08]],14)
    this.put(F.GAP,face(Array.from({length:12},(_,i)=>[x+Math.cos(TAU*i/12)*R,y-drop-.16,z-Math.sin(TAU*i/12)*R]),[0,1,0]))
    return this
  }
  // A handwheel or a lamp: something round on a short stalk.
  wheel(f,p,d,R=.09){
    const q=plus(p,d,.12)
    this.rod(F.STEEL,p,q,.012,6)
    const m=hoop(0,0,0,R,.011,this.fine?16:8,this.fine?4:3)
    return this.put(f,aim(m,plus(q,d,-.01),plus(q,d,.01)),
      ...[0,1,2].map(i=>aim(rod([-R*Math.cos(i*2.1),0,-R*Math.sin(i*2.1)],[0,0,0],.007,4),plus(q,d,-.01),plus(q,d,.01))))
  }
}

// Both versions of a shape from one builder. `box` is the box of the part.
export function* pair(name,p,s,build,{reach:far=.5,strength=1,edge,closeEdge,...more}={}){
  for(const fine of [false,true]){
    const kit=new Kit(fine)
    build(kit,fine)
    const e=fine?closeEdge??edge:edge
    yield {name:name+(fine?'+':''),box:{p,s},parts:kit.parts(),shade:{reach:far,strength},...(e?{edge:e}:{}),...more}
  }
}
export {Mesh,merge,block,lathe,vertex,plus}
