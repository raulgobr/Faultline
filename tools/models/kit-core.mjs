import {ShapeUtils,Vector2} from 'three'
import {Mesh,block,cross,lathe,rounded,sheet,steps,unit,vertex} from '../../src/game/automotive-mesh.js'

// The tools behind every piece of the kit. A piece is a list of
// [finish, Mesh] pairs in metres, modelled in its own frame: it faces +Z, its
// top is +Y and its width runs along X. place() then puts it where it belongs.
export const TAU=Math.PI*2
export const plus=(a,b,k=1)=>[a[0]+b[0]*k,a[1]+b[1]*k,a[2]+b[2]*k]
export const minus=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]]
export const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2]
export const length=a=>Math.hypot(a[0],a[1],a[2])
export const lerp=(a,b,t)=>a+(b-a)*t
export const between=(a,b,t)=>[lerp(a[0],b[0],t),lerp(a[1],b[1],t),lerp(a[2],b[2],t)]

// The three axes of a piece that faces `out` with its top towards `up`.
export function frame(out=[0,0,1],up){
  const z=unit(...out)
  const hint=up||(Math.abs(z[1])>.95?[0,0,z[1]>0?-1:1]:[0,1,0])
  let x=cross(hint,z)
  if(length(x)<1e-6)x=cross(Math.abs(z[0])<.9?[1,0,0]:[0,1,0],z)
  x=unit(...x)
  return [x,cross(z,x),z]
}

// Apply three column axes and an offset. Turns the winding of mirrored copies.
export function moved(mesh,[x,y,z],at=[0,0,0],scale=[1,1,1]){
  const [a,b,c]=scale
  const out=mesh.map(v=>{
    const p=[v[0]*a,v[1]*b,v[2]*c],n=unit(v[3]/a,v[4]/b,v[5]/c)
    for(let k=0;k<3;k++){
      v[k]=x[k]*p[0]+y[k]*p[1]+z[k]*p[2]+at[k]
      v[3+k]=x[k]*n[0]+y[k]*n[1]+z[k]*n[2]
    }
  })
  if(dot(cross(x,y),z)*a*b*c<0)for(let i=0;i<out.v.length;i+=3)[out.v[i+1],out.v[i+2]]=[out.v[i+2],out.v[i+1]]
  return out
}

const turnAxes=(yaw,pitch,roll)=>{
  const [a,b]=[Math.cos(yaw),Math.sin(yaw)],[c,d]=[Math.cos(pitch),Math.sin(pitch)],[e,f]=[Math.cos(roll),Math.sin(roll)]
  return [[a*e+b*d*f,c*f,-b*e+a*d*f],[-a*f+b*d*e,c*e,b*f+a*d*e],[b*c,-d,a*c]]
}

// place(parts,{at,out|axis,up,yaw,pitch,roll,scale}): first scale, then roll
// about its own front axis, pitch and yaw, then face `out`, then move to `at`.
export function place(parts,{at=[0,0,0],axis,out=axis,up,yaw=0,pitch=0,roll=0,scale=1}={}){
  const [x,y,z]=frame(out,up),k=typeof scale==='number'?[scale,scale,scale]:scale
  const axes=turnAxes(yaw,pitch,roll).map(v=>[0,1,2].map(i=>x[i]*v[0]+y[i]*v[1]+z[i]*v[2]))
  return parts.map(([finish,mesh])=>[finish,moved(mesh,axes,at,k)])
}

// One mesh per finish, so lists stay short.
export function gather(parts){
  const byFinish=new Map()
  for(const [finish,mesh] of parts){
    if(!byFinish.has(finish))byFinish.set(finish,new Mesh())
    byFinish.get(finish).add(mesh)
  }
  return [...byFinish].filter(([,mesh])=>mesh.v.length)
}
// How every piece ends: merged by finish and set in its place.
export const done=(parts,options)=>place(gather(parts),options)

// The other side of the vehicle (axis 0 = x). both() keeps the original too.
export function mirror(parts,axis=0){
  const k=[1,1,1]
  k[axis]=-1
  return parts.map(([finish,mesh])=>[finish,moved(mesh,[[1,0,0],[0,1,0],[0,0,1]],[0,0,0],k)])
}
export const both=(parts,axis=0)=>gather([...parts,...mirror(parts,axis)])

