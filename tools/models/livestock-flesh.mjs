import {Mesh,unit,vertex} from '../../src/game/automotive-mesh.js'

// The skin of an animal. Its bones and muscles are simple solids whose distances
// flow into one another. The skin is laid over them on a fine grid, thinned to
// the wanted number of triangles, and gets its normals from the solids, so few
// triangles are enough for a round body.
const {abs,hypot,max,min,sqrt}=Math
const blend=(a,b,k)=>{
  const h=k-abs(a-b)
  return h>0?min(a,b)-h*h/k*.25:min(a,b)
}
const turning=([x=0,y=0,z=0]=[])=>{
  const [a,b,c,d,e,f]=[Math.cos(x),Math.sin(x),Math.cos(y),Math.sin(y),Math.cos(z),Math.sin(z)]
  // Rows of the inverse of roll z, then pitch x, then yaw y.
  return [[c*e+d*b*f,a*f,-d*e+c*b*f],[-c*f+d*b*e,a*e,d*f+c*b*e],[d*a,-b,c*a]]
}
// An egg with three radii. `turn` holds radians about x, y and z.
export function egg(p,r,{turn,k=.06}={}){
  const [x0,y0,z0]=p,[a,b,c]=r,m=turn?turning(turn):null,reach=max(a,b,c)
  const at=(x,y,z)=>{
    x-=x0;y-=y0;z-=z0
    if(m){
      const u=m[0][0]*x+m[0][1]*y+m[0][2]*z,v=m[1][0]*x+m[1][1]*y+m[1][2]*z
      z=m[2][0]*x+m[2][1]*y+m[2][2]*z
      x=u;y=v
    }
    const u=x/a,v=y/b,w=z/c,l=sqrt(u*u+v*v+w*w),g=hypot(u/a,v/b,w/c)
    return g<1e-9?-min(a,b,c):l*(l-1)/g
  }
  return {at,k,lo:[x0-reach,y0-reach,z0-reach],hi:[x0+reach,y0+reach,z0+reach]}
}
// A bone or a muscle from a to b with a radius at each end. `flat` below 1 makes it
// narrower from side to side.
export function bone(a,b,ra,rb=ra,{k=.05,flat=1}={}){
  const d=[(b[0]-a[0])/flat,b[1]-a[1],b[2]-a[2]],l2=d[0]*d[0]+d[1]*d[1]+d[2]*d[2],rr=ra-rb,a2=l2-rr*rr,il=1/l2,wide=max(ra,rb)
  const at=(x,y,z)=>{
    const px=(x-a[0])/flat,py=y-a[1],pz=z-a[2],yy=px*d[0]+py*d[1]+pz*d[2],zz=yy-l2
    const qx=px*l2-d[0]*yy,qy=py*l2-d[1]*yy,qz=pz*l2-d[2]*yy
    const x2=qx*qx+qy*qy+qz*qz,y2=yy*yy*l2,z2=zz*zz*l2,s=Math.sign(rr)*rr*rr*x2
    const o=Math.sign(zz)*a2*z2>s?sqrt(x2+z2)*il-rb:Math.sign(yy)*a2*y2<s?sqrt(x2+y2)*il-ra:(sqrt(x2*a2*il)+yy*rr)*il-ra
    // Squeezed space tells too long a way on the narrow side.
    return o*(flat<1?.5+.5*flat:1)
  }
  return {at,k,lo:a.map((v,i)=>min(v,b[i])-wide),hi:a.map((v,i)=>max(v,b[i])+wide)}
}
// The same solid on both sides of the animal.
export const pair=(make,p,...rest)=>[make(p,...rest),make([-p[0],...p.slice(1)],...rest.map(flipped))]
const flipped=a=>Array.isArray(a)&&a.length===3?[-a[0],a[1],a[2]]:a
export function eggs(p,r,{turn=[0,0,0],k}={}){
  return [egg(p,r,{turn,k}),egg([-p[0],p[1],p[2]],r,{turn:[turn[0]||0,-(turn[1]||0),-(turn[2]||0)],k})]
}
export const bones=(a,b,...rest)=>[bone(a,b,...rest),bone([-a[0],a[1],a[2]],[-b[0],b[1],b[2]],...rest)]

