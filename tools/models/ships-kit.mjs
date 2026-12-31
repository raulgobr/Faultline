import {FINISH as F} from '../../src/game/finishes.js'
import {Mesh,bar,cross,lathe,rounded,round,strip,sweep,unit,vertex} from '../../src/game/automotive-mesh.js'

// Small pieces that every ship is made of: rods, rails, ladders, windows, doors,
// letters. Metres, Y up. Wall pieces are built facing +Z around their own middle
// and put on a wall with onWall().
const {sin,cos,hypot,abs,max,ceil,floor,PI}=Math
export const TAU=PI*2
export {F}

// Meshes sorted by finish. `fine` is true for the close-up.
export class Build{
  constructor(fine){
    this.fine=fine
    this.by=new Map()
  }
  add(finish,...meshes){
    let m=this.by.get(finish)
    if(!m)this.by.set(finish,m=new Mesh())
    m.add(...meshes)
    return this
  }
  // Another build, moved by a function of its meshes.
  take(other,place=m=>m){
    for(const [finish,mesh] of other.by)this.add(finish,place(mesh))
    return this
  }
  get parts(){return [...this.by].filter(([,m])=>m.v.length)}
  get triangles(){return this.parts.reduce((n,[,m])=>n+m.triangles,0)}
}

const AXES=['x','y','z']
// A box without bevels. `skip` names faces that nobody sees, such as '-y+x'.
export function cube(x,y,z,w,h,d,skip=''){
  const m=new Mesh(),c=[x,y,z],half=[w/2,h/2,d/2]
  for(let a=0;a<3;a++)for(const s of [-1,1]){
    if(skip.includes((s>0?'+':'-')+AXES[a]))continue
    const i=(a+1)%3,j=(a+2)%3,n=[0,0,0]
    n[a]=s
    const at=(p,q)=>{
      const v=[0,0,0]
      v[a]=c[a]+s*half[a];v[i]=c[i]+p*half[i];v[j]=c[j]+q*half[j]
      return a===1?vertex(v,n,v[0],v[2]):vertex(v,n,a?v[0]:v[2],v[1])
    }
    m.quad(at(-1,-1),at(1,-1),at(1,1),at(-1,1))
  }
  return m
}
// A round bar between two points, thinner at the end if asked.
export function rod(a,b,r,n=6,caps=false,r2=r){
  const d=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],l=hypot(...d)||1,t=d.map(x=>x/l)
  const u=unit(...cross(abs(t[1])<.9?[0,1,0]:[1,0,0],t)),v=cross(t,u),m=new Mesh()
  const turn=i=>[0,1,2].map(k=>u[k]*cos(TAU*i/n)+v[k]*sin(TAU*i/n))
  const ring=(p,size,at)=>Array.from({length:n+1},(_,i)=>{
    const q=turn(i)
    return vertex(p.map((x,k)=>x+q[k]*size),q,i/n*TAU*r,at)
  })
  const A=ring(a,r,0),B=ring(b,r2,l)
  for(let i=0;i<n;i++)m.quad(A[i],A[i+1],B[i+1],B[i])
  if(caps)for(const [p,size,s] of [[a,r,-1],[b,r2,1]]){
    const q=t.map(x=>x*s),c=vertex(p,q),rim=Array.from({length:n+1},(_,i)=>vertex(p.map((x,k)=>x+turn(i)[k]*size),q))
    for(let i=0;i<n;i++)m.tri(c,rim[i],rim[i+1])
  }
  return m
}
export function pipe(points,r,n=6){
  const m=new Mesh()
  for(let i=1;i<points.length;i++)m.add(rod(points[i-1],points[i],r,n))
  return m
}
// Something turned on a lathe, standing at a place. `axis` is where its own Y goes.
export function turned(profile,[x,y,z],n=12,axis='y'){
  const m=lathe(profile,n)
  return (axis==='x'?m.turned(2,-PI/2):axis==='z'?m.turned(0,PI/2):m).moved(x,y,z)
}
export const can=(at,r,h,n=12,axis='y')=>turned([[0,-h/2],[r,-h/2],[r,-h/2],[r,h/2],[r,h/2],[0,h/2]],at,n,axis)
export function torus([x,y,z],R,r,axis='z',n=14,m=6){
  const k=AXES.indexOf(axis),i=(k+1)%3,j=(k+2)%3,out=[0,0,0]
  out[k]=1
  const path=Array.from({length:n},(_,a)=>{
    const p=[x,y,z]
    p[i]+=R*cos(TAU*a/n);p[j]+=R*sin(TAU*a/n)
    return vertex(p,out)
  })
  return sweep(path,round(r,m),{closed:true})
}
export function disc([x,y,z],r,axis='z',n=14,side=1){
  const k=AXES.indexOf(axis),i=(k+1)%3,j=(k+2)%3,q=[0,0,0],m=new Mesh()
  q[k]=side
  const at=a=>{const p=[x,y,z];p[i]+=r*cos(a);p[j]+=r*sin(a);return vertex(p,q,p[i],p[j])}
  for(let a=0;a<n;a++)m.tri(vertex([x,y,z],q),at(TAU*a/n),at(TAU*(a+1)/n))
  return m
}

