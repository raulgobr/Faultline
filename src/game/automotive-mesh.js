import {TAU} from './common.js'

// A small surface modeller for the vehicle meshes. Everything is in metres
// until pack() divides by the box that each instance scales it back to.
//
// A vertex is a plain array: position, normal, texture coordinate and the two
// surface coordinates that cut() works in. Winding follows the normals, so a
// surface only has to describe which way it faces.
const FIELDS=10
export const unit=(x,y,z)=>{
  const k=1/(Math.hypot(x,y,z)||1)
  return [x*k,y*k,z*k]
}
export const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]
const minus=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]]
export const vertex=(p,n,u=0,v=0,a=u,b=v)=>[p[0],p[1],p[2],n[0],n[1],n[2],u,v,a,b]
export const mix=(a,b,t)=>a+(b-a)*t
export const smooth=(lo,hi,x)=>{
  const t=Math.min(1,Math.max(0,(x-lo)/(hi-lo)))
  return t*t*(3-2*t)
}
// Even steps from a to b, both ends included.
export const steps=(a,b,n)=>Array.from({length:n+1},(_,i)=>mix(a,b,i/n))

// Shared corners stay shared through map(): each remembers its latest copy.
let stamp=0
export class Mesh{
  constructor(v=[]){this.v=v}
  get triangles(){return this.v.length/3}
  tri(a,b,c){
    const ux=b[0]-a[0],uy=b[1]-a[1],uz=b[2]-a[2],wx=c[0]-a[0],wy=c[1]-a[1],wz=c[2]-a[2]
    const x=uy*wz-uz*wy,y=uz*wx-ux*wz,z=ux*wy-uy*wx
    // Skip collapsed corners, such as the tip of a bonnet or a sphere's pole.
    if(x*x+y*y+z*z<1e-15)return
    const facing=x*(a[3]+b[3]+c[3])+y*(a[4]+b[4]+c[4])+z*(a[5]+b[5]+c[5])
    if(facing<0)this.v.push(a,c,b)
    else this.v.push(a,b,c)
  }
  quad(a,b,c,d){
    this.tri(a,b,c)
    this.tri(a,c,d)
  }
  add(...meshes){
    for(const m of meshes)for(const v of m.v)this.v.push(v)
    return this
  }
  map(edit){
    const id=++stamp,out=new Array(this.v.length)
    for(let i=0;i<out.length;i++){
      const v=this.v[i]
      if(v[FIELDS]!==id){
        const w=v.slice(0,FIELDS)
        edit(w)
        v[FIELDS]=id
        v[FIELDS+1]=w
      }
      out[i]=v[FIELDS+1]
    }
    return new Mesh(out)
  }
  // The same model on the other side of the car.
  mirrored(){
    const m=this.map(v=>{v[0]=-v[0];v[3]=-v[3]})
    for(let i=0;i<m.v.length;i+=3)[m.v[i+1],m.v[i+2]]=[m.v[i+2],m.v[i+1]]
    return m
  }
  both(){return new Mesh(this.v.slice()).add(this.mirrored())}
  raised(d){
    return this.map(v=>{for(let k=0;k<3;k++)v[k]+=v[3+k]*d})
  }
  // The back of the same sheet, for panels that can be seen from below.
  reversed(){
    const m=this.map(v=>{for(let k=3;k<6;k++)v[k]=-v[k]})
    for(let i=0;i<m.v.length;i+=3)[m.v[i+1],m.v[i+2]]=[m.v[i+2],m.v[i+1]]
    return m
  }
  moved(x,y,z){
    return this.map(v=>{v[0]+=x;v[1]+=y;v[2]+=z})
  }
  turned(axis,angle){
    const c=Math.cos(angle),s=Math.sin(angle),i=(axis+1)%3,j=(axis+2)%3
    return this.map(v=>{
      for(const o of [0,3]){
        const a=v[o+i],b=v[o+j]
        v[o+i]=a*c-b*s
        v[o+j]=a*s+b*c
      }
    })
  }
  bounds(){
    const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity]
    for(const v of this.v)for(let k=0;k<3;k++){
      lo[k]=Math.min(lo[k],v[k])
      hi[k]=Math.max(hi[k],v[k])
    }
    return {p:lo.map((x,k)=>(x+hi[k])*.5),s:lo.map((x,k)=>hi[k]-x)}
  }
  pack({p,s}=this.bounds()){
    const data=new Float32Array(this.v.length*8)
    this.v.forEach((v,i)=>{
      const o=i*8,k=1/(Math.hypot(v[3],v[4],v[5])||1)
      for(let j=0;j<3;j++){
        data[o+j]=(v[j]-p[j])/s[j]
        data[o+3+j]=v[3+j]*k
      }
      data[o+6]=v[6]
      data[o+7]=v[7]
    })
    return data
  }
}
export const merge=(...meshes)=>new Mesh().add(...meshes)