// n copies, `step` metres apart along x, or a vector. centre spreads them
// evenly to both sides of the original.
export function row(parts,n,step,{centre=false}={}){
  const by=typeof step==='number'?[step,0,0]:step,from=centre?-(n-1)/2:0
  return gather(Array.from({length:n},(_,i)=>place(parts,{at:by.map(x=>x*(from+i))})).flat())
}
// n copies turned around the front axis (or [0,1,0]) through the origin.
export function ring(parts,n,{axis=[0,0,1],from=0,to=TAU}={}){
  const step=(to-from)/(to-from>TAU-.001?n:Math.max(1,n-1)),all=[]
  for(let i=0;i<n;i++){
    const angle=from+step*i
    all.push(...place(parts,Math.abs(axis[1])>.5?{yaw:angle}:{roll:angle}))
  }
  return gather(all)
}
// Copies every `step` metres along a path. Points [x,y,z] keep the pieces
// upright with x along the path; [x,y,z,nx,ny,nz] make them face the normal.
export function along(path,parts,step,{ends=true}={}){
  const total=measure(path),n=Math.max(1,Math.round(total/step)),all=[]
  for(let i=ends?0:.5;i<=n;i++){
    const {p,dir,normal}=pointAt(path,total*i/n)
    const out=normal||unit(...cross(dir,[0,1,0]))
    all.push(...place(parts,{at:p,out,up:cross(out,dir)}))
  }
  return gather(all)
}
export const count=parts=>parts.reduce((sum,[,mesh])=>sum+mesh.triangles,0)
export function bounds(parts){
  const all=new Mesh()
  for(const [,mesh] of parts)all.add(mesh)
  return all.bounds()
}

export const measure=path=>path.slice(1).reduce((sum,p,i)=>sum+length(minus(p,path[i])),0)
export function pointAt(path,distance){
  let left=distance
  for(let i=1;i<path.length;i++){
    const d=minus(path[i],path[i-1]),l=length(d)
    if(left<=l+1e-9||i===path.length-1){
      const t=Math.min(1,left/(l||1)),a=path[i-1],b=path[i]
      return {p:between(a,b,t),dir:unit(...d),normal:a.length>5?unit(...between(a.slice(3),b.slice(3),t)):null}
    }
    left-=l
  }
}

// ---- Paths ---------------------------------------------------------------
// Round the inner corners of a polyline with arcs of radius r.
export function bend(points,r=.05,n=4){
  const out=[points[0]]
  for(let i=1;i<points.length-1;i++){
    const a=minus(points[i],points[i-1]),b=minus(points[i+1],points[i]),la=length(a),lb=length(b)
    const d0=unit(...a),d1=unit(...b),angle=Math.acos(Math.min(1,Math.max(-1,dot(d0,d1))))
    if(angle<.02||angle>3.1){out.push(points[i]);continue}
    const cut=Math.min(r*Math.tan(angle/2),la*.49,lb*.49),radius=cut/Math.tan(angle/2)
    const from=plus(points[i],d0,-cut),to=plus(points[i],d1,cut)
    const centre=plus(points[i],unit(...minus(d1,d0)),radius/Math.cos(angle/2))
    const va=minus(from,centre),vb=minus(to,centre)
    for(let k=0;k<=n;k++){
      const t=k/n,p=Math.sin((1-t)*angle)/Math.sin(angle),q=Math.sin(t*angle)/Math.sin(angle)
      out.push([0,1,2].map(j=>centre[j]+va[j]*p+vb[j]*q))
    }
  }
  out.push(points[points.length-1])
  return out
}
// A smooth curve through all points.
export function curve(points,n=6,closed=false){
  const count=points.length,out=[],last=closed?count:count-1
  const at=i=>closed?points[(i+count)%count]:points[Math.min(count-1,Math.max(0,i))]
  for(let i=0;i<last;i++){
    const [a,b,c,d]=[at(i-1),at(i),at(i+1),at(i+2)]
    for(let k=0;k<n;k++){
      const t=k/n,t2=t*t,t3=t2*t
      out.push([0,1,2].map(j=>.5*(2*b[j]+(c[j]-a[j])*t+(2*a[j]-5*b[j]+4*c[j]-d[j])*t2+(3*b[j]-a[j]-3*c[j]+d[j])*t3)))
    }
  }
  if(!closed)out.push(points[count-1])
  return out
}
// A cable that hangs between two points.
export const sag=(a,b,drop=.1,n=10)=>steps(0,1,n).map(t=>{
  const p=between(a,b,t)
  p[1]-=drop*4*t*(1-t)
  return p
})
// A circle or a part of it in the plane of the piece (z = 0).
export const arc=(r,from=0,to=TAU,n=16,[x,y,z]=[0,0,0])=>steps(from,to,n).map(a=>[x+r*Math.cos(a),y+r*Math.sin(a),z])