// A wall piece, built facing +Z, goes to a wall that faces `way`.
const ways={'+z':0,'+x':PI/2,'-z':PI,'-x':-PI/2}
export const onWall=(way,x,y,z)=>m=>(ways[way]?m.turned(1,ways[way]):m).moved(x,y,z)

// Railing along a line of points: posts and three wires.
export function railing(points,{high=1.05,step=1.5,fine=true,closed=false}={}){
  const m=new Mesh(),n=fine?5:3,list=closed?[...points,points[0]]:points,up=(p,h)=>[p[0],p[1]+h,p[2]]
  list.forEach((b,i)=>{
    if(!i)return
    const a=list[i-1],l=hypot(b[0]-a[0],b[1]-a[1],b[2]-a[2]),k=max(1,Math.round(l/step))
    for(const [h,r] of [[high,.024],[high*.67,.013],[high*.34,.013]])m.add(rod(up(a,h),up(b,h),fine?r:r*1.25,h===high&&fine?6:n))
    for(let j=i===1&&!closed?0:1;j<=k;j++){
      const p=a.map((x,q)=>x+(b[q]-x)*j/k)
      m.add(rod(p,up(p,high),.02,n))
      if(fine)m.add(cube(p[0],p[1]+.012,p[2],.09,.024,.09,'-y'))
    }
  })
  return m
}
// Two stiles and rungs from a to b, `across` is the direction of the rungs.
export function ladder(a,b,across,{wide=.42,step=.3,fine=true}={}){
  const m=new Mesh(),side=(p,s)=>p.map((x,k)=>x+across[k]*s*wide*.5),l=hypot(...a.map((x,k)=>b[k]-x)),n=floor(l/step)
  for(const s of [-1,1])m.add(rod(side(a,s),side(b,s),.022,fine?5:3))
  for(let i=1;i<n;i++){
    const p=a.map((x,k)=>x+(b[k]-x)*i/n)
    m.add(rod(side(p,-1),side(p,1),.013,fine?4:3))
  }
  return m
}
// Steep ship stairs with treads, stringers and hand rails.
export function stairs(a,b,across,{wide=.7,fine=true}={}){
  const m=new Mesh(),rise=b[1]-a[1],n=max(3,Math.round(rise/.24)),side=(p,s,h=0)=>p.map((x,k)=>x+across[k]*s*wide*.5+(k===1?h:0))
  const run=[b[0]-a[0],0,b[2]-a[2]],along=unit(...run)
  for(const s of [-1,1]){
    const web=new Mesh(),q=across.map(x=>x*s),foot=side(a,s),top=side(b,s)
    for(const way of [1,-1]){
      const normal=q.map(x=>x*way),at=(p,h)=>vertex([p[0],p[1]+h,p[2]],normal)
      web.quad(at(foot,-.02),at(top,-.02),at(top,.18),at(foot,.18))
    }
    m.add(web)
    for(const h of fine?[.95,.5]:[.95])m.add(rod(side(a,s,h),side(b,s,h),.02,fine?5:3))
    for(const t of fine?[0,.33,.66,1]:[0,1]){
      const p=a.map((x,k)=>x+(b[k]-x)*t)
      m.add(rod(side(p,s),side(p,s,.95),.02,fine?5:3))
    }
  }
  for(let i=1;i<n;i++){
    const p=a.map((x,k)=>x+(b[k]-x)*i/n)
    m.add(cube(p[0],p[1],p[2],abs(along[0])>.5?.22:wide,.03,abs(along[0])>.5?wide:.22))
  }
  return m
}
const corners=(w,h,r,n)=>{
  const four=[[-w/2,-h/2],[w/2,-h/2],[w/2,h/2],[-w/2,h/2]]
  return n?rounded(four,r,n):four
}
const ringOf=(w,h,r,n)=>corners(w,h,r,n).map(([x,y])=>vertex([x,y,0],[0,0,1]))
function plate(outline,z){
  const m=new Mesh(),at=([x,y])=>vertex([x,y,z],[0,0,1],x,y)
  for(let i=2;i<outline.length;i++)m.tri(at(outline[0]),at(outline[i-1]),at(outline[i]))
  return m
}
export const slab=(w,h,z,r=.05,n=2)=>plate(corners(w,h,r,n),z)
// A window in its frame, with a seal, a drip edge above and a stain-dark pane.
export function windowOf(w,h,{fine=true,frame=F.OWN,edge=.07,r=.1,visor=true}={}){
  const b=new Build(fine)
  if(!fine){
    b.add(F.WINDOW,slab(w,h,.012,r,0))
    b.add(frame,sweep(ringOf(w,h,r,0),strip(edge*1.4,.05),{closed:true}))
    return b
  }
  b.add(F.WINDOW,slab(w-.02,h-.02,.008,r,2))
  b.add(F.RUBBER,sweep(ringOf(w-edge*.9,h-edge*.9,r*.8,2),strip(.035,.014),{closed:true}))
  b.add(frame,sweep(ringOf(w,h,r,2),bar(edge,.048),{closed:true}))
  if(visor)b.add(frame,cube(0,h/2+.075,.06,w+.12,.018,.12,'-z'))
  return b
}
export function porthole(r,{fine=true,rim=F.OWN}={}){
  const b=new Build(fine),n=fine?12:7,circle=Array.from({length:n},(_,i)=>vertex([r*cos(TAU*i/n),r*sin(TAU*i/n),0],[0,0,1]))
  b.add(F.WINDOW,disc([0,0,.012],r,'z',n))
  b.add(rim,fine?torus([0,0,.012],r,r*.17,'z',n,4):sweep(circle,strip(r*.36,.03),{closed:true}))
  if(fine){
    b.add(F.BRASS,sweep(Array.from({length:n},(_,i)=>vertex([r*.86*cos(TAU*i/n),r*.86*sin(TAU*i/n),.012],[0,0,1])),strip(r*.12,.03),{closed:true}))
    for(let i=0;i<6;i++)b.add(F.STEEL,cube(cos(TAU*(i+.5)/6)*r*1.02,sin(TAU*(i+.5)/6)*r*1.02,.05,.03,.03,.03,'-z'))
    b.add(rim,sweep([[-r*1.15,r*.75],[-r*.7,r*1.22],[0,r*1.42],[r*.7,r*1.22],[r*1.15,r*.75]].map(([x,y])=>vertex([x,y,.05],unit(x*.3,1,0))),[[-.05,.01,0,1],[.05,.01,0,1]]))
  }
  return b
}
// A steel door with its coaming, six dogs, a wheel, hinges and a small light above.
export function door({w=.82,h=1.86,fine=true,color=F.OWN,wheel=true}={}){
  const b=new Build(fine)
  b.add(color,slab(w-.02,h-.02,.05,.14,fine?2:0))
  b.add(F.OWN,sweep(ringOf(w+.06,h+.06,.17,fine?2:0),fine?bar(.1,.075):strip(.1,.075),{closed:true}))
  if(!fine)return b.add(F.WINDOW,disc([0,h*.27,.06],.13,'z',6))
  b.add(F.RUBBER,sweep(ringOf(w-.02,h-.02,.14,2),strip(.04,.056),{closed:true}))
  b.add(F.WINDOW,disc([0,h*.27,.058],.12,'z',12)).add(F.STEEL,torus([0,h*.27,.056],.13,.022,'z',10,3))
  for(const y of [-.72,0,.72])for(const s of [-1,1]){
    const x=s*(w/2-.03)
    b.add(F.STEEL,rod([x,y*h/2,.05],[x,y*h/2,.12],.022,5,true),cube(x-s*.05,y*h/2+.03,.115,.17,.034,.02,'-z'))
  }
  if(wheel){
    b.add(F.STEEL,torus([0,-.02,.17],.17,.014,'z',12,3),rod([0,-.02,.05],[0,-.02,.18],.022,6,true))
    for(let i=0;i<3;i++)b.add(F.STEEL,rod([0,-.02,.17],[cos(TAU*i/3)*.17,sin(TAU*i/3)*.17-.02,.17],.011,4))
  }
  for(const y of [-.55,.55])b.add(F.DARK_STEEL,rod([-w/2-.05,y-.07,.08],[-w/2-.05,y+.07,.08],.022,5,true))
  b.add(F.OWN,cube(0,h/2+.13,.13,w+.3,.03,.26,'-z'))
  b.take(lampOf(),m=>m.moved(0,h/2+.3,0))
  b.add(F.YELLOW,cube(0,-h/2-.06,.05,w+.1,.05,.1,'-z'))
  return b
}
// A bulkhead lamp behind its cage.
export function lampOf(){
  const b=new Build(true)
  b.add(F.DARK_STEEL,cube(0,0,.025,.2,.13,.05,'-z')).add(F.LAMP,slab(.15,.085,.06,.03,2))
  for(const x of [-.05,0,.05])b.add(F.DARK_STEEL,cube(x,0,.068,.01,.11,.012,'-z'))
  return b
}
// Slats in a frame, for engine rooms and store rooms.
export function louvre(w,h,{fine=true,color=F.OWN,pitch=.11}={}){
  const b=new Build(fine),n=max(2,floor(h/(fine?pitch:pitch*2.4)))
  b.add(F.GAP,slab(w,h,.006,.02,1))
  b.add(color,sweep(ringOf(w+.04,h+.04,.03,fine?1:0),bar(.07,.07),{closed:true}))
  for(let i=0;i<n;i++){
    const y=-h/2+(i+.5)*h/n,m=new Mesh(),q=unit(0,.55,.83),at=(x,t)=>vertex([x,y+t*h/n*.45,.045-t*.035],q)
    b.add(color,(m.quad(at(-w/2,-1),at(w/2,-1),at(w/2,1),at(-w/2,1)),m))
  }
  return b
}
export function lifeRing(fine=true){
  const b=new Build(fine)
  b.add(F.ORANGE,torus([0,0,.07],.29,.075,'z',fine?14:8,fine?5:4))
  if(!fine)return b
  for(let i=0;i<4;i++){
    const a=TAU*(i+.5)/4,at=[cos(a)*.29,sin(a)*.29,.07]
    b.add(F.WHITE,rod([at[0]-sin(a)*.05,at[1]+cos(a)*.05,.07],[at[0]+sin(a)*.05,at[1]-cos(a)*.05,.07],.08,6))
  }
  b.add(F.ROPE,torus([0,0,.07],.385,.012,'z',12,3))
  b.add(F.STEEL,cube(0,.3,.02,.07,.2,.04,'-z'))
  return b
}

