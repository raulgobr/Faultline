// Tools for welded armour: plates cut from planes, bolts, weld beads, bent
// tubes, wire rope and dented sheet.
//
// The paint shader (materials/armour.js) reads the texture coordinates of
// painted corners as facts about the place: u is the height above the road in
// metres, for mud and dust, v is how exposed the corner is, for chipped edges.
// WEAR is set while modelling, the height by painted() at the very end.
import {Mesh,merge,sheet,lathe,unit,cross,vertex,mix,steps} from '../../src/game/automotive-mesh.js'

export {Mesh,merge,sheet,lathe,unit,cross,vertex,mix,steps}
export const TAU=Math.PI*2
export const SIDES=[-1,1]
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2]
const minus=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]]
const plus=(a,b,k=1)=>[a[0]+b[0]*k,a[1]+b[1]*k,a[2]+b[2]*k]
export const lerp3=(a,b,t)=>[mix(a[0],b[0],t),mix(a[1],b[1],t),mix(a[2],b[2],t)]
// Repeatable noise: the same tank comes out of every bake.
export function dice(seed){
  let s=seed>>>0
  return (lo=0,hi=1)=>{
    s=Math.imul(s,1664525)+1013904223>>>0
    return lo+(hi-lo)*s/4294967296
  }
}
const corner=(p,n,wear)=>vertex(p,n,0,wear)

