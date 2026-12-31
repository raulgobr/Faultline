import {EDGE,PITCH,UP,clamp,quat,seeded,vec} from './common.js'
import {end} from './harbor.js'
import {axleLost,crossingRoom,follow,laneOffset} from './road-course.js'
import {playerRoom} from './player-traffic.js'

// Each ferry road has one continuous passenger loop. Both aprons have
// enough width for a compact car to turn, but not a fuel truck. The inner
// turn clears the waterfront intersection, the outer one clears the quay.
const near=EDGE+2.6,far=end+5.1,radius=5.1,taper=22
const span=far-near,leg=span+Math.PI*radius,length=2*leg
const braking=4.75,turnSpeed=4.32
const sample={},future={},wheel=vec(),bank=quat(),X=vec(1),Z=vec(0,0,1)
// Whoever makes room for a siren leaves the middle of the lane for a while.
const laneOf=car=>car.quayLane+(car.sway||0)

// Distance follows the street on straights and arc length around the
// semicircles. Each approach fans out to the turning radius with a smooth
// tangent. Mirroring both world axes preserves right-hand traffic.
function course(loop,s,lane,out){
  if(s>=length)s-=length
  const second=s>=leg,t=second?s-leg:s
  const heading=second?-loop.sign:loop.sign
  if(t>span){
    const angle=(t-span)/radius,sin=Math.sin(angle),cos=Math.cos(angle)
    out.x=loop.sign*(second?near:far)+heading*radius*sin
    out.z=loop.z+heading*radius*cos
    out.fx=heading*cos
    out.fz=-heading*sin
    out.curve=1/radius
    out.rate=1
    out.approach=0
    return
  }
  const d=Math.min(t,span-t)
  let width=lane,slope=0,curve=0
  if(d<taper){
    const w=Math.PI/taper,a=w*d,h=(radius-lane)*.5
    width+=h*(1+Math.cos(a))
    slope=(t<taper?-1:1)*h*w*Math.sin(a)
    curve=h*w*w*Math.cos(a)/(1+slope*slope)**1.5
  }
  out.rate=1/Math.sqrt(1+slope*slope)
  out.x=loop.sign*(second?far-t:near+t)
  out.z=loop.z+heading*width
  out.fx=heading*out.rate
  out.fz=heading*slope*out.rate
  out.curve=curve
  out.approach=span-t
}

function road(loop,x,z){
  const distance=Math.abs(x)
  if(distance<EDGE)return 0
  if(distance>end)return .042
  return loop.bridge.surfaceAt(wheel.set(x,0,z))
}

// Test both sides of both axles. A driver already on a failed panel loses
// the guide even at rest. Surviving lanes follow the deck's pitch and roll.
function place(car,o){
  const {x,z,fx,fz,curve}=o,loop=car.quay
  const axle=car.s.z*.301,track=car.s.x*.419
  const ax=fx*axle,az=fz*axle,tx=-fz*track,tz=fx*track
  const fl=road(loop,x+ax-tx,z+az-tz),fr=road(loop,x+ax+tx,z+az+tz)
  const rl=road(loop,x-ax-tx,z-az-tz),rr=road(loop,x-ax+tx,z-az+tz)
  if(fl===null||fr===null||rl===null||rr===null||
      Math.max(fl,fr,rl,rr)-Math.min(fl,fr,rl,rr)>.72)return false
  car.p.set(x,car.s.y*.5+.035+(fl+fr+rl+rr)*.25,z)
  car.q.setFromAxisAngle(UP,Math.atan2(-fx,-fz))
  if(fl!==fr||fl!==rl||fl!==rr){
    car.q.multiply(bank.setFromAxisAngle(X,Math.atan2(fl+fr-rl-rr,4*axle)))
    car.q.multiply(bank.setFromAxisAngle(Z,Math.atan2(fr+rr-fl-rl,4*track)))
  }
  car.sign=fx<0?-1:1
  car.deck=Math.abs(x)>=EDGE&&Math.abs(x)<=end
  if(Math.abs(curve)>.001){
    car.turn??={travel:1}
    car.turn.left=curve>0
    car.turn.radius=1/Math.abs(curve)
    car.v??=vec()
    car.v.set(fx*car.velocity,0,fz*car.velocity)
  }else car.turn=car.v=null
  return true
}