// --- letters ---------------------------------------------------------------
// Strokes on a grid four wide and six high.
const font={
  A:[[0,0,2,6,4,0],[.8,2,3.2,2]],B:[[0,0,0,6,3,6,3.8,5.2,3.8,3.9,3,3.2,0,3.2],[3,3.2,4,2.4,4,.9,3,0,0,0]],
  C:[[4,5,3,6,1,6,0,5,0,1,1,0,3,0,4,1]],D:[[0,0,0,6,2.8,6,4,4.8,4,1.2,2.8,0,0,0]],E:[[4,6,0,6,0,0,4,0],[0,3.1,3.2,3.1]],F:[[4,6,0,6,0,0],[0,3.1,3.2,3.1]],
  G:[[4,5,3,6,1,6,0,5,0,1,1,0,3,0,4,1,4,2.8,2.4,2.8]],H:[[0,0,0,6],[4,0,4,6],[0,3.1,4,3.1]],I:[[2,0,2,6]],K:[[0,0,0,6],[4,6,0,2.4],[1.4,3.6,4,0]],
  L:[[0,6,0,0,4,0]],M:[[0,0,0,6,2,2.4,4,6,4,0]],N:[[0,0,0,6,4,0,4,6]],O:[[1,0,0,1,0,5,1,6,3,6,4,5,4,1,3,0,1,0]],P:[[0,0,0,6,3,6,4,5.1,4,3.7,3,2.8,0,2.8]],
  R:[[0,0,0,6,3,6,4,5.1,4,3.9,3,3,0,3],[2,3,4,0]],S:[[4,5,3,6,1,6,0,5,0,4,1,3.2,3,2.8,4,2,4,1,3,0,1,0,0,1]],T:[[2,0,2,6],[0,6,4,6]],
  U:[[0,6,0,1,1,0,3,0,4,1,4,6]],V:[[0,6,2,0,4,6]],W:[[0,6,1,0,2,4,3,0,4,6]],Y:[[0,6,2,3,4,6],[2,3,2,0]],
  0:[[1,0,0,1,0,5,1,6,3,6,4,5,4,1,3,0,1,0]],1:[[1,4.8,2.2,6,2.2,0]],2:[[0,5,1,6,3,6,4,5,4,4,0,0,4,0]],3:[[0,6,4,6,2,3.6,4,2.4,4,1,3,0,1,0,0,1]],
  4:[[3,0,3,6,0,2,4,2]],5:[[4,6,0,6,0,3.4,3,3.4,4,2.6,4,1,3,0,0,0]],6:[[4,6,1,4.6,0,2.6,0,1,1,0,3,0,4,1,4,2.4,3,3.3,.3,3.3]],
  7:[[0,6,4,6,1.4,0]],8:[[1,3.2,0,4.2,0,5,1,6,3,6,4,5,4,4.2,3,3.2,1,3.2,0,2.2,0,1,1,0,3,0,4,1,4,2.2,3,3.2]],9:[[0,0,3,1.4,4,3.4,4,5,3,6,1,6,0,5,0,3.7,1,2.8,3.7,2.8]]
}
// Text in relief around the origin, facing +Z, `high` metres tall.
export function letters(text,high,{weight=.17,lift=.02,wide=.62,fine=true}={}){
  const m=new Mesh(),k=high/6,kx=high*wide/4,step=high*(wide+.24),start=-step*(text.length-1)*.5-kx*2
  const section=fine?bar(high*weight,lift):[[-high*weight*.5,lift,0,1],[high*weight*.5,lift,0,1]]
  ;[...text].forEach((c,i)=>{
    for(const line of font[c]??[]){
      const path=[]
      for(let j=0;j<line.length;j+=2)path.push(vertex([start+i*step+line[j]*kx,(line[j+1]-3)*k,0],[0,0,1]))
      // Every stroke on its own, a little longer than the way, closes the corners.
      for(let j=1;j<path.length;j++){
        const a=path[j-1],b=path[j],l=hypot(b[0]-a[0],b[1]-a[1])||1,e=high*weight*.32/l
        const long=(p,q)=>vertex([p[0]+(p[0]-q[0])*e,p[1]+(p[1]-q[1])*e,0],[0,0,1])
        m.add(sweep([long(a,b),long(b,a)],section))
      }
    }
  })
  return m
}

