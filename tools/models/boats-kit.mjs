import {Mesh,block,cross,lathe,merge,unit} from '../../src/game/automotive-mesh.js'
import {TAU} from '../../src/game/common.js'

// Small pieces that every boat is made of: tubes, frames, railings, tyres,
// cleats, and stencilled letters. Everything is in metres, bow along +X.

export {Mesh,block,lathe,merge}
const add=(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]]
const minus=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]]
const times=(a,k)=>[a[0]*k,a[1]*k,a[2]*k]
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2]
export const lerp=(a,b,t)=>a.map((x,k)=>x+(b[k]-x)*t)
export const corner=(p,n,u=0,v=0)=>[p[0],p[1],p[2],n[0],n[1],n[2],u,v,u,v]

// Meshes sorted by finish. `fine` says whether the close-up is being built: the
// same code makes both versions and leaves out what nobody sees from afar.
export class Model{
  constructor(fine=true){this.fine=fine;this.by=new Map();this.painted=new Map()}
  put(finish,...meshes){
    let mesh=this.by.get(finish)
    if(!mesh)this.by.set(finish,mesh=new Mesh())
    mesh.add(...meshes)
    return this
  }
  // Letters, stripes and stains: they lie on something and throw no shade on it.
  paint(finish,...meshes){
    this.painted.set(finish,merge(this.painted.get(finish)??new Mesh(),...meshes))
    return this
  }
  // Only in the close-up.
  trim(finish,...meshes){return this.fine?this.put(finish,...meshes):this}
  join(other,change=m=>m){
    for(const [finish,mesh] of other.by)this.put(finish,change(mesh))
    return this
  }
  changed(change){return new Model(this.fine).join(this,change)}
  moved(x,y,z){return this.changed(m=>m.moved(x,y,z))}
  get parts(){return [...this.by,...[...this.painted].map(([finish,mesh])=>[finish,mesh,true])]}
  get triangles(){return this.parts.reduce((n,[,mesh])=>n+mesh.triangles,0)}
}

// Put a mesh into another frame. `X`, `Y`, `Z` are where its axes go.
export function framed(mesh,o,X,Y,Z=cross(X,Y)){
  const out=mesh.map(v=>{
    const [x,y,z,a,b,c]=v
    for(let k=0;k<3;k++){
      v[k]=o[k]+X[k]*x+Y[k]*y+Z[k]*z
      v[3+k]=X[k]*a+Y[k]*b+Z[k]*c
    }
  })
  if(dot(cross(X,Y),Z)<0)for(let i=0;i<out.v.length;i+=3)[out.v[i+1],out.v[i+2]]=[out.v[i+2],out.v[i+1]]
  return out
}
// The same on the other side of the boat.
export const mirrorZ=mesh=>framed(mesh,[0,0,0],[1,0,0],[0,1,0],[0,0,-1])
export const both=mesh=>merge(mesh,mirrorZ(mesh))
// A wall that faces starboard (+1) or port (-1): x runs along the boat on both.
export const wall=(s,z)=>mesh=>framed(mesh,[0,0,s*z],[1,0,0],[0,1,0],[0,0,s])
// Walls that face the bow and the stern: x of the piece runs across the boat.
export const bowWall=x=>mesh=>framed(mesh,[x,0,0],[0,0,-1],[0,1,0],[1,0,0])
export const sternWall=x=>mesh=>framed(mesh,[x,0,0],[0,0,1],[0,1,0],[-1,0,0])