const approachSpeed=d=>Math.sqrt(turnSpeed**2+2*3.4*d)

export function sideTraffic(city,cars,spawn){
  for(const bridge of city.bridges||[]){
    if(bridge.k!==1&&bridge.k!==3)continue
    const loop={bridge,sign:bridge.k===1?-1:1,z:bridge.origin.z,cars:[]}
    const random=seeded(90863+bridge.k)
    const count=30,spacing=length/count
    for(let i=0;i<count;i++){
      const s=(i+.28+random()*.23)*spacing
      // Stagger the convoy across the two through lanes. The outer track
      // is slightly inset at the pier plinths to leave room for mirrors.
      const lane=i%2?4.88:laneOffset
      course(loop,s,lane,sample)
      const car=spawn(1,Math.round(loop.z/PITCH),sample.x,sample.fx<0?-1:1,8.7+random()*2.45,true)??cars.at(-1)
      car.quay=loop
      car.bridge=bridge
      car.quayLane=lane
      car.quayIndex=i
      car.course=s
      car.velocity=Math.min(car.speed,approachSpeed(sample.approach))
      place(car,sample)
      loop.cars.push(car)
    }
  }
}

// Keep the initial convoy stagger while the route is clear. Once a lane
// is obstructed the two tracks can pass each other, invalidating the
// original ordering. Then a driver minds two cars: the next one on his own
// track, and the next one of the other lane where the tracks are one. The
// car beside him must not hide the one right ahead of him.
const ahead={own:null,other:null}
const metresTo=(car,other)=>{
  const d=other.course-car.course
  return d<0||d===0&&other.quayIndex<car.quayIndex?d+length:d
}
function lookAhead(car){
  const loop=car.quay,fleet=loop.cars
  ahead.own=ahead.other=null
  if(!loop.passing){
    for(let i=1;i<fleet.length&&!ahead.own;i++){
      const other=fleet[(car.quayIndex+i)%fleet.length]
      if(!other.active&&other.body)ahead.own=other
    }
    return
  }
  const here=car.course%leg
  let own=length,beside=length
  for(const other of fleet){
    if(other===car||other.active||!other.body)continue
    const d=metresTo(car,other)
    if(other.quayLane===car.quayLane){
      if(d<own){
        own=d
        ahead.own=other
      }
      continue
    }
    // After a turn keep the shared queue until the tracks separate.
    // Before a turn reserve braking room upstream of the taper.
    if(d>=beside||here<span-taper-24&&here+d-other.s.z*.5>taper&&here+d<span-taper)continue
    beside=d
    ahead.other=other
  }
}
// How fast may this car go behind that one? Notes it when they touch.
function behind(car,other,look){
  const v=car.velocity,lead=other.velocity,closing=v-lead,half=car.s.z*.5
  let gap=(other.course-car.course+length)%length-half-other.s.z*.5
  if(car.quay.passing&&other.quayLane!==car.quayLane&&sample.approach>taper&&car.course%leg>taper){
    // Cars still abreast can yield at the merge. A negative longitudinal
    // gap there does not mean the two bodies have already collided.
    gap=Math.max(gap,sample.approach-taper-half)
  }
  if(closing>.25&&gap<.15+closing*look){
    car.queueContact=other
    return 0
  }
  const room=Math.max(0,gap-1.94+lead*lead/(2*braking)),reaction=braking*.54
  return Math.sqrt(2*braking*room+reaction*reaction)-reaction
}

function blocked(loop,o,width,hazards){
  if(loop.bridge.revision){
    const x=-o.fz*width*.84,z=o.fx*width*.84
    if(road(loop,o.x+x,o.z+z)===null||road(loop,o.x-x,o.z-z)===null)return true
  }
  for(const h of hazards){
    if(h.bottom>1.7)continue
    const dx=Math.abs(o.x-h.p.x),dz=Math.abs(o.z-h.p.z)
    if(h.radius){
      if(dx*dx+dz*dz<(width+h.radius+.23)**2)return true
    }else if(dx<h.rx+width+.12&&dz<h.rz+width+.12)return true
  }
  return false
}