// A chain from a to b: links lie flat and stand on edge in turn.
export function chain(a,b,{link=.34,r=.028,n=8}={}){
  const m=new Mesh(),d=a.map((x,k)=>b[k]-x),l=hypot(...d),t=d.map(x=>x/l),count=max(1,ceil(l/(link*.72)))
  const u=unit(...cross(abs(t[1])<.9?[0,1,0]:[1,0,0],t)),v=cross(t,u)
  for(let i=0;i<count;i++){
    const c=a.map((x,k)=>x+d[k]*(i+.5)/count),side=i%2?u:v,flat=i%2?v:u
    const path=Array.from({length:n},(_,j)=>{
      const g=TAU*j/n,x=cos(g)*link*.5,y=sin(g)*link*.31
      return vertex(c.map((p,k)=>p+t[k]*x+side[k]*y),flat)
    })
    m.add(sweep(path,round(r,4),{closed:true}))
  }
  return m
}
// A pair of mooring bitts on a base plate.
export function bitts([x,y,z],{fine=true,along='x',size=1}={}){
  const b=new Build(fine),n=fine?14:6,o=along==='x'?[.42*size,0]:[0,.42*size]
  const post=fine?[[.17,0],[.15,.05],[.15,.5],[.15,.5],[.2,.53],[.2,.58],[.2,.58],[.12,.62],[0,.62]]:[[.17,0],[.18,.6],[.18,.6],[0,.6]]
  for(const s of [-1,1])b.add(F.BLACK,turned(post.map(([r,h])=>[r*size,h*size]),[x+s*o[0],y,z+s*o[1]],n))
  b.add(F.BLACK,cube(x,y+.03,z,along==='x'?1.35*size:.5*size,.06,along==='x'?.5*size:1.35*size,'-y'))
  if(fine)for(const s of [-1,1])for(let i=0;i<3;i++)b.add(F.ROPE,torus([x+s*o[0],y+.14+i*.062,z+s*o[1]],.18*size,.03,'y',10,3))
  return b
}
// A mushroom ventilator.
export function vent([x,y,z],{fine=true,r=.24,h=.9,color=F.WHITE}={}){
  const n=fine?14:6
  if(!fine)return new Build(fine).add(color,turned([[r*.62,0],[r*.62,h*.7],[r,h*.7],[r*.8,h*.93],[0,h]],[x,y,z],n))
  return new Build(fine).add(color,turned([[r*.62,0],[r*.62,h*.72],[r*.62,h*.72],[r,h*.66],[r*1.04,h*.76],[r*.8,h*.93],[r*.3,h],[0,h]],[x,y,z],n))
    .add(F.GAP,turned([[r*.6,h*.7],[r*.95,h*.68]],[x,y,z],n))
}