// Plane through a point, facing n. A solid is everything behind all its planes.
export const facing=(n,p)=>{const u=unit(...n);return {n:u,d:dot(u,p)}}
// Plane through three points, on the side where `inside` is not.
export function through(a,b,c,inside){
  const n=unit(...cross(minus(b,a),minus(c,a))),d=dot(n,a)
  return dot(n,inside)>d?{n:n.map(x=>-x),d:-d}:{n,d}
}
function outline(planes,i){
  const {n,d}=planes[i],a=Math.abs(n[1])<.9?[0,1,0]:[1,0,0]
  const u=unit(...cross(a,n)),v=cross(n,u),far=40
  let poly=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([x,y])=>({p:plus(plus(n.map(k=>k*d),u,x*far),v,y*far),e:-1}))
  planes.forEach((plane,j)=>{
    if(j===i||!poly.length)return
    const next=[]
    poly.forEach((from,k)=>{
      const to=poly[(k+1)%poly.length],x=dot(plane.n,from.p)-plane.d,y=dot(plane.n,to.p)-plane.d
      const cut=()=>lerp3(from.p,to.p,x/(x-y))
      if(x<=1e-7){
        next.push(from)
        if(y>1e-7)next.push({p:cut(),e:j})
      }else if(y<=1e-7)next.push({p:cut(),e:from.e})
    })
    poly=next
  })
  const clean=poly.filter((a,k)=>Math.hypot(...minus(a.p,poly[(k+1)%poly.length].p))>1e-4)
  return clean.length>2?clean:null
}
// Move every side of a flat outline inward.
function inset(poly,n,by){
  const count=poly.length
  const inward=poly.map((a,k)=>unit(...cross(n,minus(poly[(k+1)%count].p,a.p))))
  return poly.map(({p},k)=>{
    const a=inward[(k+count-1)%count],b=inward[k],c=dot(a,b),k1=by/(1+c)
    return plus(plus(p,a,k1),b,k1)
  })
}
const key=p=>p.map(x=>Math.round(x*2000)).join()
// A convex plate with ground edges. `rim` adds a border inside each face whose
// paint is worn, for large plates; `skip` names planes that nobody will see.
export function solid(planes,{bevel=.008,rim=0,skip=[],wear=.9}={}){
  const mesh=new Mesh(),hidden=new Set(skip),corners=new Map(),edges=new Map()
  planes.forEach(({n},i)=>{
    const poly=outline(planes,i)
    if(!poly)return
    const small=Math.min(...poly.map((a,k)=>Math.hypot(...minus(a.p,poly[(k+1)%poly.length].p))))
    const by=Math.min(bevel,small*.45),points=bevel?inset(poly,n,by):poly.map(a=>a.p)
    poly.forEach((a,k)=>{
      const id=key(a.p),m=(k+1)%poly.length
      if(!corners.has(id))corners.set(id,[])
      corners.get(id).push({p:points[k],n})
      if(a.e>=0)edges.set(i+'>'+a.e,[points[k],points[m]])
    })
    if(hidden.has(i))return
    const inner=rim?inset(poly,n,Math.min(rim,small*.3)):points
    const flat=inner.map(p=>corner(p,n,0))
    for(let k=2;k<flat.length;k++)mesh.tri(flat[0],flat[k-1],flat[k])
    if(!rim)return
    const edge=points.map(p=>corner(p,n,wear*.75))
    for(let k=0;k<edge.length;k++){const m=(k+1)%edge.length;mesh.quad(edge[k],edge[m],flat[m],flat[k])}
  })
  if(!bevel)return mesh
  for(const [name,[a,b]] of edges){
    const [i,j]=name.split('>').map(Number),other=edges.get(j+'>'+i)
    if(i>j||!other||hidden.has(i)&&hidden.has(j))continue
    const [c,d]=other,ni=planes[i].n,nj=planes[j].n
    mesh.quad(corner(a,ni,wear),corner(b,ni,wear),corner(c,nj,wear),corner(d,nj,wear))
  }
  for(const list of corners.values()){
    if(list.length<3)continue
    const mean=unit(...list.reduce((s,c)=>plus(s,c.n),[0,0,0])),mid=list.reduce((s,c)=>plus(s,c.p,1/list.length),[0,0,0])
    const u=unit(...cross(Math.abs(mean[1])<.9?[0,1,0]:[1,0,0],mean)),v=cross(mean,u)
    const angle=c=>Math.atan2(dot(minus(c.p,mid),v),dot(minus(c.p,mid),u))
    const ring=list.slice().sort((a,b)=>angle(a)-angle(b)).map(c=>corner(c.p,c.n,wear))
    for(let k=2;k<ring.length;k++)mesh.tri(ring[0],ring[k-1],ring[k])
  }
  return mesh
}
// A box between two corners, and one that leans: its top is moved and shrunk.
export function slab([x0,y0,z0],[x1,y1,z1],options){
  return solid([facing([1,0,0],[x1,0,0]),facing([-1,0,0],[x0,0,0]),facing([0,1,0],[0,y1,0]),facing([0,-1,0],[0,y0,0]),
    facing([0,0,1],[0,0,z1]),facing([0,0,-1],[0,0,z0])],options)
}
export const cube=([x,y,z],[w,h,d],options)=>slab([x-w/2,y-h/2,z-d/2],[x+w/2,y+h/2,z+d/2],options)
// A convex outline [a,b] in the plane across `axis` (0 x, 1 y, 2 z), pulled from
// lo to hi. The outline is given in the order of the other two axes: across x it
// is [z,y], across y it is [x,z], across z it is [x,y].
const place=[(t,a,b)=>[t,b,a],(t,a,b)=>[a,t,b],(t,a,b)=>[a,b,t]]
export function prism(axis,points,lo,hi,options){
  const at=place[axis],cx=points.reduce((s,p)=>s+p[0],0)/points.length,cy=points.reduce((s,p)=>s+p[1],0)/points.length
  const inside=at((lo+hi)/2,cx,cy),end=t=>{const n=[0,0,0];n[axis]=Math.sign(t-(lo+hi)/2);return facing(n,at(t,0,0))}
  const planes=points.map((p,i)=>{
    const q=points[(i+1)%points.length]
    return through(at(lo,...p),at(lo,...q),at(hi,...p),inside)
  })
  return solid([...planes,end(lo),end(hi)],options)
}
// Eight corners, bottom ring then top ring, each in order around. Its faces have
// to be nearly flat.
export function hexa(low,high,options){
  const all=[...low,...high],inside=all.reduce((s,p)=>plus(s,p,1/8),[0,0,0])
  return solid([through(low[0],low[1],low[2],inside),through(high[0],high[1],high[2],inside),
    ...low.map((p,i)=>through(p,low[(i+1)%4],high[i],inside))],options)
}