// Tessellate f(u,v) over given rows and columns. Normals come from the
// function itself instead of the facets, so highlights stay smooth where the
// grid is coarse. Repeat a row to fold a sharp crease there. Decks set "up",
// because their rows bunch together where the outline runs across the car.
export function sheet(us,vs,f,{flip=false,up=false,h=.002,k=.002,uv,ab}={}){
  const rows=vs.length,grid=[],sign=flip?-1:1
  const normal=(u,v,lower,upper)=>cross(minus(f(u+h,v),f(u-h,v)),minus(f(u,upper?v:v+k),f(u,lower?v:v-k)))
  for(const u of us)for(let j=0;j<rows;j++){
    const v=vs[j],p=f(u,v)
    const lower=vs[j-1]===v,upper=vs[j+1]===v
    let n=normal(u,v,lower,upper)
    // Lines that shrink to a point still have a surface right beside it.
    if(Math.hypot(...n)<1e-10)n=normal(u+4*h,v+4*k,false,false)
    if(up&&n[1]*sign<0)n=n.map(x=>-x)
    const t=uv?uv(u,v,p):[u,v],c=ab?ab(u,v,p):[u,v]
    grid.push(vertex(p,unit(n[0]*sign,n[1]*sign,n[2]*sign),t[0],t[1],c[0],c[1]))
  }
  const mesh=new Mesh()
  for(let i=0;i<us.length-1;i++)for(let j=0;j<rows-1;j++){
    if(vs[j]===vs[j+1])continue
    const a=i*rows+j,b=a+rows
    // Alternate the diagonals so a shallow curve has no directional grain.
    if((i+j)%2)mesh.quad(grid[a],grid[b],grid[b+1],grid[a+1])
    else mesh.quad(grid[b],grid[b+1],grid[a+1],grid[a])
  }
  return mesh
}