// Solids that flow together, less the ones that are cut out of them.
export class Flesh{
  constructor(solids,cuts=[],ripple=null){
    this.solids=solids.flat(3)
    this.cuts=cuts.flat(3)
    this.ripple=ripple           // (x,y,z) -> metres that the skin rises there
  }
  at(x,y,z){
    let d=1e9
    for(const s of this.solids)d=blend(d,s.at(x,y,z),s.k)
    for(const c of this.cuts)d=-blend(-d,c.at(x,y,z),c.k)
    return this.ripple?d-this.ripple(x,y,z):d
  }
  out(x,y,z,e=.004){
    return unit(this.at(x+e,y,z)-this.at(x-e,y,z),this.at(x,y+e,z)-this.at(x,y-e,z),this.at(x,y,z+e)-this.at(x,y,z-e))
  }
}

// One corner per cell that the skin runs through, joined across every edge that it cuts.
function net(flesh,cell){
  const lo=[0,1,2].map(k=>min(...flesh.solids.map(s=>s.lo[k]))-cell*2.5),hi=[0,1,2].map(k=>max(...flesh.solids.map(s=>s.hi[k]))+cell*2.5)
  const [nx,ny,nz]=[0,1,2].map(k=>Math.ceil((hi[k]-lo[k])/cell)+1),grid=new Float32Array(nx*ny*nz)
  for(let k=0,n=0;k<nz;k++)for(let j=0;j<ny;j++)for(let i=0;i<nx;i++)grid[n++]=flesh.at(lo[0]+i*cell,lo[1]+j*cell,lo[2]+k*cell)
  const index=new Int32Array(nx*ny*nz).fill(-1),points=[],faces=[],row=nx,layer=nx*ny
  const ends=[[0,1],[0,row],[0,layer],[1,1+row],[1,1+layer],[row,row+1],[row,row+layer],[layer,layer+1],[layer,layer+row],
    [1+row,1+row+layer],[1+layer,1+row+layer],[row+layer,1+row+layer]]
  const spot=o=>[o%row,Math.floor(o%layer/row),Math.floor(o/layer)]
  for(let k=0;k<nz-1;k++)for(let j=0;j<ny-1;j++)for(let i=0;i<nx-1;i++){
    const at=i+j*row+k*layer
    let x=0,y=0,z=0,count=0
    for(const [a,b] of ends){
      const u=grid[at+a],v=grid[at+b]
      if(u<0===v<0)continue
      const t=u/(u-v),p=spot(a),q=spot(b)
      x+=p[0]+(q[0]-p[0])*t;y+=p[1]+(q[1]-p[1])*t;z+=p[2]+(q[2]-p[2])*t
      count++
    }
    if(!count)continue
    index[at]=points.length
    points.push([lo[0]+(i+x/count)*cell,lo[1]+(j+y/count)*cell,lo[2]+(k+z/count)*cell])
  }
  for(let k=1;k<nz-1;k++)for(let j=1;j<ny-1;j++)for(let i=1;i<nx-1;i++){
    const at=i+j*row+k*layer
    for(const [step,u,v] of [[1,row,layer],[row,layer,1],[layer,1,row]]){
      if(grid[at]<0===grid[at+step]<0)continue
      const a=index[at],b=index[at-u],c=index[at-u-v],d=index[at-v]
      if(min(a,b,c,d)<0)continue
      grid[at]<0?faces.push([a,b,c],[a,c,d]):faces.push([a,c,b],[a,d,c])
    }
  }
  return {points,faces}
}

