import {Euler,Matrix4,Quaternion,Vector3} from 'three'
import {FINISH as F} from '../../src/game/finishes.js'
import {BIT} from '../../src/game/room-kinds.js'
import {Mesh,vertex,sheet,lathe,pod,steps,unit,cross} from '../../src/game/automotive-mesh.js'

// The tools that everything inside buildings is modelled with. Metres, the
// floor is y=0, the front looks toward +z. What stands against a wall has the
// wall at z=0.
const TAU=Math.PI*2
// Finishes that the material of rooms paints itself, by the BIT in room-kinds.js:
// cloth in the colour of the part, screens, shades that shine.
const own=bit=>100+bit
export const CLOTH=own(BIT.CLOTH),DARK=own(BIT.DARK),HARD=own(BIT.HARD),WHITE=own(BIT.WHITE),SHADE=own(BIT.SHADE),SCREEN=own(BIT.SCREEN),
  KEYS=own(BIT.KEYS),SECOND=own(BIT.SECOND),WOOD=own(BIT.WOOD),GARMENT=own(BIT.GARMENT),COLOUR=own(BIT.COLOUR),PAPER=own(BIT.PAPER),
  METAL=F.CHROME
export {F,TAU,steps}
const at=new Vector3(),slope=new Vector3(),turn=new Quaternion(),one=new Vector3(1,1,1)
const quaternion=q=>typeof q==='number'?turn.setFromEuler(new Euler(0,q,0)):turn.setFromEuler(new Euler(q[0]??0,q[1]??0,q[2]??0,'YXZ'))

export class Model{
  // `fine` is the close-up. Without it the same model is drawn with less.
  constructor(fine=true){
    this.fine=fine
    this.sets=new Map()
    this.frame=null
    this.tone=null
  }
  // How many sides, rows or pieces, close by and from further away.
  n(close,far=Math.ceil(close/2)){return this.fine?close:far}
  add(finish,mesh){
    const bit=finish-100,{frame,tone}=this,id=bit>=0?F.OWN:finish
    const made=mesh.map(v=>{
      if(frame){
        at.set(v[0],v[1],v[2]).applyMatrix4(frame)
        slope.set(v[3],v[4],v[5]).transformDirection(frame)
        v[0]=at.x;v[1]=at.y;v[2]=at.z;v[3]=slope.x;v[4]=slope.y;v[5]=slope.z
      }
      if(bit>=0)v[6]=bit+.02+.96*Math.min(1,Math.max(0,v[6]))
      // Some of these take a number from v: the colour of a book, of a shirt.
      if(bit>=0&&tone!==null)v[7]=tone
    })
    let set=this.sets.get(id)
    if(!set)this.sets.set(id,set=new Mesh())
    for(const v of made.v)set.v.push(v)
    return this
  }
  // Everything that `draw` adds is moved and turned: a number turns around y.
  put(x,y,z,q,draw,size=1){
    const before=this.frame,move=new Matrix4().compose(new Vector3(x,y,z),quaternion(q).clone(),one.clone().multiplyScalar(size))
    this.frame=before?before.clone().multiply(move):move
    draw(this)
    this.frame=before
    return this
  }
  // The same in one of 32 colours, see COLOUR in room-things.js.
  dye(number,draw){
    const before=this.tone
    this.tone=(number+.5)/32
    draw(this)
    this.tone=before
    return this
  }
  get parts(){return [...this.sets]}
  get triangles(){return this.parts.reduce((n,[,m])=>n+m.v.length/3,0)}
  bounds(){
    const all=new Mesh()
    for(const [,m] of this.parts)for(const v of m.v)all.v.push(v)
    return all.bounds()
  }