// ---- Solids --------------------------------------------------------------
// Sharp turns of a lathe profile keep their edge, gentle ones are smooth.
const crisp=profile=>profile.flatMap((p,i)=>{
  const a=profile[i-1],b=profile[i+1]
  if(!a||!b)return [p]
  const turn=Math.atan2(b[1]-p[1],b[0]-p[0])-Math.atan2(p[1]-a[1],p[0]-a[0])
  return Math.abs(Math.atan2(Math.sin(turn),Math.cos(turn)))>.95?[p,p]:[p]
})
// Revolve [radius, height] pairs. spin() stands upright, turn() faces +Z.
export const spin=(profile,n=16,options)=>lathe(crisp(profile),n,options)
export const turn=(profile,n=16,options)=>spin(profile,n,options).turned(0,Math.PI/2)
// A disc or short cylinder from z0 to z1 with a rounded front edge.
export const disc=(r,z0,z1,n=16,bevel=Math.min(r,z1-z0)*.2)=>turn([[r,z0],[r,z1-bevel],[r-bevel,z1],[0,z1]],n)
// The inside of a bowl: seen from the front, deepest in the middle.
export const bowl=(r,depth,n=16,rings=4,z=0)=>turn(
  steps(0,1,rings).map(t=>[r*Math.sin(t*Math.PI/2),z-depth*Math.cos(t*Math.PI/2)]),n,{inward:true})
// A domed cover over a circle.
export const dome=(r,height,n=16,rings=4,z=0)=>turn(
  steps(0,1,rings).map(t=>[r*Math.cos(t*Math.PI/2),z+height*Math.sin(t*Math.PI/2)]),n)
export const ball=(r,n=12,rings=6)=>spin(steps(-Math.PI/2,Math.PI/2,rings).map(a=>[r*Math.max(0,Math.cos(a)),r*Math.sin(a)]),n)

