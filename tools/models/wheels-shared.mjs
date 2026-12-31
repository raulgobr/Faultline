import {Mesh,vertex,unit,lathe,cut,block} from '../../src/game/automotive-mesh.js'

// Small pieces that every wheel is made of. All of it is modelled around the
// y axis with the street side up (+y): angles run from +z towards +x.
export const TAU=Math.PI*2
export const polar=(r,a)=>[r*Math.sin(a),r*Math.cos(a)]
export const along=(n,make)=>Array.from({length:n},(_,i)=>make(i))

// Slopes of a profile of [radius, height] rows. Repeat a row to fold an edge.
export function sloped(rows){
  const same=(a,b)=>a&&b&&a[0]===b[0]&&a[1]===b[1]
  return rows.map((p,j)=>{
    const a=rows[j-1]&&!same(p,rows[j-1])?rows[j-1]:p,b=rows[j+1]&&!same(p,rows[j+1])?rows[j+1]:p
    const [nr,ny]=unit(b[1]-a[1],a[0]-b[0],0)
    return [...p,nr,ny]
  })
}
// A ring of n separate pieces around the axle. Every piece covers the share
// 1-gap of its pitch, so that what lies underneath shows between them.
export function pieces(n,rows,{gap=0,phase=0,lean=()=>0,wide=1}={}){
  const mesh=new Mesh(),step=TAU/n
  const edge=turn=>rows.map(([r,y,nr,ny])=>{
    const a=turn+lean(y,r),s=Math.sin(a),c=Math.cos(a)
    return vertex([r*s,y,r*c],[nr*s,ny,nr*c],turn/TAU,y/wide+.5)
  })
  for(let i=0;i<n;i++){
    const a=edge((i+phase+gap/2)*step),b=edge((i+phase+1-gap/2)*step)
    for(let j=0;j<rows.length-1;j++){
      if(rows[j][0]===rows[j+1][0]&&rows[j][1]===rows[j+1][1])continue
      mesh.quad(a[j],b[j],b[j+1],a[j+1])
    }
  }
  return mesh
}
// The two flanks of such a piece, between its top rows and the rows below.
export function flanks(n,top,floor,{gap=0,phase=0,lean=()=>0}={}){
  const mesh=new Mesh(),step=TAU/n
  for(let i=0;i<n;i++)for(const s of [-1,1]){
    const turn=(i+phase+(s<0?gap/2:1-gap/2))*step
    const line=rows=>rows.map(([r,y])=>{
      const a=turn+lean(y,r)
      return vertex([r*Math.sin(a),y,r*Math.cos(a)],[s*Math.cos(a),0,-s*Math.sin(a)])
    })
    const a=line(top),b=line(floor)
    for(let j=0;j<a.length-1;j++)mesh.quad(a[j],a[j+1],b[j+1],b[j])
  }
  return mesh
}

const area=points=>points.reduce((sum,p,i)=>{
  const q=points[(i+1)%points.length]
  return sum+p[0]*q[1]-q[0]*p[1]
},0)
export const ccw=points=>area(points)>0?points:points.slice().reverse()
// A closed outline from corners [point, radius]. A radius of 0 keeps the point.
export function outline(corners,n=2){
  const out=[],count=corners.length
  corners.forEach(([p,r],i)=>{
    if(!r){out.push(p);return}
    const reach=([q])=>{
      const l=Math.hypot(q[0]-p[0],q[1]-p[1]),d=Math.min(r,l*.48)/l
      return [p[0]+(q[0]-p[0])*d,p[1]+(q[1]-p[1])*d]
    }
    const a=reach(corners[(i+count-1)%count]),b=reach(corners[(i+1)%count])
    for(let k=0;k<=n;k++){
      const t=k/n,s=1-t
      out.push([s*s*a[0]+2*s*t*p[0]+t*t*b[0],s*s*a[1]+2*s*t*p[1]+t*t*b[1]])
    }
  })
  return ccw(out)
}
// The same outline drawn in by d metres.
export function shrunk(points,d){
  const n=points.length
  return points.map((p,i)=>{
    const a=points[(i+n-1)%n],b=points[(i+1)%n]
    const u=unit(p[1]-a[1],a[0]-p[0],0),w=unit(b[1]-p[1],p[0]-b[0],0),m=unit(u[0]+w[0],u[1]+w[1],0)
    const k=d/Math.max(.45,m[0]*u[0]+m[1]*u[1])
    return [p[0]-m[0]*k,p[1]-m[1]*k,-m[0],-m[1]]
  })
}
// The opening between two spokes with parallel flanks: spokes at the turns a
// and b, w and v metres wide, open from r0 to r1.
export function gate(a,b,w,v,r0,r1,{inner=.006,outer=.012,n=2,arc=1}={}){
  const left=r=>a+Math.asin(Math.min(1,w/2/r)),right=r=>b-Math.asin(Math.min(1,v/2/r))
  let r=r0
  while(left(r)>right(r)-.004/r&&r<r1)r+=.001
  const far=along(arc,k=>[polar(r1,left(r1)+(right(r1)-left(r1))*(k+1)/(arc+1)),0])
  return outline([[polar(r,left(r)),inner],[polar(r1,left(r1)),outer],...far,[polar(r1,right(r1)),outer],[polar(r,right(r)),inner]],n)
}
export const circle=(r,a,size,n=8)=>{
  const [x,z]=polar(r,a)
  return along(n,i=>[x+size*Math.cos(TAU*(i+.5)/n),z+size*Math.sin(TAU*(i+.5)/n)])
}