  // A plain box. `sides` leaves out faces nobody sees: a string of x X y Y z Z,
  // where the capital is the positive side.
  box(f,x,y,z,w,h,d,without=''){
    const c=[x,y,z],half=[w/2,h/2,d/2],mesh=new Mesh()
    for(let k=0;k<3;k++)for(const s of [-1,1]){
      if(without.includes(s>0?'XYZ'[k]:'xyz'[k]))continue
      const i=(k+1)%3,j=(k+2)%3,n=[0,0,0]
      n[k]=s
      const p=(a,b)=>{const q=[0,0,0];q[k]=c[k]+s*half[k];q[i]=c[i]+a*half[i];q[j]=c[j]+b*half[j];return vertex(q,n,(a+1)/2,(b+1)/2)}
      mesh.quad(p(-1,-1),p(1,-1),p(1,1),p(-1,1))
    }
    return this.add(f,mesh)
  }
  // A board or casting whose edges catch the light. From afar a plain box.
  board(f,x,y,z,w,h,d,r=.004){
    if(!this.fine)return this.box(f,x,y,z,w,h,d)
    return this.add(f,soft([x,y,z],[w,h,d],Math.min(r,w*.49,h*.49,d*.49),1))
  }
  // Rounded all over: cushions, handles, moulded plastic.
  pad(f,x,y,z,w,h,d,r=.03,k=2){return this.add(f,soft([x,y,z],[w,h,d],Math.min(r,w*.49,h*.49,d*.49),this.n(k,1)))}
  // Between a ball (e=1) and a brick (e near 0): pillows.
  pillow(f,x,y,z,w,h,d,e=.5,nu=20,nv=10){return this.add(f,pod([x,y,z],[w,h,d],e,this.n(nu,10),this.n(nv,5)))}
  ball(f,x,y,z,r,n=12){return this.add(f,pod([x,y,z],[r*2,r*2,r*2],1,this.n(n,6),this.n(Math.ceil(n*.6),4)))}
  // Turned around an upright axis through x, z. [radius, height] pairs.
  lathe(f,x,y,z,profile,n=20,q=0){
    const made=lathe(profile,this.n(n,Math.max(6,n>>1)))
    return this.put(x,y,z,q,()=>this.add(f,made))
  }
  // A cylinder that stands on y. `top` is its upper radius.
  drum(f,x,y,z,r,h,n=16,top=r,q=0){
    const e=this.fine&&r>.012?Math.min(.003,r*.2,h*.2):0
    return this.lathe(f,x,y,z,e?[[0,0],[r-e,0],[r-e,0],[r,e],[r,e],[top,h-e],[top,h-e],[top-e,h],[top-e,h],[0,h]]:[[0,0],[r,0],[r,0],[top,h],[top,h],[0,h]],n,q)
  }
  // A round bar through points. `r` may be a list, one radius a point.
  bar(f,r,points,n=8,{ends=true,flat=1}={}){return this.add(f,tube(points,Array.isArray(r)?r:points.map(()=>r),this.n(n,Math.max(3,Math.ceil(n*.6))),ends,flat))}
  // A wire, cord or hose that bends smoothly through its points.
  cord(f,r,points,n=5,every=6){return this.bar(f,r,curve(points,this.n(every,2)),n)}
  // The outline [x,y] of a flat convex thing, from z0 to z1.
  plate(f,outline,z0,z1){
    const mesh=new Mesh(),n=outline.length,mid=outline.reduce((s,p)=>[s[0]+p[0]/n,s[1]+p[1]/n],[0,0])
    for(const [z,s] of [[z0,-1],[z1,1]])for(let i=1;i<n-1;i++)
      mesh.tri(...[outline[0],outline[i],outline[i+1]].map(p=>vertex([p[0],p[1],z],[0,0,s],p[0],p[1])))
    for(let i=0;i<n;i++){
      const a=outline[i],b=outline[(i+1)%n]
      let normal=unit(b[1]-a[1],a[0]-b[0],0)
      if(normal[0]*(a[0]-mid[0])+normal[1]*(a[1]-mid[1])<0)normal=normal.map(v=>-v)
      mesh.quad(...[[a,z0],[b,z0],[b,z1],[a,z1]].map(([p,z],k)=>vertex([p[0],p[1],z],normal,k%3?1:0,k>1?1:0)))
    }
    return this.add(f,mesh)
  }
  // A profile [z,y] drawn along x from x0 to x1: skirting, rails, trim.
  profile(f,points,x0,x1,{closed=false,ends=true,smooth=false}={}){
    const mesh=new Mesh(),list=closed?[...points,points[0]]:points
    const slopes=list.slice(1).map((b,i)=>unit(0,-(b[0]-list[i][0]),b[1]-list[i][1]))
    for(let i=0;i<slopes.length;i++){
      const a=list[i],b=list[i+1],n=slopes[i],mixed=o=>smooth&&slopes[o]?unit(0,n[1]+slopes[o][1],n[2]+slopes[o][2]):n
      const na=mixed(i-1),nb=mixed(i+1)
      mesh.quad(vertex([x0,a[1],a[0]],na,0,0),vertex([x1,a[1],a[0]],na,1,0),vertex([x1,b[1],b[0]],nb,1,1),vertex([x0,b[1],b[0]],nb,0,1))
    }
    if(ends&&closed)for(const [x,s] of [[x0,-1],[x1,1]])for(let i=1;i<points.length-1;i++)
      mesh.tri(...[points[0],points[i],points[i+1]].map(p=>vertex([x,p[1],p[0]],[s,0,0],p[0],p[1])))
    return this.add(f,mesh)
  }
  // One flat face with its corners in order, seen from the side where they run
  // against the clock. Texture runs from 0 to 1 over it.
  card(f,a,b,c,d,both=false){
    const u=b.map((v,k)=>v-a[k]),w=d.map((v,k)=>v-a[k]),n=unit(...cross(u,w)),mesh=new Mesh()
    const uv=[[0,0],[1,0],[1,1],[0,1]]
    for(const s of both?[1,-1]:[1])mesh.quad(...[a,b,c,d].map((p,k)=>vertex(p,n.map(v=>v*s),...uv[k])))
    return this.add(f,mesh)
  }
  // A free surface at(u,v), u and v from 0 to 1. Its outside looks away from its
  // middle, or up or forward when `way` says so. `both` shows the back too.
  skin(f,nu,nv,point,{way=null,both=false,flip=false}={}){
    let mesh=sheet(steps(0,1,nu),steps(0,1,nv),point,{h:.002,k:.002})
    const {p}=mesh.bounds()
    let sum=0
    for(const v of mesh.v)sum+=way?v[3]*way[0]+v[4]*way[1]+v[5]*way[2]:v[3]*(v[0]-p[0])+v[4]*(v[1]-p[1])+v[5]*(v[2]-p[2])
    if(sum<0!==flip)mesh=mesh.reversed()
    this.add(f,mesh)
    if(both)this.add(f,mesh.reversed())
    return this
  }
}