const signed=loop=>loop.reduce((sum,p,i)=>{
  const q=loop[(i+1)%loop.length]
  return sum+p[0]*q[1]-q[0]*p[1]
},0)
// The way inwards at each corner of a loop.
function mitres(loop){
  const n=loop.length,edge=loop.map((p,i)=>{
    const q=loop[(i+1)%n],l=Math.hypot(q[0]-p[0],q[1]-p[1])||1
    return [(q[1]-p[1])/l,(p[0]-q[0])/l]
  })
  return loop.map((p,i)=>{
    const a=edge[(i+n-1)%n],b=edge[i],d=a[0]*b[0]+a[1]*b[1],k=1/Math.max(.35,1+d)
    return {a,b,d,m:[(a[0]+b[0])*k,(a[1]+b[1])*k]}
  })
}
// A bevel wider than a small corner radius or half a thin frame would fold the
// front face over itself, so it shrinks until everything fits.
function fitting(loops,bevel){
  const all=loops.map(mitres)
  const folds=b=>loops.some((loop,k)=>loop.some((p,i)=>{
    const j=(i+1)%loop.length,x=loop[j][0]-p[0],y=loop[j][1]-p[1],m=all[k][i].m,q=all[k][j].m
    return x*(x-(q[0]-m[0])*b)+y*(y-(q[1]-m[1])*b)<(x*x+y*y)*.02
  }))
  let b=bevel
  for(const hole of loops.slice(1))for(const p of hole)loops[0].forEach((a,i)=>{
    const c=loops[0][(i+1)%loops[0].length],x=c[0]-a[0],y=c[1]-a[1],t=Math.min(1,Math.max(0,((p[0]-a[0])*x+(p[1]-a[1])*y)/(x*x+y*y||1)))
    b=Math.min(b,.45*Math.hypot(a[0]+x*t-p[0],a[1]+y*t-p[1]))
  })
  for(let i=0;i<12&&b&&folds(b);i++)b*=.7
  return b
}
function rim(mesh,loop,z0,z1,bevel,crease){
  const n=loop.length,corner=mitres(loop).map(({a,b,d,m},i)=>{
    const soft=d>Math.cos(crease)&&unit(m[0],m[1],0),p=loop[i]
    return {before:soft||[...a,0],after:soft||[...b,0],front:[p[0]-m[0]*bevel,p[1]-m[1]*bevel]}
  })
  let run=0
  for(let i=0;i<n;i++){
    const j=(i+1)%n,p=loop[i],q=loop[j],na=corner[i].after,nb=corner[j].before,l=Math.hypot(q[0]-p[0],q[1]-p[1])
    if(l<1e-9)continue
    const a=vertex([...p,z0],na,run,z0),b=vertex([...q,z0],nb,run+l,z0)
    const c=vertex([...q,z1-bevel],nb,run+l,z1),d=vertex([...p,z1-bevel],na,run,z1)
    mesh.quad(a,b,c,d)
    if(bevel)mesh.quad(d,c,vertex([...corner[j].front,z1],[0,0,1],...corner[j].front),vertex([...corner[i].front,z1],[0,0,1],...corner[i].front))
    run+=l
  }
  return corner.map(c=>c.front)
}
function lid(mesh,[outline,...holes],z,side){
  const flat=[outline,...holes].flat()
  const as=loop=>loop.map(([x,y])=>new Vector2(x,y))
  for(const tri of ShapeUtils.triangulateShape(as(outline),holes.map(as)))
    mesh.tri(...tri.map(i=>vertex([...flat[i],z],[0,0,side],...flat[i])))
}
// Extrude an outline [x,y] (any simple polygon, also with holes) from z0 to
// z1. The front edge is rounded off by `bevel`; back closes the rear.
export function plate(outline,{z0=0,z1=.01,bevel=0,holes=[],back=false,crease=.75}={}){
  const mesh=new Mesh(),turned=(loop,sign)=>signed(loop)*sign<0?loop.slice().reverse():loop
  const loops=[turned(outline,1),...holes.map(h=>turned(h,-1))],edge=fitting(loops,bevel)
  lid(mesh,loops.map(loop=>rim(mesh,loop,z0,z1,edge,crease)),z1,1)
  if(back)lid(mesh,loops,z0,-1)
  return mesh
}
// The opposite of plate(): a sunk tray. Walls face inwards, the floor lies `depth` behind z.
export function well(outline,{z=0,depth=.03,floor=true,crease=.75}={}){
  const mesh=new Mesh(),loop=signed(outline)>0?outline:outline.slice().reverse()
  rim(mesh,loop.slice().reverse(),z-depth,z,0,crease)
  if(floor)lid(mesh,[loop],z-depth,1)
  return mesh
}
// Glass or a mirror set into a frame, flat at z, with a convex outline. Its
// middle has corners of its own, `inset` or more from the frame: the ones at
// the frame lie in baked shade and would darken all of it.
export function pane(outline,{z=0,inset=.05}={}){
  const mesh=new Mesh(),loop=signed(outline)>0?outline:outline.slice().reverse(),n=loop.length
  const mid=[0,1].map(k=>loop.reduce((sum,p)=>sum+p[k],0)/n)
  const near=Math.min(...loop.map((p,i)=>{
    const q=loop[(i+1)%n],x=q[0]-p[0],y=q[1]-p[1],l=Math.hypot(x,y)
    return l>1e-9?((mid[1]-p[1])*x-(mid[0]-p[0])*y)/l:Infinity
  }))
  const k=Math.max(.3,1-inset/near),inner=loop.map(p=>p.map((c,axis)=>mid[axis]+(c-mid[axis])*k))
  const at=p=>vertex([...p,z],[0,0,1],...p)
  loop.forEach((p,i)=>{
    const j=(i+1)%n
    mesh.quad(at(p),at(loop[j]),at(inner[j]),at(inner[i]))
  })
  lid(mesh,[inner],z,1)
  return mesh
}
// A frame: outline `a` with the opening `b`, z0 to z1.
export const border=(a,b,options)=>plate(a,{...options,holes:[b]})
export const rect=(w,h,r=0,n=3,x=0,y=0)=>{
  const box=[[x-w/2,y-h/2],[x+w/2,y-h/2],[x+w/2,y+h/2],[x-w/2,y+h/2]]
  return r?rounded(box,r,n):box
}
export const circle=(r,n=12,x=0,y=0,from=0)=>Array.from({length:n},(_,i)=>[x+r*Math.cos(from+TAU*i/n),y+r*Math.sin(from+TAU*i/n)])
// Superellipse: e = 1 is an ellipse, small e a rounded rectangle.
const power=(t,e)=>Math.sign(t)*Math.abs(t)**e
export const oval=(w,h=w,e=1,n=20,x=0,y=0)=>Array.from({length:n},(_,i)=>[
  x+w*.5*power(Math.cos(TAU*(i+.5)/n),e),y+h*.5*power(Math.sin(TAU*(i+.5)/n),e)])
