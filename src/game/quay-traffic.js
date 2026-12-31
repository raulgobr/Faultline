import {EDGE,PITCH,SIDE,UP,clamp,quat,seeded,vec} from './common.js'
import {end} from './harbor.js'
import {axleLost,crossingRoom,follow,laneIndex,laneOffset} from './road-course.js'
import {lineRoom} from './junctions.js'
import {OUTER,crossings,isOpen} from './street-net.js'
import {light} from './signals.js'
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
  if(loop.loop)return straightOn(loop,s,lane,out)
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

// --- in and out of the loop ----------------------------------------------------
//
// The city gets its cars from this traffic. A car of the inner lane that comes
// back from the outer turn drives straight on into the first street, and one
// from the far shore takes the empty place, see newcomers.js. Both follow the
// line of the way back, in the same measure as the loop: the outer turn ends at
// `leg`, whoever still comes from the gate is short of it.
export const GATE=OUTER.side
// Where the street takes over, inside the first junction. The stop line lies
// in front of both the inner turn and that junction.
const STREET=EDGE-5,HALT=near+1.2,CROSSING=-SIDE*PITCH
// Somebody who cannot turn at the outer end, because a siren is coming, drives
// on into the tunnel instead and is not seen again.
function straightOn({sign,z,outward},s,lane,out){
  out.x=sign*(outward?near+s:far+leg-s)
  out.fx=outward?sign:-sign
  out.z=z+out.fx*lane
  out.fz=out.curve=0
  out.rate=1
  out.approach=Infinity
}
const line=(loop,outward)=>({bridge:loop.bridge,sign:loop.sign,z:loop.z,cars:[],passing:true,loop,outward})
const straightOf=loop=>loop.straight??=line(loop,false)
// How long somebody stands there counts from now on, see newcomers.js.
function changeTo(car,quay){
  car.quay=quay
  car.quayIndex=-1
  car.triedAt=Infinity
  quay.cars.push(car)
  quay.loop.passing=true
}
const leave=car=>changeTo(car,car.quay.outward??=line(car.quay,true))
export const inTunnel=car=>Math.abs(car.p.x)>GATE
export const inLoop=car=>car.quay&&!car.quay.loop&&!car.active&&!!car.body
// A new car at the gate, on the way to an empty place in the loop.
export function enter(car,loop,seat){
  const quay=straightOf(loop)
  changeTo(car,quay)
  Object.assign(car,{bridge:loop.bridge,axis:1,street:loop.cars[0].street,
    course:leg+far-GATE,quayIndex:seat,quayLane:seat%2?4.88:laneOffset})
  course(quay,car.course,car.quayLane,sample)
  place(car,sample)
}
// The next car of the inner lane that comes up to the inner turn drives straight
// on. It should get over the junction without a stop, because the whole loop
// waits behind it. Only when many are missing in the city, that does not matter.
const DECIDE=34,GREEN=2,CLEARS=2.5
export function sendAshore(loop,time,grid,urgent){
  const last=leg+span-taper
  for(const car of loop.cars){
    const room=last-car.course
    if(room<1||room>DECIDE||car.quay!==loop||!inLoop(car)||car.quayLane!==laneOffset||car.velocity<4||full(car,grid))continue
    const line=CROSSING*car.sign,soon=time+(room+taper)/car.velocity
    if(!urgent&&(light(soon,1,line,car.p.z)!==GREEN||light(soon+CLEARS,1,line,car.p.z)!==GREEN))continue
    changeTo(car,straightOf(loop))
    return true
  }
  return false
}
// Nobody begins the outer turn in front of someone who comes from the gate.
const CLOSE=30
const expects=loop=>!!loop.straight?.cars.some(c=>!c.active&&c.course>leg-CLOSE&&c.course<leg+8)
// Metres up to a turn that somebody has begun, or to a red light.
const crossed=9
function haltRoom(car,time,grid,look,dt){
  const at=Math.abs(car.p.x),half=car.s.z*.5,{cars}=car.quay.loop,outer=car.quayIndex>=0
  const left=at-half-(outer?far+radius+1.2:HALT)
  if(left<-1||left>42)return Infinity
  const begin=outer?span:leg+span,end=outer?leg:begin+crossed
  if(cars.some(c=>c.quay===car.quay.loop&&inLoop(c)&&c.course>begin-.4&&c.course<end))return Math.max(0,left)
  if(outer||!grid)return Infinity
  const room=full(car,grid)?Math.max(0,left):
    lineRoom(car,CROSSING,left,car.p.x*car.sign,'x','z',time,braking,grid,look,dt)
  // The junction rules may offer a turn. This car has none to take.
  car.turn=null
  return room
}
// The queue in the first block reaches back to the junction.
function full(car,grid){
  for(const other of grid.lanes[laneIndex(car.street,car.sign)]){
    if(other.along<CROSSING-12)continue
    return other.along-other.s.z*.5-car.s.z<CROSSING+9&&other.velocity<2.5
  }
  return false
}
// Past the taper of the loop, or in the first street, the car belongs there.
function settleIn(car,grid){
  const {loop,cars}=car.quay,seat=car.quayIndex
  if(seat>=0?car.course<leg+taper:Math.abs(car.p.x)>STREET)return
  cars.splice(cars.indexOf(car),1)
  if(seat>=0){
    car.quay=loop
    loop.cars[seat]=car
    return
  }
  car.quay=car.turn=car.v=null
  car.bridge=grid?.cars?.find(c=>c.bridge?.k===0)?.bridge??null
  car.deck=false
  car.course=0
  car.p.y=car.s.y*.5+.035
  car.planned=CROSSING
  // The lanes are sorted again before anybody looks at them.
  if(grid)grid.count=-1
}

