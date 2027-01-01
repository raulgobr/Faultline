// Bodies out of flesh and bone. A body is a field of distances: tubes with oval
// sections along the bones, muscles as ellipsoids, all of them grown together,
// and hollows cut out. grow() lays a skin around it, animals-mesh.mjs thins it out.
import {thin,outward} from './animals-mesh.mjs'

const mix=(a,b,t)=>a+(b-a)*t
const cubic=(a,b,c,d,t)=>.5*(2*b+(c-a)*t+(2*a-5*b+4*c-d)*t*t+(3*b-a-3*c+d)*t*t*t)
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2]
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]
const unit=a=>{const l=Math.hypot(...a)||1;return a.map(v=>v/l)}

// Stations: [x, y, z, half depth, half width, bone, egg]. Depth lies in the plane
// of the path, width across it. An egg above 0 is wider towards the depth side
// that looks up or forward. `k` is how softly it grows into the rest.
export function sweep(stations,{k=.04,steps=5,side=[1,0,0],cap=1}={}){
  const n=stations.length,p=[]
  for(let i=0;i<n-1;i++){
    const [a,b,c,d]=[stations[Math.max(0,i-1)],stations[i],stations[i+1],stations[Math.min(n-1,i+2)]]
    for(let j=0;j<(i===n-2?steps+1:steps);j++){
      const t=j/steps,at=q=>cubic(a[q]??0,b[q]??0,c[q]??0,d[q]??0,t)
      p.push({x:at(0),y:at(1),z:at(2),a:Math.max(1e-3,at(3)),b:Math.max(1e-3,at(4)),e:mix(b[6]??0,c[6]??0,t),from:b[5],to:c[5],t:t*t*(3-2*t)})
    }
  }
  const segments=[]
  for(let i=0;i<p.length-1;i++){
    const s=p[i],e=p[i+1],way=[e.x-s.x,e.y-s.y,e.z-s.z],l=Math.hypot(...way),t=way.map(v=>v/l)
    const across=unit(side.map((v,q)=>v-dot(side,t)*t[q])),deep=cross(across,t)
    segments.push({s,e,l,t,across,deep,first:i===0,last:i===p.length-2})
  }
  const reach=Math.max(...p.map(q=>Math.max(q.a,q.b)))
  const box=['x','y','z'].map(q=>[Math.min(...p.map(v=>v[q]))-reach,Math.max(...p.map(v=>v[q]))+reach])
  return {k,box,segments,cap,at:0,near(x,y,z){
    let least=Infinity,seg=null,on=0
    for(const g of segments){
      const {s,t,l}=g,dx=x-s.x,dy=y-s.y,dz=z-s.z,u=Math.max(0,Math.min(l,dx*t[0]+dy*t[1]+dz*t[2]))
      const ex=dx-u*t[0],ey=dy-u*t[1],ez=dz-u*t[2],d=ex*ex+ey*ey+ez*ez
      if(d<least){least=d;seg=g;on=u/l}
    }
    const {s,e,t,across,deep}=seg,rx=x-mix(s.x,e.x,on),ry=y-mix(s.y,e.y,on),rz=z-mix(s.z,e.z,on)
    const v=rx*deep[0]+ry*deep[1]+rz*deep[2],a=mix(s.a,e.a,on),egg=mix(s.e,e.e,on)
    const u=rx*across[0]+ry*across[1]+rz*across[2],b=mix(s.b,e.b,on)*(1+egg*Math.max(-1,Math.min(1,v/a)))
    const w=seg.first&&on<=0||seg.last&&on>=1?rx*t[0]+ry*t[1]+rz*t[2]:0,c=Math.min(a,b)*cap
    this.seg=seg;this.on=on
    const k0=Math.hypot(v/a,u/b,w/c),k1=Math.hypot(v/a/a,u/b/b,w/c/c)
    return k0<1e-4?-Math.min(a,b):k0*(k0-1)/k1
  },weigh(add,w){
    const {s,e}=this.seg,t=mix(s.t,e.from===s.from&&e.to===s.to?e.t:1,this.on)
    add(s.from,w*(1-t));add(s.to,w*t)
  }}
}
// An ellipsoid: centre, radii across, up and forward, tipped by `turn` around x.
export function lump(p,r,bone,{k=.04,turn=0,yaw=0}={}){
  const c=Math.cos(turn),s=Math.sin(turn),cy=Math.cos(yaw),sy=Math.sin(yaw),far=Math.max(...r)
  return {k,box:p.map(v=>[v-far,v+far]),near(x,y,z){
    const dx=x-p[0],dy=y-p[1],dz=z-p[2],x1=cy*dx+sy*dz,z1=cy*dz-sy*dx,y1=c*dy+s*z1,z2=c*z1-s*dy
    const k0=Math.hypot(x1/r[0],y1/r[1],z2/r[2]),k1=Math.hypot(x1/r[0]/r[0],y1/r[1]/r[1],z2/r[2]/r[2])
    return k0<1e-4?-Math.min(...r):k0*(k0-1)/k1
  },weigh(add,w){add(bone,w)}}
}
const away=(box,x,y,z)=>Math.hypot(Math.max(box[0][0]-x,0,x-box[0][1]),Math.max(box[1][0]-y,0,y-box[1][1]),Math.max(box[2][0]-z,0,z-box[2][1]))