// Folds the edges away that matter least, until `goal` triangles are left. The
// error of a corner is the sum of its squared distances to the planes it stands for.
class Heap{
  constructor(){this.list=[]}
  push(e){
    const a=this.list
    let i=a.push(e)-1
    while(i){
      const p=(i-1)>>1
      if(a[p].cost<=e.cost)break
      a[i]=a[p]
      i=p
    }
    a[i]=e
  }
  pop(){
    const a=this.list,top=a[0],e=a.pop()
    if(a.length){
      let i=0
      for(;;){
        let c=2*i+1
        if(c>=a.length)break
        if(c+1<a.length&&a[c+1].cost<a[c].cost)c++
        if(a[c].cost>=e.cost)break
        a[i]=a[c]
        i=c
      }
      a[i]=e
    }
    return top
  }
}
const normalOf=(a,b,c)=>{
  const ux=b[0]-a[0],uy=b[1]-a[1],uz=b[2]-a[2],vx=c[0]-a[0],vy=c[1]-a[1],vz=c[2]-a[2]
  return [uy*vz-uz*vy,uz*vx-ux*vz,ux*vy-uy*vx]
}
function thinned({points,faces},goal){
  const n=points.length,quad=Array.from({length:n},()=>new Float64Array(10)),around=Array.from({length:n},()=>new Set()),age=new Int32Array(n)
  faces.forEach((f,i)=>{
    const [x,y,z]=normalOf(...f.map(v=>points[v])),l=hypot(x,y,z)||1e-12,a=x/l,b=y/l,c=z/l,p=points[f[0]],d=-(a*p[0]+b*p[1]+c*p[2]),w=l*.5
    const q=[a*a,a*b,a*c,a*d,b*b,b*c,b*d,c*c,c*d,d*d]
    for(const v of f){around[v].add(i);for(let k=0;k<10;k++)quad[v][k]+=q[k]*w}
  })
  const error=(q,[x,y,z])=>q[0]*x*x+2*q[1]*x*y+2*q[2]*x*z+2*q[3]*x+q[4]*y*y+2*q[5]*y*z+2*q[6]*y+q[7]*z*z+2*q[8]*z+q[9]
  const heap=new Heap(),both=new Float64Array(10)
  const offer=(a,b)=>{
    for(let k=0;k<10;k++)both[k]=quad[a][k]+quad[b][k]
    const p=points[a],q=points[b],mid=[(p[0]+q[0])*.5,(p[1]+q[1])*.5,(p[2]+q[2])*.5]
    let best=mid,cost=error(both,mid)
    for(const o of [p,q]){const c=error(both,o);if(c<cost){cost=c;best=o}}
    // Long slivers shade badly, so length costs a little too.
    heap.push({cost:cost+1e-7*((p[0]-q[0])**2+(p[1]-q[1])**2+(p[2]-q[2])**2),a,b,at:best,ages:age[a]+age[b]})
  }
  const seen=new Set()
  for(const f of faces)for(let k=0;k<3;k++){
    const a=min(f[k],f[(k+1)%3]),b=max(f[k],f[(k+1)%3]),key=a*n+b
    if(!seen.has(key)){seen.add(key);offer(a,b)}
  }
  const flips=(v,w,at)=>{
    for(const i of around[v]){
      const f=faces[i]
      if(f.includes(w))continue
      const p=f.map(k=>points[k]),q=f.map(k=>k===v?at:points[k]),m=normalOf(...p),r=normalOf(...q)
      if(m[0]*r[0]+m[1]*r[1]+m[2]*r[2]<.25*hypot(...m)*hypot(...r))return true
    }
    return false
  }
  const next=v=>{const s=new Set();for(const i of around[v])for(const w of faces[i])if(w!==v)s.add(w);return s}
  let left=faces.length
  while(left>goal&&heap.list.length){
    const {a,b,at,ages}=heap.pop()
    if(ages!==age[a]+age[b]||!around[a].size||!around[b].size||age[a]<0||age[b]<0)continue
    const na=next(a),nb=next(b)
    let shared=0
    for(const v of na)if(nb.has(v))shared++
    if(shared!==2||flips(a,b,at)||flips(b,a,at))continue
    for(const i of [...around[b]]){
      const f=faces[i]
      if(f.includes(a)){for(const v of f)around[v].delete(i);faces[i]=null;left--}
      else{faces[i]=f.map(v=>v===b?a:v);around[a].add(i)}
    }
    around[b].clear()
    points[a]=at.slice()
    for(let k=0;k<10;k++)quad[a][k]+=quad[b][k]
    age[a]+=age[b]+1
    age[b]=-1e9
    for(const v of next(a))offer(a,v)
  }
  return {points,faces:faces.filter(Boolean)}
}