// Put a mesh that was made around the y axis somewhere, standing on a surface.
export function stand(mesh,p,n,spin=0){
  const y=unit(...n),a=Math.abs(y[1])<.95?[0,1,0]:[0,0,1]
  let x=unit(...cross(a,y)),z=cross(x,y)
  if(spin){
    const c=Math.cos(spin),s=Math.sin(spin),t=x
    x=[0,1,2].map(k=>x[k]*c+z[k]*s)
    z=[0,1,2].map(k=>z[k]*c-t[k]*s)
  }
  return mesh.map(v=>{
    const q=[v[0],v[1],v[2]],m=[v[3],v[4],v[5]]
    for(let k=0;k<3;k++){
      v[k]=p[k]+x[k]*q[0]+y[k]*q[1]+z[k]*q[2]
      v[3+k]=x[k]*m[0]+y[k]*m[1]+z[k]*m[2]
    }
  })
}
export const worn=(mesh,wear)=>mesh.map(v=>{v[7]=wear})
// Turned parts: [radius,height] pairs, sharp edges by repeating a pair.
export const turned=(profile,n=20,wear=.25)=>worn(lathe(profile,n),wear)
// A round plate or post that stands on y=0, with a ground rim.
export function disc(r,h,n=20,bevel=.006){
  const b=Math.min(bevel,h*.45,r*.3)
  return merge(turned([[0,h],[r-b,h]],n,.1),turned([[r-b,h],[r,h-b]],n,.9),turned([[r,h-b],[r,0]],n,.15))
}
export function tubeEnd(r,inner,h,n=20,deep=.02){
  return merge(turned([[inner,h],[r,h]],n,.8),turned([[r,h],[r,0]],n,.2),worn(lathe([[inner,h-deep],[inner,h]],n,{inward:true}),.3))
}
const hex=(r,h)=>{
  const mesh=new Mesh(),at=i=>[Math.sin(TAU*i/6)*r,Math.cos(TAU*i/6)*r]
  const top=Array.from({length:6},(_,i)=>{const [x,z]=at(i);return corner([x*.86,h,z*.86],[0,1,0],.7)})
  for(let k=2;k<6;k++)mesh.tri(top[0],top[k-1],top[k])
  for(let i=0;i<6;i++){
    const [x,z]=at(i),[u,w]=at(i+1),n=unit(x+u,.28*r,z+w)
    mesh.quad(corner([x,0,z],n,.4),corner([u,0,w],n,.4),corner([u*.86,h,w*.86],n,1),corner([x*.86,h,z*.86],n,1))
  }
  return mesh
}
const washer=(r,h)=>worn(lathe([[r*.5,h],[r,0]],8),.5)
export function bolt(p,n,r=.014,h=.011,{ring=false,spin=0}={}){
  return stand(ring?merge(washer(r*1.6,h*.4),hex(r,h).moved(0,h*.35,0)):hex(r,h),p,n,spin+p[0]*9+p[2]*7)
}
// Bolts from a to b, both ends included.
export function bolts(a,b,count,n,r,h,options){
  const out=new Mesh()
  for(let i=0;i<count;i++)out.add(bolt(lerp3(a,b,count>1?i/(count-1):.5),n,r,h,options))
  return out
}
export function boltRing(centre,n,radius,count,r,h,options){
  const out=new Mesh()
  for(let i=0;i<count;i++){
    const t=TAU*i/count,one=hex(r,h).moved(Math.sin(t)*radius,0,Math.cos(t)*radius)
    out.add(options?.ring?merge(one.moved(0,h*.3,0),washer(r*1.6,h*.4).moved(Math.sin(t)*radius,0,Math.cos(t)*radius)):one)
  }
  return stand(out,centre,n)
}
// A bead of weld along a seam. It swells where the welder paused.
export function weld(a,b,n,r=.009,step=.034){
  const along=minus(b,a),length=Math.hypot(...along),count=Math.max(2,Math.round(length/step)),mesh=new Mesh()
  const up=unit(...n),side=unit(...cross(up,along))
  const ring=i=>{
    const t=i/count,k=(i%2?1.18:.82)*(i===0||i===count?.4:1)*r,p=lerp3(a,b,t),lean=i%2?.0:.35
    const way=unit(...along).map(x=>x*lean)
    return [[-1,-.25],[-.62,.62],[.62,.62],[1,-.25]].map(([x,y])=>vertex(plus(plus(p,side,x*k),up,y*k),
      unit(...plus(plus(way,side,x),up,Math.max(.2,y))),0,.12))
  }
  let from=ring(0)
  for(let i=1;i<=count;i++){
    const to=ring(i)
    for(let j=0;j<3;j++)mesh.quad(from[j],to[j],to[j+1],from[j+1])
    from=to
  }
  return mesh
}
export const seam=(points,n,r,step)=>merge(...points.slice(1).map((p,i)=>weld(points[i],p,n,r,step)))