const LAST_LOOK=taper+9
const approachSpeed=d=>Math.sqrt(turnSpeed**2+2*3.4*d)

// With streets on the far shore the cars of `net` drive over the bridge, and
// nobody turns round at its end.
export function sideTraffic(city,cars,spawn,net=null){
  for(const bridge of city.bridges||[]){
    if(bridge.k!==1&&bridge.k!==3)continue
    const {axis,line,dir}=crossings[bridge.k]
    if(net&&isOpen(net,axis,line,dir*5))continue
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
// original ordering. Order the merge by distance to the hairpin instead.
// Two cars side by side in front of the merge hide each other from the next
// one, therefore also look for the nearest car of the own lane.
const front={lead:null,own:null}
function lookAhead(car){
  const {quay}=car,loop=quay.loop??quay,fleet=loop.cars
  if(!loop.passing){
    for(let i=1;i<fleet.length;i++){
      const other=fleet[(car.quayIndex+i)%fleet.length]
      if(!other.active&&other.body){front.lead=other;return}
    }
    return
  }
  const here=car.course%leg,round=quay===loop
  let best=length,nearest=length
  const look=(other,wrap)=>{
    if(other===car||other.active||!other.body)return
    let ahead=other.course-car.course
    if(ahead<0||ahead===0&&other.quayIndex<car.quayIndex){
      if(!wrap)return
      ahead+=length
    }
    if(other.quayLane===car.quayLane){
      if(ahead<nearest){nearest=ahead;front.own=other}
    // After a turn keep the shared queue until the tracks separate.
    // Before a turn reserve braking room upstream of the taper.
    }else if((here>taper||!round&&car.course<leg-taper)&&here<span-taper-24&&here+ahead<span-taper)return
    if(ahead<best){best=ahead;front.lead=other}
  }
  // Whoever drives straight on only shares one of the ways with the loop.
  const {straight,outward}=loop,out=quay===outward
  for(const other of fleet)if(other.quay===loop&&(round||(out?other.course<leg+2:other.course>span)))look(other,round)
  if(straight&&!out&&(!round||car.course>span))for(const other of straight.cars)look(other,false)
  if(outward&&(out||round&&car.course<span))for(const other of outward.cars)look(other,false)
}
// Speed that keeps the distance, or -1 for a bump that nobody can avoid.
const between=(car,lead)=>(lead.course-car.course+length)%length-(car.s.z+lead.s.z)*.5
function keepBack(car,lead,gap,look){
  const pace=lead.velocity,closing=car.velocity-pace
  if(closing>.25&&gap<.15+closing*look){
    car.queueContact=lead
    return -1
  }
  const room=Math.max(0,gap-1.94+pace*pace/(2*braking)),reaction=braking*.54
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
  // The outer lane waits with coming back until the inner one has made room.
  car.sway=clamp(edge,Math.max(0,car.sway-step*(car.quayLane>3?.3:1)),car.sway+step)
}
// Whoever has begun to turn finishes it, and so does anybody who is through
// before the siren comes. In the outer lane, or before the inner one swings
// out, a driver can still go straight on.
const standby=2.2,turnTime=Math.PI*radius/turnSpeed+1.4
function turnRoom(car,sirens){
  const {approach}=sample,outer=car.course<leg,end=car.quay.sign*(outer?far:near)
  if(approach<=.5)return Infinity
  const late=!!sirens&&sirens.due(car,end)<turnTime+approach/Math.max(4,car.velocity*.8)
  if(!late&&!(outer&&expects(car.quay)))return Infinity
  if(late&&outer&&approach<LAST_LOOK&&(car.quayLane>3||approach>taper)){
    leave(car)
    return Infinity
  }
  return Math.max(0,approach-standby)
}

// Only the loop leads back to its beginning.
function goAlong(car,run){
  car.course+=run
  if(!car.quay.loop&&car.course>=length)car.course-=length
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
  lookAhead(car)
  const {lead,own}=front
  // A single car keeps every other car on its loop and the bridge itself.
  front.lead=front.own=null
  let speed=Math.min(car.speed*(time<car.panicUntil?1.27:1),approachSpeed(sample.approach))
  if(lead){
    let gap=between(car,lead)
    if(car.quay.passing&&lead.quayLane!==car.quayLane&&sample.approach>taper){
      // Cars still abreast can yield at the merge. A negative longitudinal
      // gap there does not mean the two bodies have already collided.
      gap=Math.max(gap,sample.approach-taper-car.s.z*.5)
    }
    speed=Math.min(speed,keepBack(car,lead,gap,look))
    if(own&&own!==lead)speed=Math.min(speed,keepBack(car,own,between(car,own),look))
    if(speed<0)return true
  }
  if(obstacle<.2+v*look&&v>1.5)return true
  const wait=!car.quay.loop?turnRoom(car,sirens):car.quay.outward?Infinity:haltRoom(car,time,grid,look,dt)
  const space=Math.min(obstacle-1.5,wait,crossingRoom(car,grid?.hitBins,sample.fx,sample.fz,braking,look),
    playerRoom(grid?.player,car,sample.fx,sample.fz))
  speed=Math.min(speed,Math.sqrt(2*braking*Math.max(0,space-v*look*.5)))
  if(time<car.impactStopUntil)speed=0
  car.accel=clamp((speed-v)/look,-8.8,2.95)
  car.velocity=Math.max(0,v+car.accel*dt)
  if(car.velocity){
    goAlong(car,car.velocity*dt*sample.rate)
    course(car.quay,car.course,laneOf(car),sample)
    if(!place(car,sample))return true
  }else if(car.v)car.v.set(0,0,0)
  car.rate=sample.rate
  follow(car)
  if(car.quay.loop&&!car.quay.outward)settleIn(car,grid)
  return false
}

// The straight middle of the loop needs no new support probes between two
// decisions. The tapers and hairpins turn the chassis on every tick.
export function sideCoast(car,travel){
  if(travel){
    goAlong(car,travel*(car.rate??1))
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