const between=(a,b,t)=>{
  const v=new Array(FIELDS)
  for(let k=0;k<FIELDS;k++)v[k]=a[k]+(b[k]-a[k])*t
  const l=1/(Math.hypot(v[3],v[4],v[5])||1)
  v[3]*=l;v[4]*=l;v[5]*=l
  return v
}
function fan(mesh,poly){
  for(let i=2;i<poly.length;i++)mesh.tri(poly[0],poly[i-1],poly[i])
}
// Headings are measured in a slightly turned frame, so panel edges that run
// exactly along an axis never sit on the point where the angle wraps.
const TILT=[Math.cos(.3711),Math.sin(.3711)]
const low=p=>p[8]*TILT[1]+p[9]*TILT[0]
const heading=(p,q)=>{
  const x=q[8]-p[8],y=q[9]-p[9]
  const t=Math.atan2(x*TILT[1]+y*TILT[0],x*TILT[0]-y*TILT[1])
  return t<0?t+TAU:t
}
const lowestFirst=poly=>{
  let k=0
  for(let i=1;i<poly.length;i++)if(low(poly[i])<low(poly[k]))k=i
  return poly.slice(k).concat(poly.slice(0,k))
}
// Fill the space between a triangle and the convex piece taken out of it, by
// turning around both outlines at once. This adds no other vertices, so the
// neighbouring triangle still meets it exactly.
function surround(mesh,outer,inner){
  const a=lowestFirst(outer),b=lowestFirst(inner),n=a.length,m=b.length
  const next=(l,i)=>i<l.length?heading(l[i],l[(i+1)%l.length]):Infinity
  for(let i=0,j=0;i<n||j<m;){
    if(next(a,i)<next(b,j))mesh.tri(a[i%n],a[(++i)%n],b[j%m])
    else mesh.tri(b[j%m],b[(++j)%m],a[i%n])
  }
}
const area2=poly=>{
  let sum=0
  for(let i=0;i<poly.length;i++){
    const p=poly[i],q=poly[(i+1)%poly.length]
    sum+=p[8]*q[9]-q[8]*p[9]
  }
  return sum
}
// Two convex outlines are apart when an edge of either separates them.
function apart(tri,edges,outline,turn){
  if(edges.some(([x,y,c])=>tri.every(v=>x*v[8]+y*v[9]>=c-1e-7)))return true
  return tri.some((p,i)=>{
    const q=tri[(i+1)%3],x=(q[9]-p[9])*turn,y=(p[8]-q[8])*turn,c=x*p[8]+y*p[9]
    return outline.every(v=>x*v[0]+y*v[1]>=c-1e-9)
  })
}
function clip(poly,[x,y,c]){
  const d=poly.map(v=>{const t=x*v[8]+y*v[9]-c;return Math.abs(t)<1e-7?0:t})
  if(d.every(t=>t<=0))return poly
  const keep=[]
  poly.forEach((a,k)=>{
    const m=(k+1)%poly.length,b=poly[m]
    if(d[k]<=0)keep.push(a)
    // Always measured from the inner end, so both neighbours of an edge are
    // split at the same point.
    if(d[k]*d[m]<0)keep.push(d[k]<0?between(a,b,d[k]/(d[k]-d[m])):between(b,a,d[m]/(d[m]-d[k])))
  })
  return keep
}
// Divide a surface along a convex, counterclockwise outline in its (a,b)
// coordinates.
export function cut(mesh,outline){
  const edges=outline.map((p,i)=>{
    const q=outline[(i+1)%outline.length],x=q[1]-p[1],y=p[0]-q[0],l=Math.hypot(x,y)
    return [x/l,y/l,(x*p[0]+y*p[1])/l]
  })
  const inside=new Mesh(),outside=new Mesh(),all=mesh.v
  const lo=[0,1].map(k=>Math.min(...outline.map(p=>p[k]))),hi=[0,1].map(k=>Math.max(...outline.map(p=>p[k])))
  for(let i=0;i<all.length;i+=3){
    const p=all[i],q=all[i+1],r=all[i+2]
    // Almost every triangle is nowhere near the opening.
    if(p[8]<lo[0]&&q[8]<lo[0]&&r[8]<lo[0]||p[8]>hi[0]&&q[8]>hi[0]&&r[8]>hi[0]||
      p[9]<lo[1]&&q[9]<lo[1]&&r[9]<lo[1]||p[9]>hi[1]&&q[9]>hi[1]&&r[9]>hi[1]){
      outside.v.push(p,q,r)
      continue
    }
    const tri=[p,q,r],turn=Math.sign(area2(tri))
    let poly=tri
    if(!turn||apart(tri,edges,outline,turn))poly=[]
    for(let k=0;k<edges.length&&poly.length>2;k++)poly=clip(poly,edges[k])
    if(poly.length<3||Math.abs(area2(poly))<1e-9){outside.v.push(...tri);continue}
    fan(inside,poly)
    if(poly===tri)continue
    if(turn<0){tri.reverse();poly.reverse()}
    surround(outside,tri,poly)
  }
  return [inside,outside]
}
export const box2=(a0,a1,b0,b1)=>[[a0,b0],[a1,b0],[a1,b1],[a0,b1]]
export const disc2=(a,b,r,n)=>Array.from({length:n},(_,i)=>[a+r*Math.cos(TAU*i/n),b+r*Math.sin(TAU*i/n)])