// The skin over some flesh as a mesh. `paint(x,y,z,normal)` gives the two numbers that
// materials/coat.js reads, `shade` is the flesh of all the animal: its normals run
// smoothly over a joint. What lies deep `inside` of a neighbour is left out.
export function skin(flesh,{cell=.02,goal=1000,paint=()=>[-1,0],shade=null,inside=null,depth=.03}={}){
  const {points,faces}=thinned(net(flesh,cell),goal),mesh=new Mesh(),e=max(.0025,cell*.4)
  const corners=points.map(p=>{
    let [x,y,z]=p
    for(let i=0;i<3;i++){
      const d=flesh.at(x,y,z),n=flesh.out(x,y,z,e)
      x-=n[0]*d;y-=n[1]*d;z-=n[2]*d
    }
    let n=flesh.out(x,y,z,e)
    if(shade&&shade.at(x,y,z)>-.03){
      const m=shade.out(x,y,z,e*1.6),t=min(1,max(0,1+shade.at(x,y,z)/.03))
      if(m[0]*n[0]+m[1]*n[1]+m[2]*n[2]>.2)n=unit(...n.map((v,k)=>v+(m[k]-v)*t))
    }
    const [u,v]=paint(x,y,z,n)
    return vertex([x,y,z],n,u,v)
  })
  for(const f of faces){
    if(inside&&f.every(i=>inside.at(corners[i][0],corners[i][1],corners[i][2])<-depth))continue
    mesh.tri(...f.map(i=>corners[i]))
  }
  return mesh
}
// Soft spots of a coat: a value above zero lies inside of one of them.
export function patches(list){
  return (x,y,z)=>{
    let d=1e9
    for(const [px,py,pz,r] of list)d=blend(d,hypot(x-px,y-py,z-pz)-r,.09)
    return max(-1,min(1,-d*8))
  }
}
const hash=(i,j,k)=>{
  let n=Math.imul(i,374761393)^Math.imul(j,668265263)^Math.imul(k,1274126177)
  n=Math.imul(n^(n>>>13),1103515245)
  return ((n^(n>>>16))>>>0)/4294967296
}
// Smooth noise from -1 to 1.
export function lumps(x,y,z){
  const i=Math.floor(x),j=Math.floor(y),k=Math.floor(z),s=t=>t*t*(3-2*t),u=s(x-i),v=s(y-j),w=s(z-k)
  const f=(a,b,t)=>a+(b-a)*t,e=(b,c)=>f(hash(i,j+b,k+c),hash(i+1,j+b,k+c),u)
  return f(f(e(0,0),e(1,0),v),f(e(0,1),e(1,1),v),w)*2-1
}
// Pieces that are no skin: eyes, hooves, horns, strands. All of it as one mesh with fixed numbers.
export const told=(mesh,u,v)=>mesh.map(c=>{c[6]=u;c[7]=v})
// An eye that looks along `gaze`: the numbers say where on the ball a corner lies.
export function eye([x,y,z],r,gaze,n=12){
  const mesh=new Mesh(),g=unit(...gaze),a=unit(g[2],0,-g[0]),b=[g[1]*a[2]-g[2]*a[1],g[2]*a[0]-g[0]*a[2],g[0]*a[1]-g[1]*a[0]],rings=[]
  for(let i=0;i<=5;i++){
    const t=i/5*1.75,c=Math.cos(t),s=Math.sin(t),ring=[]
    for(let k=0;k<=n;k++){
      const f=k/n*Math.PI*2,p=s*Math.cos(f),q=s*Math.sin(f),o=[0,1,2].map(m=>g[m]*c+a[m]*p+b[m]*q)
      ring.push(vertex([x+o[0]*r,y+o[1]*r,z+o[2]*r],o,10+min(1.6,t)*Math.cos(f),10+min(1.6,t)*Math.sin(f)))
    }
    rings.push(ring)
  }
  for(let i=0;i<5;i++)for(let k=0;k<n;k++)mesh.quad(rings[i][k],rings[i+1][k],rings[i+1][k+1],rings[i][k+1])
  return mesh
}