// A moulded housing: closed at the back (z=-d), open mouth w x h at z=0. e as in oval(), p > 2 = boxier depth.
export const cup=(w,h,d,{e=.55,p=2.6,n=20,rings=5,inward=false}={})=>sheet(steps(0,TAU,n),steps(.02,Math.PI/2,rings),(u,v)=>{
  const s=power(Math.sin(v),2/p)
  return [w*.5*s*power(Math.cos(u),e),h*.5*s*power(Math.sin(u),e),-d*power(Math.cos(v),2/p)]
},{h:.01,k:.01,flip:inward})
// A box whose edges catch the light: block() given by its size and centre.
export const box=(w,h,d,at=[0,0,0],bevel=Math.min(w,h,d)*.15)=>block(at,[w,h,d],bevel)

// A tube along any path of [x,y,z]. r is a number, or a function of 0 to 1.
// caps: true = flat ends, 'round' = domed ends, false = open. flat squeezes
// the section along `normal`, the direction it starts with (straps, bands).
export function tubeMesh(path,r=.01,{n=8,closed=false,caps=true,flat=1,normal:start}={}){
  const mesh=new Mesh(),last=path.length-1,size=typeof r==='function'?r:()=>r
  let normal=start||null,run=0
  const rings=path.map((p,i)=>{
    const a=path[closed?(i+last)%(last+1):Math.max(0,i-1)],b=path[closed?(i+1)%(last+1):Math.min(last,i+1)]
    const dir=unit(...minus(b,a))
    if(!normal)normal=Math.abs(dir[1])<.9?[0,1,0]:[1,0,0]
    normal=unit(...plus(normal,dir,-dot(normal,dir)))
    const side=cross(dir,normal),radius=size(i/(last||1))
    if(i)run+=length(minus(p,path[i-1]))
    const ring=Array.from({length:n+1},(_,k)=>{
      const angle=TAU*k/n,c=Math.cos(angle),s=Math.sin(angle)
      const at=[0,1,2].map(j=>p[j]+(normal[j]*c*flat+side[j]*s)*radius)
      return vertex(at,unit(...[0,1,2].map(j=>normal[j]*c/flat+side[j]*s)),k/n,run)
    })
    return {ring,p,dir,radius}
  })
  for(let i=0;i<(closed?last+1:last);i++){
    const a=rings[i].ring,b=rings[(i+1)%(last+1)].ring
    for(let k=0;k<n;k++)mesh.quad(a[k],b[k],b[k+1],a[k+1])
  }
  if(caps&&!closed)for(const [end,sign] of [[rings[0],-1],[rings[last],1]])cap(mesh,end,sign,caps==='round')
  return mesh
}
function cap(mesh,{ring,p,dir,radius},sign,isRound){
  const out=dir.map(x=>x*sign)
  if(isRound){
    const tip=vertex(plus(p,out,radius*.8),out,.5,.5)
    const mid=ring.map(v=>vertex(plus(between(p,v,.72),out,radius*.5),unit(...plus(out,[v[3],v[4],v[5]]))))
    for(let k=0;k<ring.length-1;k++){
      mesh.quad(ring[k],ring[k+1],mid[k+1],mid[k])
      mesh.tri(mid[k],mid[k+1],tip)
    }
    return
  }
  const middle=vertex(p,out,.5,.5),edge=ring.map(v=>vertex(v,out,v[6],v[7]))
  for(let k=0;k<ring.length-1;k++)mesh.tri(edge[k],edge[k+1],middle)
}
// Straight round bar between two points.
export const bar=(a,b,r=.01,n=8,caps=true)=>tubeMesh([a,b],r,{n,caps})