// {shapes, cuts}: everything on the right side, the left one mirrors it.
export function fieldOf({shapes,cuts=[]}){
  return (x,y,z)=>{
    x=Math.abs(x)
    let d=1e3
    for(const s of shapes){
      const far=away(s.box,x,y,z)
      if(far>d+s.k)continue
      const e=s.near(x,y,z),h=Math.max(s.k-Math.abs(d-e),0)/s.k
      d=Math.min(d,e)-h*h*s.k*.25
    }
    for(const s of cuts){
      if(away(s.box,x,y,z)>s.k+.02)continue
      const e=-s.near(x,y,z),h=Math.max(s.k-Math.abs(d-e),0)/s.k
      d=Math.max(d,e)+h*h*s.k*.25
    }
    return d
  }
}
// Up to three bones and their shares at a point of the skin. A bone with a left
// and a right twin is given by the name of the right one.
export function weigher({shapes},blur,mirror){
  return (x,y,z)=>{
    const sum=new Map(),ax=Math.abs(x),near=shapes.map(s=>away(s.box,ax,y,z)>blur*6?Infinity:s.near(ax,y,z)),least=Math.min(...near)
    // On the line down the middle both sides share.
    const right=Math.max(0,Math.min(1,.5+x/blur*.5)),put=(b,w)=>{if(w>0)sum.set(b,(sum.get(b)??0)+w)}
    const add=(bone,w)=>{const m=mirror(bone);if(m===bone)put(bone,w);else{put(bone,w*right);put(m,w*(1-right))}}
    shapes.forEach((s,i)=>{if(near[i]<least+blur*5){s.near(ax,y,z);s.weigh(add,Math.exp((least-near[i])/blur))}})
    const list=[...sum].sort((a,b)=>b[1]-a[1]).slice(0,3),all=list.reduce((n,[,w])=>n+w,0)
    return list.map(([b,w])=>[b,w/all])
  }
}
// Lines of a grid that is finer where `fine` says so: [from, to, size].
export function lines(from,to,size,fine=[]){
  const out=[from]
  for(let v=from;v<to;){
    const s=Math.min(size,...fine.filter(([a,b])=>v>=a-size&&v<b+size*.5).map(f=>f[2]))
    out.push(v+=s)
  }
  return Float64Array.from(out)
}
// The skin of a field as {p:Float64Array, f:Int32Array}: one corner for every cell
// that the surface passes, moved onto it.
export function skin(field,X,Y,Z){
  const nx=X.length,ny=Y.length,nz=Z.length,D=new Float32Array(nx*ny*nz).fill(1),at=(i,j,k)=>(k*ny+j)*nx+i,B=6
  for(let k0=0;k0<nz;k0+=B)for(let j0=0;j0<ny;j0+=B)for(let i0=0;i0<nx;i0+=B){
    const i1=Math.min(nx-1,i0+B),j1=Math.min(ny-1,j0+B),k1=Math.min(nz-1,k0+B)
    const half=Math.hypot(X[i1]-X[i0],Y[j1]-Y[j0],Z[k1]-Z[k0])*.5
    const d=field((X[i0]+X[i1])/2,(Y[j0]+Y[j1])/2,(Z[k0]+Z[k1])/2)
    const all=Math.abs(d)<half*1.7+.01
    for(let k=k0;k<Math.min(nz,k0+B);k++)for(let j=j0;j<Math.min(ny,j0+B);j++)for(let i=i0;i<Math.min(nx,i0+B);i++)
      D[at(i,j,k)]=all?field(X[i],Y[j],Z[k]):d
  }
  const cell=new Int32Array(nx*ny*nz).fill(-1),p=[],f=[]
  const edges=[[0,1],[2,3],[4,5],[6,7],[0,2],[1,3],[4,6],[5,7],[0,4],[1,5],[2,6],[3,7]]
  for(let k=0;k<nz-1;k++)for(let j=0;j<ny-1;j++)for(let i=0;i<nx-1;i++){
    const o=at(i,j,k),v=[D[o],D[o+1],D[o+nx],D[o+nx+1],D[o+nx*ny],D[o+nx*ny+1],D[o+nx*ny+nx],D[o+nx*ny+nx+1]]
    let inside=0
    for(const d of v)if(d<0)inside++
    if(!inside||inside===8)continue
    let x=0,y=0,z=0,n=0
    for(const [a,b] of edges)if(v[a]<0!==v[b]<0){
      const t=v[a]/(v[a]-v[b])
      x+=mix(a&1,b&1,t);y+=mix(a>>1&1,b>>1&1,t);z+=mix(a>>2,b>>2,t);n++
    }
    cell[o]=p.length/3
    p.push(mix(X[i],X[i+1],x/n),mix(Y[j],Y[j+1],y/n),mix(Z[k],Z[k+1],z/n))
  }
  const quad=(a,b,c,d,flip)=>{if(Math.min(a,b,c,d)<0)return;flip?f.push(a,c,b,a,d,c):f.push(a,b,c,a,c,d)}
  for(let k=1;k<nz-1;k++)for(let j=1;j<ny-1;j++)for(let i=1;i<nx-1;i++){
    const o=at(i,j,k),s=D[o]<0
    if(D[o+1]<0!==s)quad(cell[o],cell[o-nx],cell[o-nx-nx*ny],cell[o-nx*ny],!s)
    if(D[o+nx]<0!==s)quad(cell[o],cell[o-nx*ny],cell[o-nx*ny-1],cell[o-1],!s)
    if(D[o+nx*ny]<0!==s)quad(cell[o],cell[o-1],cell[o-1-nx],cell[o-nx],!s)
  }
  return outward({p:Float64Array.from(p),f:Int32Array.from(f)})
}
export function slope(field,x,y,z,e){
  const n=[field(x+e,y,z)-field(x-e,y,z),field(x,y+e,z)-field(x,y-e,z),field(x,y,z+e)-field(x,y,z-e)],l=Math.hypot(...n)||1
  return n.map(v=>v/l)
}
function settle(field,p,e,rounds=2){
  for(let i=0;i<p.length;i+=3)for(let r=0;r<rounds;r++){
    const d=field(p[i],p[i+1],p[i+2]),n=slope(field,p[i],p[i+1],p[i+2],e),m=Math.max(-e*3,Math.min(e*3,d))
    for(let q=0;q<3;q++)p[i+q]-=n[q]*m
  }
}
// Skins of one body with about as many triangles as asked, from fine to coarse.
export function grow(body,{grid:[X,Y,Z],counts,care=()=>1,fine=.004}){
  const field=fieldOf(body),whole=skin(field,X,Y,Z)
  settle(field,whole.p,fine)
  let last=whole
  return counts.map(count=>{
    last=thin(last,count,care)
    const p=Float64Array.from(last.p)
    settle(field,p,fine)
    const n=new Float64Array(p.length)
    for(let i=0;i<p.length;i+=3)n.set(slope(field,p[i],p[i+1],p[i+2],fine*(count<3000?3:1.5)),i)
    return {p,n,f:last.f}
  })
}