// Look along the curve instead of projecting a tangent through the water.
// Only damaged crossings or actual road debris require predictive probes.
function freeRoad(car,hazards){
  const loop=car.quay
  if(!loop.bridge.revision&&!hazards.length)return Infinity
  const width=car.s.x*.5,half=car.s.z*.5
  const reach=half+5+car.velocity**2/(2*braking)
  // The same street bin also covers blocks on the central island.
  if(!loop.bridge.revision){
    let nearby=false
    for(const h of hazards)if(Math.abs(h.p.x-car.p.x)<reach+h.rx+3){
      nearby=true
      break
    }
    if(!nearby)return Infinity
  }
  for(let d=half;d<=reach;d+=1.3){
    course(loop,car.course+d,laneOf(car),future)
    if(!blocked(loop,future,width,hazards))continue
    let lo=Math.max(half,d-1.3),hi=d
    for(let i=0;i<6&&lo<hi;i++){
      const mid=(lo+hi)*.5
      course(loop,car.course+mid,laneOf(car),future)
      if(blocked(loop,future,width,hazards))hi=mid
      else lo=mid
    }
    return lo-half
  }
  return Infinity
}

// Ahead of a siren the inner lane moves over, and nobody turns across its way.
const across=.17
function yieldTo(car,sirens,look){
  const edge=sample.approach>0?sirens.edge(car,car.quayLane):0
  if(edge===car.sway)return
  const step=Math.max(.5,across*car.velocity)*look
  car.sway=clamp(edge,Math.max(0,car.sway-step),car.sway+step)
}
const standby=2.2
function turnRoom(car,sirens){
  const end=car.quay.sign*(car.course>=leg?near:far)
  // Whoever has begun to turn finishes it.
  return sample.approach>.5&&sirens.passes(car,end)?Math.max(0,sample.approach-standby):Infinity
}

export function sideDriving(car,dt,time,hazards=[],grid,look=dt){
  car.queueContact=null
  if(grid?.cutouts?.length&&axleLost(grid.craters,car))return true
  course(car.quay,car.course,laneOf(car),sample)
  const sirens=grid?.alarm?.sirens
  if(sirens)yieldTo(car,sirens,look)
  if(car.bridge.revision&&!place(car,sample))return true
  const obstacle=freeRoad(car,hazards)
  if(car.bridge.revision||obstacle<Infinity)car.quay.passing=true
  const v=car.velocity
  let speed=Math.min(car.speed*(time<car.panicUntil?1.27:1),approachSpeed(sample.approach))
  lookAhead(car)
  const {own,other}=ahead
  ahead.own=ahead.other=null
  if(own)speed=Math.min(speed,behind(car,own,look))
  if(other)speed=Math.min(speed,behind(car,other,look))
  if(car.queueContact)return true
  if(obstacle<.2+v*look&&v>1.5)return true
  const space=Math.min(obstacle-1.5,sirens?turnRoom(car,sirens):Infinity,crossingRoom(car,grid?.hitBins,sample.fx,sample.fz,braking,look),
    playerRoom(grid?.player,car,sample.fx,sample.fz))
  speed=Math.min(speed,Math.sqrt(2*braking*Math.max(0,space-v*look*.5)))
  if(time<car.impactStopUntil)speed=0
  car.accel=clamp((speed-v)/look,-8.8,2.95)
  car.velocity=Math.max(0,v+car.accel*dt)
  if(car.velocity){
    car.course=(car.course+car.velocity*dt*sample.rate)%length
    course(car.quay,car.course,laneOf(car),sample)
    if(!place(car,sample))return true
  }else if(car.v)car.v.set(0,0,0)
  car.rate=sample.rate
  follow(car)
  return false
}

// The straight middle of the loop needs no new support probes between two
// decisions. The tapers and hairpins turn the chassis on every tick.
export function sideCoast(car,travel){
  if(travel){
    car.course=(car.course+travel*(car.rate??1))%length
    course(car.quay,car.course,laneOf(car),sample)
    car.rate=sample.rate
    if(sample.curve||car.turn)place(car,sample)
    else{
      car.p.x=sample.x
      car.p.z=sample.z
    }
  }else if(car.v)car.v.set(0,0,0)
  follow(car)
}