// Frames that follow a path without twisting.
function frames(points,closed){
  const n=points.length,ways=points.map((p,i)=>unit(...minus(points[closed?(i+1)%n:Math.min(n-1,i+1)],points[closed?(i+n-1)%n:Math.max(0,i-1)])))
  let u=unit(...cross(Math.abs(ways[0][1])<.9?[0,1,0]:[1,0,0],ways[0]))
  return ways.map(t=>{
    const k=dot(u,t)
    u=unit(...plus(u,t,-k))
    return [u,cross(t,u)]
  })
}
// A bent bar or hose. `shape(i,angle)` may vary the radius.
export function tube(points,r,n=8,{closed=false,caps=true,shape=null,wear=.35}={}){
  const mesh=new Mesh(),axes=frames(points,closed),count=points.length
  const rings=points.map((p,i)=>Array.from({length:n+1},(_,k)=>{
    const a=TAU*k/n,[u,v]=axes[i],out=plus(u.map(x=>x*Math.cos(a)),v,Math.sin(a)),far=shape?r*shape(i,a):r
    return vertex(plus(p,out,far),out,0,wear)
  }))
  for(let i=0;i<(closed?count:count-1);i++){
    const a=rings[i],b=rings[(i+1)%count]
    for(let k=0;k<n;k++)mesh.quad(a[k],b[k],b[k+1],a[k+1])
  }
  if(caps&&!closed)for(const [at,to] of [[0,1],[count-1,count-2]]){
    const way=unit(...minus(points[at],points[to])),flat=rings[at].slice(0,n).map(v=>vertex(v,way,0,.8))
    for(let k=2;k<n;k++)mesh.tri(flat[0],flat[k-1],flat[k])
  }
  return mesh
}
// Rounds the corners of a path of straight pieces.
export function bent(points,r=.04,n=4){
  const out=[points[0]]
  for(let i=1;i<points.length-1;i++){
    const p=points[i],from=minus(points[i-1],p),to=minus(points[i+1],p)
    const a=Math.min(r,Math.hypot(...from)*.48),b=Math.min(r,Math.hypot(...to)*.48)
    const s=plus(p,unit(...from),a),e=plus(p,unit(...to),b)
    for(let k=0;k<=n;k++){
      const t=k/n
      out.push(lerp3(lerp3(s,p,t),lerp3(p,e,t),t))
    }
  }
  out.push(points.at(-1))
  return out
}
// Even points along a path, for ropes that need rings at regular distances.
export function even(points,step){
  const out=[points[0]]
  let left=step
  for(let i=1;i<points.length;i++){
    let a=points[i-1]
    const b=points[i]
    let l=Math.hypot(...minus(b,a))
    while(l>=left){
      a=lerp3(a,b,left/l)
      out.push(a)
      l-=left
      left=step
    }
    left-=l
  }
  out.push(points.at(-1))
  return out
}
// Wire rope: strands wind around it.
export function rope(points,r=.016,{step=.022,n=9,strands=3,twist=.62}={}){
  const path=even(points,step),mesh=tube(path,r,n,{shape:(i,a)=>1+.17*Math.cos(strands*(a-i*twist))})
  // Normals lean into the grooves, so the strands show in the light.
  return mesh
}
// A hanging line between two points.
export const slack=(a,b,sag,n=10)=>steps(0,1,n).map(t=>{const p=lerp3(a,b,t);p[1]-=sag*4*t*(1-t);return p})

// Sheet metal that has met a wall: dents push it along its normal.
export function dented(mesh,marks){
  return mesh.map(v=>{
    for(const [x,y,z,r,deep] of marks){
      const dx=v[0]-x,dy=v[1]-y,dz=v[2]-z,q=(dx*dx+dy*dy+dz*dz)/(r*r)
      if(q>6)continue
      const k=deep*Math.exp(-q),n=[v[3],v[4],v[5]]
      for(let i=0;i<3;i++){
        v[i]-=n[i]*k
        v[3+i]-=[dx,dy,dz][i]*2*k/(r*r)
      }
      const l=1/Math.hypot(v[3],v[4],v[5])
      for(let i=3;i<6;i++)v[i]*=l
      v[7]=Math.min(1,v[7]+.5*Math.exp(-q*1.5))
    }
  })
}
// Heights for the paint. `low` is where the road is in the frame of the mesh.
export const painted=(mesh,low=0)=>mesh.map(v=>{v[6]=v[1]-low})
export const count=mesh=>mesh.v.length/3