export function brick([x,y,z],[w,h,d]){
  const mesh=new Mesh(),c=[x,y,z],half=[w/2,h/2,d/2]
  for(let k=0;k<3;k++)for(const s of [-1,1]){
    const i=(k+1)%3,j=(k+2)%3,n=[0,0,0]
    n[k]=s
    const at=(a,b)=>{const p=c.slice();p[k]+=s*half[k];p[i]+=a*half[i];p[j]+=b*half[j];return corner(p,n,(a+1)/2,(b+1)/2)}
    mesh.quad(at(-1,-1),at(1,-1),at(1,1),at(-1,1))
  }
  return mesh
}
export function tube(points,r,sides=6,{closed=false,caps=true}={}){
  const mesh=new Mesh(),n=points.length,rings=[]
  let side=null
  for(let i=0;i<n;i++){
    const a=points[closed?(i+n-1)%n:Math.max(0,i-1)],b=points[closed?(i+1)%n:Math.min(n-1,i+1)],t=unit(...minus(b,a))
    side??=cross(Math.abs(t[1])>.9?[1,0,0]:[0,1,0],t)
    side=unit(...minus(side,times(t,dot(side,t))))
    const up=cross(t,side),radius=typeof r==='function'?r(i/(n-1||1)):r
    rings.push({t,ring:Array.from({length:sides+1},(_,k)=>{
      const angle=k*TAU/sides,m=add(times(side,Math.cos(angle)),times(up,Math.sin(angle)))
      return corner(add(points[i],times(m,radius)),m,i,k/sides)
    })})
  }
  for(let i=0;i<(closed?n:n-1);i++){
    const a=rings[i].ring,b=rings[(i+1)%n].ring
    for(let k=0;k<sides;k++)mesh.quad(a[k],b[k],b[k+1],a[k+1])
  }
  if(caps&&!closed)for(const [end,s] of [[0,-1],[n-1,1]]){
    const {ring,t}=rings[end],flat=ring.map(v=>corner(v,times(t,s)))
    for(let k=2;k<sides;k++)mesh.tri(flat[0],flat[k-1],flat[k])
  }
  return mesh
}
export const rod=(a,b,r,sides=6,caps=true)=>tube([a,b],r,sides,{caps})
// A bent pipe: the corners of `points` are rounded.
export function bent(points,r,sides=6,reach=.08,cuts=3){
  const out=[points[0]]
  for(let i=1;i<points.length-1;i++){
    const p=points[i],a=points[i-1],b=points[i+1]
    const la=Math.hypot(...minus(a,p)),lb=Math.hypot(...minus(b,p)),d=Math.min(reach,la*.45,lb*.45)
    const from=add(p,times(minus(a,p),d/la)),to=add(p,times(minus(b,p),d/lb))
    for(let k=0;k<=cuts;k++){const t=k/cuts;out.push(lerp(lerp(from,p,t),lerp(p,to,t),t))}
  }
  out.push(points.at(-1))
  return tube(out,r,sides)
}
export const ringAt=(center,radius,r,axis='y',n=20,sides=6)=>tube(Array.from({length:n},(_,i)=>{
  const c=Math.cos(i*TAU/n)*radius,s=Math.sin(i*TAU/n)*radius
  return add(center,axis==='y'?[c,0,s]:axis==='x'?[0,c,s]:[c,s,0])
}),r,sides,{closed:true})
// A lathe whose axis is x or z instead of y.
export const lying=(profile,n=16,axis='x')=>axis==='x'?framed(lathe(profile,n),[0,0,0],[0,1,0],[1,0,0],[0,0,1])
  :framed(lathe(profile,n),[0,0,0],[1,0,0],[0,0,1],[0,1,0])
export const drum=(r,h,n=16,bevel=.01)=>lathe([[0,-h/2],[r-bevel,-h/2],[r-bevel,-h/2],[r,-h/2+bevel],[r,h/2-bevel],[r-bevel,h/2],[r-bevel,h/2],[0,h/2]],n)

// --- flat pieces, drawn on a wall: x to the right, y up, z out of the wall ----