// A box with round edges and corners, k segments a quarter.
function soft([x,y,z],[w,h,d],r,k){
  const mesh=new Mesh(),hx=w/2-r,hy=h/2-r,hz=d/2-r,quarter=TAU/4,around=[],rows=[]
  for(let q=0;q<4;q++)for(let i=0;i<=k;i++){
    const a=(q+i/k)*quarter,m=(q+.5)*quarter
    around.push([Math.sin(a),Math.cos(a),Math.sign(Math.sin(m)),Math.sign(Math.cos(m))])
  }
  for(const s of [-1,1])for(let i=0;i<=k;i++){
    const a=s<0?-quarter+i/k*quarter:i/k*quarter
    rows.push([Math.sin(a),Math.cos(a),s])
  }
  const grid=rows.map(([sy,c,s],j)=>around.map(([sx,cz,mx,mz],i)=>vertex(
    [x+mx*hx+sx*c*r,y+s*hy+sy*r,z+mz*hz+cz*c*r],[sx*c,sy,cz*c],i/(around.length-1),j/(rows.length-1))))
  const n=around.length
  for(let j=0;j<rows.length-1;j++)for(let i=0;i<n;i++)mesh.quad(grid[j][i],grid[j][(i+1)%n],grid[j+1][(i+1)%n],grid[j+1][i])
  // The flat faces at the bottom and at the top.
  for(const j of [0,rows.length-1])mesh.quad(...[0,1,2,3].map(q=>grid[j][q*(k+1)]))
  return mesh
}
// Points on a smooth curve through the given ones.
export function curve(points,every=6){
  const out=[],P=i=>points[Math.min(points.length-1,Math.max(0,i))]
  for(let i=0;i<points.length-1;i++)for(let k=0;k<every;k++){
    const t=k/every,a=P(i-1),b=P(i),c=P(i+1),d=P(i+2)
    out.push([0,1,2].map(j=>.5*(2*b[j]+(c[j]-a[j])*t+(2*a[j]-5*b[j]+4*c[j]-d[j])*t*t+(3*b[j]-a[j]-3*c[j]+d[j])*t*t*t)))
  }
  out.push(points.at(-1))
  return out
}
// The frame is carried along the bar, so it never twists.
function tube(points,radii,n,ends,flat){
  const mesh=new Mesh(),count=points.length,way=i=>{
    const a=points[Math.max(0,i-1)],b=points[Math.min(count-1,i+1)]
    return unit(b[0]-a[0],b[1]-a[1],b[2]-a[2])
  }
  let side=null
  const rings=points.map((p,i)=>{
    const along=way(i)
    if(!side)side=unit(...cross(along,Math.abs(along[1])>.9?[1,0,0]:[0,1,0]))
    else{
      const d=side[0]*along[0]+side[1]*along[1]+side[2]*along[2]
      side=unit(side[0]-along[0]*d,side[1]-along[1]*d,side[2]-along[2]*d)
    }
    const over=cross(side,along)
    return Array.from({length:n+1},(_,k)=>{
      const a=k/n*TAU,c=Math.cos(a),s=Math.sin(a)*flat,r=radii[i]
      return vertex([0,1,2].map(j=>p[j]+r*(side[j]*c+over[j]*s)),unit(...[0,1,2].map(j=>side[j]*c*flat+over[j]*Math.sin(a))),k/n,i/(count-1))
    })
  })
  for(let i=0;i<count-1;i++)for(let k=0;k<n;k++)mesh.quad(rings[i][k],rings[i][k+1],rings[i+1][k+1],rings[i+1][k])
  if(ends)for(const i of [0,count-1]){
    const along=way(i).map(v=>i?v:-v),ring=rings[i].map(v=>vertex(v,along,0,0))
    for(let k=1;k<n-1;k++)mesh.tri(ring[0],ring[k],ring[k+1])
  }
  return mesh
}
// The same sequence of numbers for every bake.
export function numbers(seed){
  let s=seed>>>0||1
  return ()=>{
    s=Math.imul(s^s>>>15,2246822519)+0x9e3779b9>>>0
    return (Math.imul(s^s>>>13,3266489917)>>>0)/4294967296
  }
}
