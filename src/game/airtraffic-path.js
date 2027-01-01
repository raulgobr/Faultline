import {clamp} from './common.js'

// The way of an aeroplane over the ground: straight lines with rounded corners, as a
// list of samples with a direction. The same kind of way serves on the taxiways and in
// the air, only the corners are larger there. Whoever follows it asks `at` with the
// metres that he has come and gets a place, a yaw and how sharply it turns.
const SHARE=.68          // how far the handles of a curve reach towards its corner
const SIDEWAYS=1.05      // m/s² that passengers feel in a turn on the ground
const FINE=.055          // radians between two samples of a curve
export const yawOf=(dx,dz)=>Math.atan2(-dx,-dz)
export const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a))

// `points`: {x,z,t,air}. `t` is how many metres before and after the corner its curve
// begins and ends. Two corners share the line between them. `marks` tells for every
// point where its curve begins and ends along the way.
export function makePath(points){
  const n=points.length,legs=[]
  for(let i=1;i<n;i++){
    const dx=points[i].x-points[i-1].x,dz=points[i].z-points[i-1].z,long=Math.hypot(dx,dz)
    legs.push({x:dx/long,z:dz/long,long})
  }
  const cut=points.map((p,i)=>i&&i<n-1?Math.min(p.t??30,legs[i-1].long,legs[i].long):0)
  for(let i=1;i<n;i++){
    const both=cut[i-1]+cut[i],room=legs[i-1].long
    if(both>room){cut[i-1]*=room/both;cut[i]*=room/both}
  }
  const path={x:[],z:[],yaw:[],s:[],bends:[],marks:[],long:0}
  let yaw=yawOf(legs[0].x,legs[0].z)
  const put=(x,z,dx,dz)=>{
    const k=path.x.length
    yaw+=wrap(yawOf(dx,dz)-yaw)
    if(k){
      const step=Math.hypot(x-path.x[k-1],z-path.z[k-1])
      if(step<1e-3){path.yaw[k-1]=yaw;return}
      path.long+=step
    }
    path.x.push(x);path.z.push(z);path.yaw.push(yaw);path.s.push(path.long)
  }
  put(points[0].x,points[0].z,legs[0].x,legs[0].z)
  path.marks.push({from:0,to:0,t:0})
  for(let i=1;i<n-1;i++){
    const p=points[i],a=legs[i-1],b=legs[i],t=cut[i],turn=Math.abs(wrap(yawOf(b.x,b.z)-yawOf(a.x,a.z)))
    if(t<.5||turn<.01){put(p.x,p.z,b.x,b.z);path.marks.push({from:path.long,to:path.long,t:0});continue}
    const x0=p.x-a.x*t,z0=p.z-a.z*t,x3=p.x+b.x*t,z3=p.z+b.z*t,x1=x0+a.x*t*SHARE,z1=z0+a.z*t*SHARE,x2=x3-b.x*t*SHARE,z2=z3-b.z*t*SHARE
    put(x0,z0,a.x,a.z)
    const from=path.long,count=clamp(Math.ceil(turn/FINE),3,40),first=path.yaw.length-1
    for(let k=1;k<=count;k++){
      const u=k/count,v=1-u,c0=v*v*v,c1=3*v*v*u,c2=3*v*u*u,c3=u*u*u
      const dx=3*(v*v*(x1-x0)+2*v*u*(x2-x1)+u*u*(x3-x2)),dz=3*(v*v*(z1-z0)+2*v*u*(z2-z1)+u*u*(z3-z2))
      put(c0*x0+c1*x1+c2*x2+c3*x3,c0*z0+c1*z1+c2*z2+c3*z3,dx,dz)
    }
    let sharp=0
    for(let k=first+1;k<path.yaw.length;k++)sharp=Math.max(sharp,Math.abs(path.yaw[k]-path.yaw[k-1])/(path.s[k]-path.s[k-1]))
    path.marks.push({from,to:path.long,t})
    if(!p.air)path.bends.push({from,to:path.long,v:Math.sqrt(SIDEWAYS/Math.max(sharp,1e-4))})
  }
  const last=legs[n-2]
  put(points[n-1].x,points[n-1].z,last.x,last.z)
  path.marks.push({from:path.long,to:path.long,t:0})
  return path
}

// Place and direction `s` metres along the way. `o.k` remembers the last sample.
export function follow(path,s,o){
  const {s:list}=path,last=list.length-2
  let k=o.k??0
  if(k>last||list[k]>s)k=0
  while(k<last&&list[k+1]<=s)k++
  o.k=k
  const long=list[k+1]-list[k],u=(s-list[k])/long,turn=path.yaw[k+1]-path.yaw[k],inside=clamp(u,0,1)
  o.x=path.x[k]+(path.x[k+1]-path.x[k])*u
  o.z=path.z[k]+(path.z[k+1]-path.z[k])*u
  o.yaw=path.yaw[k]+turn*inside
  o.bend=turn/long
  return o
}

// The fastest that anybody may be at `s` who brakes with `b` for the next corners.
export function paceAt(path,s,b,most){
  let v=most
  for(let i=0;i<path.bends.length;i++){
    const c=path.bends[i]
    if(c.to<=s)continue
    const way=c.from-s
    if(way>most*most/(2*b))break
    v=Math.min(v,way>0?Math.sqrt(c.v*c.v+2*b*way):c.v)
  }
  return v
}
