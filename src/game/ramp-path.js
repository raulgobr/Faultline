// Ways of the vehicles on the apron. A way is laid once, when somebody sets off: a chain
// of points with round corners, sampled at equal steps, so that finding a place on it
// later costs two reads and no search.
const STEP=.5
// `points` are [x,z] or [x,z,radius of the corner], in world metres.
export function layWay(points,radius=5){
  const line=[points[0]]
  for(let i=1;i<points.length-1;i++)round(line,points[i-1],points[i],points[i+1],points[i][2]??radius)
  line.push(points.at(-1))
  return sample(line)
}
function round(line,[ax,az],[x,z],[bx,bz],radius){
  let ux=ax-x,uz=az-z,vx=bx-x,vz=bz-z
  const a=Math.hypot(ux,uz),b=Math.hypot(vx,vz)
  if(a<1e-6||b<1e-6)return
  ux/=a;uz/=a;vx/=b;vz/=b
  const turn=Math.acos(Math.max(-1,Math.min(1,ux*vx+uz*vz))),half=turn/2
  // Nothing to round where the way goes straight on, or right back.
  if(Math.PI-turn<.01||turn<.01){line.push([x,z]);return}
  // Half of each side at most, or two corners would overlap.
  const cut=Math.min(radius/Math.tan(half),a*.5,b*.5),r=cut*Math.tan(half)
  const mx=ux+vx,mz=uz+vz,m=Math.hypot(mx,mz),reach=r/Math.sin(half),cx=x+mx/m*reach,cz=z+mz/m*reach
  const from=Math.atan2(z+uz*cut-cz,x+ux*cut-cx)
  let sweep=Math.atan2(z+vz*cut-cz,x+vx*cut-cx)-from
  sweep=Math.atan2(Math.sin(sweep),Math.cos(sweep))
  const n=Math.max(2,Math.ceil(Math.abs(sweep)*r/.7))
  for(let i=0;i<=n;i++){const t=from+sweep*i/n;line.push([cx+Math.cos(t)*r,cz+Math.sin(t)*r])}
}
function sample(line){
  let long=0
  const at=[0]
  for(let i=1;i<line.length;i++)at.push(long+=Math.hypot(line[i][0]-line[i-1][0],line[i][1]-line[i-1][1]))
  const n=Math.max(1,Math.ceil(long/STEP)),x=new Float32Array(n+1),z=new Float32Array(n+1)
  for(let i=0,k=1;i<=n;i++){
    const s=long*i/n
    while(k<line.length-1&&at[k]<s)k++
    const span=at[k]-at[k-1]||1,t=Math.max(0,Math.min(1,(s-at[k-1])/span))
    x[i]=line[k-1][0]+(line[k][0]-line[k-1][0])*t
    z[i]=line[k-1][1]+(line[k][1]-line[k-1][1])*t
  }
  return {x,z,n,long}
}
// The place `s` metres from the start. Beyond its ends a way goes straight on.
export function onWay(way,s,out){
  const {x,z,n,long}=way,t=long?s/long*n:0,i=Math.max(0,Math.min(n-1,Math.floor(t))),f=t-i
  out.x=x[i]+(x[i+1]-x[i])*f
  out.z=z[i]+(z[i+1]-z[i])*f
  return out
}
// How sharply the way bends around `s`, in radians per metre.
const p0={x:0,z:0},p1={x:0,z:0},p2={x:0,z:0}
export function bendAt(way,s,reach=2){
  onWay(way,s-reach,p0);onWay(way,s,p1);onWay(way,s+reach,p2)
  const a=Math.atan2(p1.x-p0.x,p1.z-p0.z),b=Math.atan2(p2.x-p1.x,p2.z-p1.z)
  return Math.atan2(Math.sin(b-a),Math.cos(b-a))/reach
}
// Distance along the way to its point next to (x,z).
export function nearestOn(way,x,z){
  let best=0,least=Infinity
  for(let i=0;i<=way.n;i++){
    const d=(way.x[i]-x)**2+(way.z[i]-z)**2
    if(d<least){least=d;best=i}
  }
  return {s:best/way.n*way.long,d:Math.sqrt(least)}
}