// Soften the corners of an outline. A quadratic arc keeps a convex outline
// convex, which cut() relies on.
export function rounded(points,r,n=4){
  const out=[],count=points.length
  points.forEach((p,i)=>{
    const reach=q=>{
      const l=Math.hypot(q[0]-p[0],q[1]-p[1]),d=Math.min(r,l*.45)/l
      return [mix(p[0],q[0],d),mix(p[1],q[1],d)]
    }
    const a=reach(points[(i+count-1)%count]),b=reach(points[(i+1)%count])
    for(let k=0;k<=n;k++){
      const t=k/n,s=1-t
      out.push([s*s*a[0]+2*s*t*p[0]+t*t*b[0],s*s*a[1]+2*s*t*p[1]+t*t*b[1]])
    }
  })
  return out
}
// Extra points along straight runs, so a trim strip follows a curved panel.
export function dense(points,step,closed=true){
  const out=[]
  points.forEach((p,i)=>{
    const q=points[i+1]||(closed?points[0]:null)
    if(!q){out.push(p);return}
    const n=Math.max(1,Math.ceil(Math.hypot(q[0]-p[0],q[1]-p[1])/step))
    for(let k=0;k<n;k++)out.push([mix(p[0],q[0],k/n),mix(p[1],q[1],k/n)])
  })
  return out
}

// Draw a cross-section along a path of surface points. Section points are
// [across, out, normal across, normal out]. Repeat a point to fold an edge.
export function sweep(path,section,{closed=false,caps=false}={}){
  const mesh=new Mesh(),n=path.length
  const rings=path.map((p,i)=>{
    const a=path[closed?(i+n-1)%n:Math.max(0,i-1)],b=path[closed?(i+1)%n:Math.min(n-1,i+1)]
    const along=unit(...minus(b,a)),side=unit(...cross([p[3],p[4],p[5]],along))
    const out=cross(along,side)
    const ring=section.map(([x,y,nx,ny],k)=>vertex(
      [0,1,2].map(j=>p[j]+side[j]*x+out[j]*y),[0,1,2].map(j=>side[j]*nx+out[j]*ny),i/(n-1||1),k/(section.length-1)))
    return {ring,along}
  })
  for(let i=0;i<(closed?n:n-1);i++){
    const a=rings[i].ring,b=rings[(i+1)%n].ring
    for(let k=0;k<section.length-1;k++){
      const [x,y]=section[k],[u,v]=section[k+1]
      if(x===u&&y===v)continue
      mesh.quad(a[k],b[k],b[k+1],a[k+1])
    }
  }
  if(caps&&!closed)for(const end of [0,n-1]){
    const {ring,along}=rings[end],s=end?1:-1,normal=along.map(x=>x*s)
    fan(mesh,ring.map(v=>vertex(v,normal,v[6],v[7])))
  }
  return mesh
}
export const strip=(w,lift=.002)=>[[-w/2,lift,0,1],[w/2,lift,0,1]]
// A pressed or extruded bar. Its sides lean, and the shared normals round
// them off, so three faces are enough at this size.
export function bar(w,d,lift=0){
  const s=w/2,h=lift+d
  return [[-s,lift,-.95,.3],[-s*.7,h,-.45,.9],[s*.7,h,.45,.9],[s,lift,.95,.3]]
}
export const round=(r,n=8,squash=1,lift=0)=>Array.from({length:n+1},(_,i)=>{
  const a=-TAU*i/n
  return [r*Math.sin(a),lift+r*squash*Math.cos(a),...unit(Math.sin(a)*squash,Math.cos(a),0).slice(0,2)]
})

// Revolve [radius, height] pairs around the Y axis. Repeat a point for an
// edge. Height runs along the axle, matching the cylinders in geometry().
export function lathe(profile,n=24,{from=0,to=TAU,inward=false}={}){
  const mesh=new Mesh(),sign=inward?-1:1
  const same=(a,b)=>a&&b&&a[0]===b[0]&&a[1]===b[1]
  const normals=profile.map((p,j)=>{
    const a=profile[j-1]&&!same(p,profile[j-1])?profile[j-1]:p
    const b=profile[j+1]&&!same(p,profile[j+1])?profile[j+1]:p
    return unit((b[1]-a[1])*sign,(a[0]-b[0])*sign,0)
  })
  const ring=i=>{
    const angle=mix(from,to,i/n),s=Math.sin(angle),c=Math.cos(angle)
    return profile.map(([r,y],j)=>vertex([r*s,y,r*c],[normals[j][0]*s,normals[j][1],normals[j][0]*c],i/n,j/(profile.length-1)))
  }
  let a=ring(0)
  for(let i=1;i<=n;i++){
    const b=ring(i)
    for(let j=0;j<profile.length-1;j++)if(!same(profile[j],profile[j+1]))mesh.quad(a[j],b[j],b[j+1],a[j+1])
    a=b
  }
  return mesh
}