export function outline(w,h,r=.04,cuts=3){
  const out=[]
  for(const [sx,sy,from] of [[1,-1,-.25],[1,1,0],[-1,1,.25],[-1,-1,.5]])for(let k=0;k<=cuts;k++){
    const a=(from+.25*k/cuts)*TAU
    out.push([sx*(w/2-r)+Math.cos(a)*r,sy*(h/2-r)+Math.sin(a)*r])
  }
  return out
}
const at2=(x,y)=>([a,b])=>[a+x,b+y]
// A sheet of any convex outline between two depths, closed at the front.
export function slab(shape,from,to){
  const mesh=new Mesh(),n=shape.length,front=shape.map(([x,y])=>corner([x,y,to],[0,0,1],x,y))
  for(let k=2;k<n;k++)mesh.tri(front[0],front[k-1],front[k])
  if(from===to)return mesh
  shape.forEach(([x,y],i)=>{
    const [u,v]=shape[(i+1)%n],m=[...unit(v-y,x-u,0)]
    mesh.quad(corner([x,y,from],m),corner([u,v,from],m,1),corner([u,v,to],m,1,1),corner([x,y,to],m,0,1))
  })
  return mesh
}
// The rim between two outlines with as many corners: a window frame, a seal.
export function rim(outer,inner,from,to,deep=from){
  const mesh=new Mesh(),n=outer.length
  for(let i=0;i<n;i++){
    const j=(i+1)%n,[a,b]=[outer[i],outer[j]],[c,d]=[inner[i],inner[j]],f=[0,0,1]
    mesh.quad(corner([...a,to],f),corner([...b,to],f),corner([...d,to],f),corner([...c,to],f))
    const m=unit(b[1]-a[1],a[0]-b[0],0),k=unit(c[1]-d[1],d[0]-c[0],0)
    if(from!==to)mesh.quad(corner([...a,from],m),corner([...b,from],m),corner([...b,to],m),corner([...a,to],m))
    if(deep!==to)mesh.quad(corner([...c,deep],k),corner([...d,deep],k),corner([...d,to],k),corner([...c,to],k))
  }
  return mesh
}
export const shifted=(shape,x,y)=>shape.map(at2(x,y))
// Long strokes in pieces, so that they can bend around a hull.
const divided=(lines,most)=>lines.map(line=>line.flatMap((p,i)=>{
  const q=line[i+1]
  if(!q)return [p]
  const n=Math.max(1,Math.ceil(Math.hypot(q[0]-p[0],q[1]-p[1])/most))
  return Array.from({length:n},(_,k)=>[p[0]+(q[0]-p[0])*k/n,p[1]+(q[1]-p[1])*k/n])
}))
export const strokes=(lines,width,z=0,bend=3)=>{
  const mesh=new Mesh(),n=[0,0,1]
  for(const line of divided(lines,width*bend))for(let i=1;i<line.length;i++){
    const [a,b]=[line[i-1],line[i]],l=Math.hypot(b[0]-a[0],b[1]-a[1])||1,x=(b[0]-a[0])/l*width/2,y=(b[1]-a[1])/l*width/2
    mesh.quad(corner([a[0]-x-y,a[1]-y+x,z],n),corner([b[0]+x-y,b[1]+y+x,z],n),corner([b[0]+x+y,b[1]+y-x,z],n),corner([a[0]-x+y,a[1]-y-x,z],n))
  }
  return mesh
}
const GLYPHS={
  A:'0,0 0,4.6 1.2,6 2.8,6 4,4.6 4,0|0,2.5 4,2.5',B:'0,0 0,6 3,6 4,5 4,4 3,3.1 0,3.1|3,3.1 4,2.2 4,1 3,0 0,0',
  C:'4,4.8 3,6 1,6 0,5 0,1 1,0 3,0 4,1.2',D:'0,0 0,6 2.6,6 4,4.6 4,1.4 2.6,0 0,0',E:'4,6 0,6 0,0 4,0|0,3.1 3.2,3.1',
  F:'4,6 0,6 0,0|0,3.1 3.2,3.1',G:'4,4.8 3,6 1,6 0,5 0,1 1,0 3,0 4,1 4,2.8 2.2,2.8',H:'0,0 0,6|4,0 4,6|0,3.1 4,3.1',I:'2,0 2,6',
  J:'4,6 4,1 3,0 1,0 0,1',K:'0,0 0,6|4,6 0,2.6|1.3,3.7 4,0',L:'0,6 0,0 4,0',M:'0,0 0,6 2,3 4,6 4,0',N:'0,0 0,6 4,0 4,6',
  O:'1,0 0,1 0,5 1,6 3,6 4,5 4,1 3,0 1,0',P:'0,0 0,6 3,6 4,5 4,3.9 3,2.9 0,2.9',R:'0,0 0,6 3,6 4,5 4,4 3,3.1 0,3.1|2,3.1 4,0',
  S:'4,5 3,6 1,6 0,5 0,4 1,3.1 3,3.1 4,2.2 4,1 3,0 1,0 0,1',T:'0,6 4,6|2,6 2,0',U:'0,6 0,1 1,0 3,0 4,1 4,6',V:'0,6 2,0 4,6',
  W:'0,6 1,0 2,3.4 3,0 4,6',X:'0,0 4,6|0,6 4,0',Y:'0,6 2,3 4,6|2,3 2,0',Z:'0,6 4,6 0,0 4,0',
  0:'1,0 0,1 0,5 1,6 3,6 4,5 4,1 3,0 1,0',1:'.8,4.8 2.2,6 2.2,0',2:'0,5 1,6 3,6 4,5 4,3.8 0,0 4,0',3:'0,5 1,6 3,6 4,5 4,4 3,3.1 1.6,3.1|3,3.1 4,2.2 4,1 3,0 1,0 0,1',
  4:'3,0 3,6 0,2 4,2',5:'4,6 0,6 0,3.5 3,3.5 4,2.6 4,1 3,0 0,0',6:'4,5 3,6 1,6 0,5 0,1 1,0 3,0 4,1 4,2.4 3,3.3 0,3.3',7:'0,6 4,6 1.4,0',
  8:'1,3.1 0,4 0,5 1,6 3,6 4,5 4,4 3,3.1 1,3.1 0,2.2 0,1 1,0 3,0 4,1 4,2.2 3,3.1',9:'0,1 1,0 3,0 4,1 4,5 3,6 1,6 0,5 0,3.6 1,2.7 4,2.7','-':'.8,3 3.2,3'
}
// Block capitals as they are painted on ships, centred on x 0, feet on y 0.
export function lettering(text,height,{bold=.17,z=0,wide=1,bend=3}={}){
  const k=height/6,step=5.6*k*wide,mesh=new Mesh(),from=-((text.length-1)*step+4*k*wide)/2
  ;[...text].forEach((letter,i)=>{
    const lines=GLYPHS[letter]?.split('|').map(l=>l.split(' ').map(p=>p.split(',').map(Number)))
    if(lines)mesh.add(strokes(lines.map(l=>l.map(([x,y])=>[from+i*step+x*k*wide,y*k])),height*bold,z,bend))
  })
  return mesh
}