// A dished disc from r1 in to r0 with openings. height(r) is its surface, rows the
// number of its rings or their radii.
export function dished(r1,r0,height,openings,{n=20,rows=1}={}){
  const line=Array.isArray(rows)?rows.map(r=>[r,0]):along(rows+1,i=>[r1+(r0-r1)*i/rows,0])
  let mesh=lathe(line,n).map(v=>{v[8]=v[0];v[9]=v[2]})
  for(const o of openings)mesh=cut(mesh,o)[1]
  return mesh.map(v=>lift(v,height))
}
export function lift(v,height){
  const r=Math.hypot(v[0],v[2])||1e-6,h=.002,d=(height(r+h)-height(r-h))/(2*h),n=unit(-d*v[0]/r,1,-d*v[2]/r)
  v[1]=height(r)
  v[3]=n[0];v[4]=n[1];v[5]=n[2]
}
// A band between two outlines of the same length, seen from inside the opening.
function hem(top,low,high,deep,tilt){
  const mesh=new Mesh(),n=top.length,at=(p,y)=>vertex([p[0],y(p),p[1]],[p[2]*(1-tilt),tilt,p[3]*(1-tilt)])
  const a=top.map(p=>at(p,high)),b=low.map(p=>at(p,deep))
  for(let i=0;i<n;i++)mesh.quad(a[i],a[(i+1)%n],b[(i+1)%n],b[i])
  return mesh
}
// What the edge of an opening shows: a bevel, then the wall that goes `deep`.
export const bevels=(points,height,bevel=.0022)=>{
  const y=p=>height(Math.hypot(p[0],p[1]))
  return hem(shrunk(points,0),shrunk(points,bevel),y,p=>y(p)-bevel,.6)
}
export const walls=(points,height,deep,{bevel=.0022,draft=.004}={})=>{
  const y=p=>height(Math.hypot(p[0],p[1]))
  return hem(shrunk(points,bevel),shrunk(points,bevel+draft),p=>y(p)-bevel,p=>y(p)-deep,.1)
}
// The bottom of an opening, level or at the height that y gives for a point.
export function floor(points,y){
  const mesh=new Mesh(),v=points.map(p=>vertex([p[0],typeof y==='function'?y(Math.hypot(p[0],p[1])):y,p[1]],[0,1,0]))
  for(let i=2;i<v.length;i++)mesh.tri(v[0],v[i-1],v[i])
  return mesh
}

// Turned pieces that stand off the axle, such as nuts and studs.
export const stud=(r,a,profile,n=6)=>{
  const [x,z]=polar(r,a)
  return lathe(profile,n).moved(x,0,z)
}
// A wheel nut: flange, six flats, and a closed cone or an open end with its stud.
export const nut=(r,a,y,size,tall=size*1.5,n=6)=>stud(r,a,[[size*1.18,y],[size*1.18,y+tall*.14],[size,y+tall*.2],[size,y+tall*.2],[size,y+tall*.72],[size*.72,y+tall],[0,y+tall*1.04]],n)
// The top of a nut that sits in a pocket.
export const nutTop=(y,r,h)=>[[r,y],[r,y+h*.74],[r*.7,y+h],[0,y+h*1.03]]
// A flat box that lies on the wheel: size is [across the radius, up, along the turn].
export const lug=(r,a,y,[w,h,d],bevel=.002)=>block([0,y,r],[d,h,w],bevel).turned(1,a)

// Into the frame of the parts: faces turn around x with the street at +x, tyres
// and hubs lie around y with the street at -y.
export const asFace=mesh=>mesh.turned(2,-Math.PI/2)
export const asHub=mesh=>mesh.turned(0,Math.PI)
export const laid=(parts,how)=>parts.map(([finish,mesh])=>[finish,how(mesh)])