// A box with bevelled edges. Flat faces keep their own normals and the bevels
// blend between them, which reads as a small moulded radius.
export function block([x,y,z],[w,h,d],bevel=.01){
  const mesh=new Mesh(),half=[w/2,h/2,d/2],c=[x,y,z]
  const b=Math.min(bevel,...half.map(v=>v*.98))
  const at=(signs,axis)=>vertex(
    signs.map((s,k)=>c[k]+s*(half[k]-(k===axis?0:b))),signs.map((s,k)=>k===axis?s:0),.5+signs[(axis+1)%3]*.5,.5+signs[(axis+2)%3]*.5)
  const two=[-1,1]
  for(let k=0;k<3;k++){
    const i=(k+1)%3,j=(k+2)%3
    const corner=(a,p,q)=>{const s=[0,0,0];s[k]=a;s[i]=p;s[j]=q;return s}
    for(const s of two){
      mesh.quad(at(corner(s,-1,-1),k),at(corner(s,1,-1),k),at(corner(s,1,1),k),at(corner(s,-1,1),k))
      // The bevel between faces i and j runs along axis k.
      for(const t of two)mesh.quad(at(corner(-1,s,t),i),at(corner(1,s,t),i),at(corner(1,s,t),j),at(corner(-1,s,t),j))
    }
  }
  for(const p of two)for(const q of two)for(const r of two)mesh.tri(at([p,q,r],0),at([p,q,r],1),at([p,q,r],2))
  return mesh
}

// A rounded pod between an ellipsoid (e=1) and a brick (e near 0).
export function pod([x,y,z],[w,h,d],e=.6,nu=14,nv=8){
  const power=t=>Math.sign(t)*Math.abs(t)**e
  return sheet(steps(0,TAU,nu),steps(-Math.PI/2+.001,Math.PI/2-.001,nv),(u,v)=>{
    const c=power(Math.cos(v))
    return [x+w*.5*c*power(Math.sin(u)),y+h*.5*power(Math.sin(v)),z+d*.5*c*power(Math.cos(u))]
  },{h:.01,k:.01})
}

// Smooth curves through keyed rows of numbers. Slopes are weighted by the
// key spacing, so closely spaced keys turn tightly without overshooting.
export function spline(keys,rows,{start,end}={}){
  const n=keys.length,width=rows[0].length
  const slopes=rows.map((row,i)=>row.map((x,k)=>{
    if(i===0&&start)return start[k]
    if(i===n-1&&end)return end[k]
    const before=i?(x-rows[i-1][k])/(keys[i]-keys[i-1]):null
    const after=i<n-1?(rows[i+1][k]-x)/(keys[i+1]-keys[i]):null
    if(before===null)return after
    if(after===null)return before
    const a=keys[i]-keys[i-1],b=keys[i+1]-keys[i]
    return (before*b+after*a)/(a+b)
  }))
  let last=0
  return (t,out=new Array(width))=>{
    let i=last
    while(i>0&&t<keys[i])i--
    while(i<n-2&&t>keys[i+1])i++
    last=i
    const d=keys[i+1]-keys[i],x=(t-keys[i])/d,x2=x*x,x3=x2*x
    const a=2*x3-3*x2+1,b=(x3-2*x2+x)*d,c=3*x2-2*x3,e=(x3-x2)*d
    for(let k=0;k<width;k++)out[k]=a*rows[i][k]+b*slopes[i][k]+c*rows[i+1][k]+e*slopes[i+1][k]
    return out
  }
}