// --- fittings ------------------------------------------------------------------

// Bolt heads: six sides and a flat top, along `axis` out of the surface.
export function bolt(p,r=.012,h=.008,axis=[0,1,0]){
  return rod(p,add(p,times(axis,h)),r,6)
}
// A cleat with two horns, along x on a deck at y 0.
export const cleat=(l=.3)=>merge(
  tube([[-l/2,l*.27,0],[-l*.3,l*.25,0],[0,l*.24,0],[l*.3,l*.25,0],[l/2,l*.27,0]],t=>l*(.035+.045*Math.sin(Math.PI*t)),5),
  rod([-l*.13,0,0],[-l*.13,l*.25,0],l*.055,5),rod([l*.13,0,0],[l*.13,l*.25,0],l*.055,5),block([0,l*.02,0],[l*.55,l*.04,l*.22],l*.015))
// Twin posts on a foot, across x.
export function bollard(r=.11,h=.42,gap=.42){
  const post=lathe([[r,0],[r,h*.78],[r*1.28,h*.84],[r*1.28,h*.94],[r*.9,h],[0,h]],9)
  return merge(block([0,.015,0],[gap+r*3.4,.03,r*3.6],.008),post.moved(-gap/2,0,0),post.moved(gap/2,0,0),
    rod([-gap/2-r*2,h*.5,0],[-gap/2,h*.5,0],r*.24,6),rod([gap/2,h*.5,0],[gap/2+r*2,h*.5,0],r*.24,8))
}
// A lorry tyre that hangs on the side of a hull: its axle is z.
export function tyre(r=.42,w=.2,n=16){
  if(n<12)return framed(lathe([[r*.6,-w*.5],[r,-w*.35],[r,w*.35],[r*.6,w*.5],[r*.6,-w*.5]],n),[0,0,0],[1,0,0],[0,0,1],[0,1,0])
  const tread=framed(lathe([[r*.6,-w*.42],[r*.76,-w*.5],[r*.98,-w*.36],[r*.98,w*.36],[r*.76,w*.5],[r*.6,w*.42],[r*.6,-w*.42]],n),[0,0,0],[1,0,0],[0,0,1],[0,1,0])
  const lugs=new Mesh()
  for(let i=0;i<n;i++){
    const a=(i+.5)*TAU/n,c=Math.cos(a),s=Math.sin(a)
    // An open lug: its top and two flanks, the rest lies on the tread.
    const off=(i%2?1:-1)*w*.13,l=r*.085,d=w*.17,top=.01,low=-r*.03,lug=new Mesh()
    const at=(x,y,z,m)=>corner([x,y,z+off],m),up=[0,1,0],fore=[1,0,0],back=[-1,0,0]
    lug.quad(at(-l,top,-d,up),at(-l,top,d,up),at(l,top,d,up),at(l,top,-d,up))
    lug.quad(at(l,low,-d,fore),at(l,top,-d,fore),at(l,top,d,fore),at(l,low,d,fore))
    lug.quad(at(-l,low,d,back),at(-l,top,d,back),at(-l,top,-d,back),at(-l,low,-d,back))
    lugs.add(framed(lug,[c*r,s*r,0],[-s,c,0],[c,s,0],[0,0,1]))
  }
  return merge(tread,lugs)
}
// Lifebuoy, axis z, with its bands and grab line. Returns [body, bands, line].
export function lifebuoy(r=.36,n=24){
  const body=ringAt([0,0,0],r-.055,.055,'z',n,8),bands=new Mesh()
  for(let i=0;i<4;i++){
    const a=(i+.5)*TAU/4,m=6
    bands.add(tube([-1,0,1].map(k=>[Math.cos(a+k*.13)*(r-.055),Math.sin(a+k*.13)*(r-.055),0]),.0575,8,{caps:false}))
  }
  const line=tube(Array.from({length:33},(_,i)=>{const a=i*TAU/32,q=r+.012+.03*Math.abs(Math.sin(a*2));return [Math.cos(a+TAU/8)*q,Math.sin(a+TAU/8)*q,0]}),.007,4,{caps:false})
  return [body,bands,line]
}
// Coil of rope lying flat, axis y.
export function coil(r=.3,turns=4,layers=1,thick=.03){
  const points=[],n=10
  for(let l=0;l<layers;l++)for(let i=0;i<turns*n;i++){
    const t=i/(turns*n),q=l%2?r*.45+r*.55*t:r-r*.55*t
    points.push([Math.cos(i*TAU/n)*q,thick*(1+l*1.8),Math.sin(i*TAU/n)*q])
  }
  return tube(points,thick,4)
}
// Chain from a to b: links that stand crosswise, `sag` metres deep.
export function chain(a,b,pitch=.12,r=.013,sag=0){
  const l=Math.hypot(...minus(b,a)),n=Math.max(2,Math.round(l/pitch)),mesh=new Mesh(),at=t=>{const p=lerp(a,b,t);p[1]-=sag*4*t*(1-t);return p}
  for(let i=0;i<n;i++){
    const p=at(i/n),q=at((i+1)/n),x=unit(...minus(q,p)),ref=Math.abs(x[1])>.9?[1,0,0]:[0,1,0],y=unit(...cross(ref,x)),z=cross(x,y),[u,v]=i%2?[y,z]:[z,y]
    const half=Math.hypot(...minus(q,p))*.5+r*1.1,w=pitch*.3,m=lerp(p,q,.5)
    const shape=[[-half+w,-w],[half-w,-w],[half,0],[half-w,w],[-half+w,w],[-half,0]]
    mesh.add(tube(shape.map(([s,t])=>add(m,add(times(x,s),times(u,t)))),r,3,{closed:true}))
  }
  return mesh
}
// Posts, a top rail and wires along a path of deck points.
export function railing(model,F,path,{height=1,wires=2,every=1.3,r=.022,post=.019,finish=F.WHITE,top=finish,foot=true}={}){
  const lift=(p,y)=>[p[0],p[1]+y,p[2]],sides=model.fine?6:3
  model.put(top,bentRail(path.map(p=>lift(p,height)),r,sides))
  for(let w=1;w<=wires;w++)model.put(model.fine?F.STEEL:finish,tube(path.map(p=>lift(p,height*w/(wires+1))),model.fine?.006:.012,3,{caps:false}))
  for(let i=0;i<path.length;i++){
    const next=path[i+1]
    const spots=next?Array.from({length:Math.max(1,Math.round(Math.hypot(...minus(next,path[i]))/every))},(_,k,)=>k):[0]
    for(const k of spots){
      const p=next?lerp(path[i],next,k/spots.length):path[i]
      model.put(finish,rod(p,lift(p,height),post,model.fine?6:3,false))
      if(!model.fine)continue
      if(foot)model.put(finish,rod(p,lift(p,.018),post*2.5,5))
    }
  }
}
// A path of many points is a curve already, one of a few has corners.
const bentRail=(points,r,sides)=>points.length>2&&points.length<6?bent(points,r,sides,.12,sides>4?3:1):tube(points,r,sides)
// A lamp with a housing, a chrome rim and a bowl, shining along +x.
export function searchlight(model,F,at,r=.2,pitch=0){
  const body=new Model(model.fine),n=model.fine?14:6
  body.put(F.DARK_STEEL,lying([[0,-r*1.05],[r*.5,-r],[r*.86,-r*.55],[r*.98,-r*.1],[r,r*.35],[r*1.05,r*.42],[r*1.05,r*.55],[r*.95,r*.55]],n))
  body.put(F.REFLECTOR,lying([[r*.95,r*.45],[r*.55,-r*.2],[0,-r*.35]],n))
  body.trim(F.CLEAR,lying([[r*.95,r*.47],[r*.6,r*.53],[0,r*.56]],n))
  body.trim(F.CHROME,ringAt([r*.5,0,0],r*.98,r*.05,'x',n,4))
  body.trim(F.LAMP,lying([[0,-r*.05],[r*.12,-r*.12],[r*.12,-r*.3]],8))
  body.trim(F.DARK_STEEL,...[-1,1].map(s=>merge(brick([0,-r*.6,s*r*1.13],[r*.22,r*1.5,.018]),bolt([0,0,s*r*1.14],r*.12,.02,[0,0,s]))),brick([0,-r*1.35,0],[r*.3,.03,r*2.3]),
    rod([0,-r*1.35,0],[0,-r*1.9,0],r*.16,8))
  body.trim(F.GALVANISED,...[-.7,-.45,-.2].map(x=>ringAt([x*r,0,0],r*(1.02+x*.12),r*.035,'x',n,3)))
  const c=Math.cos(pitch),s=Math.sin(pitch)
  model.join(body,m=>framed(m,at,[c,s,0],[-s,c,0],[0,0,1]))
}
