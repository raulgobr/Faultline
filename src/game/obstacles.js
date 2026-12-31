import {arcPose} from './road-course.js'
import {clearance} from './traffic-grid.js'

// How far a driver can go before the car touches debris, a wreck or the edge
// of a crater.

// A fallen lamp post lies in a box that is mostly empty road. Cut the post
// itself with the strip of road that this car needs, and find its near end.
function postAhead(h,along,side,fx,fz,wide,half){
  const ua=h.ux*fx+h.uz*fz,us=h.uz*fx-h.ux*fz
  let from=-h.reach,to=h.reach
  if(Math.abs(us)>1e-4){
    const p=(-wide-side)/us,q=(wide-side)/us
    from=Math.max(from,Math.min(p,q))
    to=Math.min(to,Math.max(p,q))
  }else if(Math.abs(side)>wide)return Infinity
  if(from>to||along+Math.max(ua*from,ua*to)+h.thick<-half)return Infinity
  return along+Math.min(ua*from,ua*to)-h.thick-half
}

// Straight on, measured from the front bumper. Negative means contact.
export function obstruction(car,hazards,fx,fz){
  const half=car.s.z*.5,x=Math.abs(fx),z=Math.abs(fz)
  let obstacle=Infinity
  for(let i=0;i<hazards.length;i++){
    const h=hazards[i]
    if(h.bottom>car.s.y)continue
    const dx=h.p.x-car.p.x,dz=h.p.z-car.p.z
    if(Math.abs(dz*fx-dx*fz)>car.s.x*.5+z*h.rx+x*h.rz+(h.gap??clearance))continue
    const along=dx*fx+dz*fz
    let length=x*h.rx+z*h.rz
    if(h.radius){
      // The rear bumper may overhang a fresh cut while both axles
      // remain supported. Let a car heading away finish clearing it.
      if(along<0)continue
      const side=Math.max(0,Math.abs(dz*fx-dx*fz)-car.s.x*.5-clearance)
      if(side>=h.radius)continue
      length=Math.sqrt(h.radius*h.radius-side*side)
    }
    if(along+length<-half)continue
    obstacle=Math.min(obstacle,h.reach?postAhead(h,along,dz*fx-dx*fz,fx,fz,car.s.x*.5+h.thick+clearance,half):along-half-length)
  }
  return obstacle
}

function touches(h,{x,z,fx,fz},wide,half){
  const dx=h.p.x-x,dz=h.p.z-z,along=dx*fx+dz*fz,side=dz*fx-dx*fz
  if(h.radius){
    const a=Math.max(0,Math.abs(along)-half),s=Math.max(0,Math.abs(side)-wide)
    return along>0&&a*a+s*s<h.radius*h.radius
  }
  const ax=Math.abs(fx),az=Math.abs(fz)
  if(Math.abs(along)>=half+ax*h.rx+az*h.rz||Math.abs(side)>=wide+az*h.rx+ax*h.rz||
    Math.abs(dx)>=h.rx+ax*half+az*wide||Math.abs(dz)>=h.rz+az*half+ax*wide)return false
  return !h.reach||postAhead(h,along,side,fx,fz,wide+h.thick,half)<0
}

// Along a turn the road bends away from what lies straight ahead. Follow the
// arc from `from` for `reach` metres and return the free part of it.
const near=[],step=.8
export function arcRoom(car,turn,grid,from,reach){
  const wide=car.s.x*.5+.1,half=car.s.z*.5
  near.length=0
  const start=arcPose(car,turn,from)
  for(const street of [car.street,turn.street])for(const h of grid.streets[street]){
    if(h.owner===car||h.bottom>car.s.y)continue
    const dx=h.p.x-start.x,dz=h.p.z-start.z
    if(Math.abs(dx)>h.rx+24||Math.abs(dz)>h.rz+24)continue
    if(!touches(h,start,wide,half))near.push(h)
    // What the car already touches with its tail does not hold it back.
    else if(dx*start.fx+dz*start.fz>half*.4)return 0
  }
  if(!near.length)return Infinity
  const blocked=d=>{
    const at=arcPose(car,turn,from+d)
    return near.some(h=>touches(h,at,wide,half))
  }
  for(let free=0;free<reach;free+=step){
    if(!blocked(free+step))continue
    let lo=free,hi=free+step
    for(let i=0;i<3;i++){
      const m=(lo+hi)*.5
      if(blocked(m))hi=m
      else lo=m
    }
    return lo
  }
  return Infinity
}
