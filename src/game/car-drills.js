import {PITCH,UP,clamp,vec} from './common.js'
import {crossingRoom,follow,laneIndex,laneOffset,laneOutside,onBridgeRoad,placeOnArc} from './road-course.js'
import {crossings} from './street-net.js'
import {isTruck} from './automotive-parts.js'
import {playerRoom} from './player-traffic.js'
import {tileKey} from './crowd-grid.js'

// Low-speed moves that leave the normal course of a lane: backing off, a
// three-point turn into the opposite lane and pulling toward the kerb.
// The turn fits between two rows of parked cars. It swings left, backs up on
// the opposite lock and pulls away, always along arcs a real axle can follow.
const lock=4.6,first=Math.PI*75/180
const sweepAhead=6.1,sweepBehind=2.6,corridor=4.3
const pace=2.9
// Seconds in front of an obstacle before a driver tries the other direction.
const patience=6
// How far from the centre line a bumper may go before it meets a parked car.
const kerbside=4.42
const forward=vec()

function heading(car){
  const {x,y,z,w}=car.q
  return forward.set(-2*(x*z+y*w),0,2*(x*x+y*y)-1)
}

// Nobody on foot, no player and no debris within the next step of the bumper.
// A turn starts only on an empty patch of road. From then on it cares about
// what has entered that patch since, not about rubble along its edge.
function clear(car,grid,dir,box){
  const f=heading(car),fx=f.x*dir,fz=f.z*dir
  if(crossingRoom(car,grid.hitBins,fx,fz,3)<.4)return false
  if(playerRoom(grid.player,car,fx,fz)<.4)return false
  const reach=car.s.z*.5+1.3,wide=car.s.x*.5+.2
  for(const h of grid.streets[car.street]){
    if(h.owner===car||h.bottom>car.s.y)continue
    if(box&&(h.owner||Math.abs(h.p.x-box.p.x)>=h.rx+box.rx||Math.abs(h.p.z-box.p.z)>=h.rz+box.rz))continue
    const dx=h.p.x-car.p.x,dz=h.p.z-car.p.z,along=dx*fx+dz*fz
    const x=Math.abs(fx),z=Math.abs(fz)
    if(along>0&&along-x*h.rx-z*h.rz<reach&&Math.abs(dz*fx-dx*fz)<wide+z*h.rx+x*h.rz)return false
  }
  return true
}

function gapBehind(car,grid){
  const lane=grid.lanes[laneIndex(car.street,car.sign)],other=lane[car.slot]===car?lane[car.slot-1]:null
  return other?{room:car.along-other.along-(car.s.z+other.s.z)*.5,moving:Math.abs(other.velocity)>.3}:null
}

// Free length of the block behind this car, short of the crosswalk and of
// whoever has stopped there.
export function roomToBack(car,grid){
  const block=car.along-Math.floor(car.along/PITCH)*PITCH-car.s.z*.5-11.6
  const behind=gapBehind(car,grid)
  return Math.min(block,behind?behind.moving?0:behind.room-1.1:Infinity)
}

export const backOff=(car,metres)=>({kind:'back',left:metres,held:0})

function advanceBack(car,d,dt,grid){
  const room=Math.min(d.left,roomToBack(car,grid)),free=room>.03&&clear(car,grid,-1)
  const want=free?-Math.min(2.5,.05+Math.sqrt(4.4*room)):0
  car.accel=0
  car.velocity=Math.min(0,car.velocity+clamp(want-car.velocity,-2.7*dt,6*dt))
  const run=Math.min(d.left,-car.velocity*dt)
  d.left-=run
  d.held=free?0:d.held+dt
  car.p[car.axis?'x':'z']-=car.sign*run
  if(d.left>.02&&d.held<1.5)return false
  car.velocity=0
  return true
}

// The whole manoeuvre needs an empty stretch of both lanes, and oncoming
// drivers need room to stop for it. Emergency vehicles go first.
export function canTurnBack(car,grid,units=[]){
  if(isTruck(car)||car.quay||car.span||car.deck||car.turn?.committed)return false
  if(onBridgeRoad(car)&&(car.axis?car.p.x:car.p.z)*crossings[car.bridge.k].dir>PITCH*4-4)return false
  const at=car.along,block=at-Math.floor(at/PITCH)*PITCH
  if(block<13.5||block>42.9)return false
  const lane=grid.lanes[laneIndex(car.street,car.sign)],sweep=sweepAhead+Math.abs(car.lean)*4.3
  if(lane[car.slot]!==car)return false
  const next=lane[car.slot+1],last=lane[car.slot-1]
  if(next&&next.along-at<sweep+next.s.z*.5+.25)return false
  if(last&&(at-last.along<sweepBehind+last.s.z*.5||last.velocity>1.5&&at-last.along<16))return false
  for(const other of grid.lanes[laneIndex(car.street,-car.sign)]){
    const ahead=-other.along-at,half=other.s.z*.5,v=Math.abs(other.velocity)
    if(ahead> -sweepBehind-half-1.5&&ahead<sweep+half+4+v*1.3+v*v/8)return false
  }
  const key=car.axis?'x':'z',side=car.axis?'z':'x',centre=Math.round(car.p[side]/PITCH)*PITCH
  for(const h of grid.streets[car.street]){
    if(h.bottom>car.s.y||h.owner===car)continue
    const along=h.p[key]*car.sign-at,rx=car.axis?h.rx:h.rz,rz=car.axis?h.rz:h.rx
    if(Math.abs(h.p[side]-centre)<corridor+rz&&along> -sweepBehind-rx&&along<sweep+rx)return false
  }
  for(const unit of units)if(unit.speed>1&&unit.p.distanceToSquared(car.p)<900)return false
  return true
}

export function turnBack(car){
  const side=car.axis?'z':'x',centre=Math.round(car.p[side]/PITCH)*PITCH
  const target=centre-car.sign*(car.axis?1:-1)*laneOffset
  // A car that stopped beside the kerb backs up less to stay on the road.
  const second=Math.PI*(110-5*clamp(car.sway,0,1))/180
  const across=Math.abs(target-car.p[side]),a=Math.cos(first),b=Math.cos(second)
  // Keep both lanes shut to everyone else for the length of the move.
  const reach=(sweepAhead+sweepBehind)*.5,p=car.p.clone()
  p[side]=centre
  p[car.axis?'x':'z']+=car.sign*(sweepAhead-sweepBehind)*.5
  const start=-car.lean,home={p:car.p.clone(),q:car.q.clone(),sign:car.sign,sway:car.sway,lean:car.lean}
  car.turn={travel:1,left:true,radius:lock,street:car.street}
  car.v=vec()
  // Nothing is planned at the next junction any more. A new crater would
  // otherwise make this driver choose again in the middle of the move.
  car.planned=null
  car.sway=car.lean=0
  return {kind:'turn',step:0,start,angle:start,speed:0,rest:0,held:0,undo:false,wedged:0,target,second,home,
    yaw:Math.atan2(car.axis?-car.sign:0,car.axis?0:-car.sign),
    wide:(across-lock*(Math.cos(start)-a)+lock*(a-b))/(1+b),
    box:{owner:car,p,rx:car.axis?reach:corridor,rz:car.axis?corridor:reach,bottom:0}}
}

// Back to where the turn began, in the old lane.
export function goHome(car,{p,q,sign,sway,lean}){
  car.p.copy(p)
  car.q.copy(q)
  car.sign=sign
  car.sway=sway
  car.lean=lean
  car.velocity=0
  car.turn=car.v=car.planned=null
  follow(car)
}

// Is a car, debris or anyone on foot where this car began its turn?
export function homeTaken(car,{p,sign},grid){
  const side=car.axis?'z':'x',key=car.axis?'x':'z',at=p[key]*sign,long=car.s.z*.5,wide=car.s.x*.5
  const within=(q,along,across)=>Math.abs(q[key]-p[key])<long+along&&Math.abs(q[side]-p[side])<wide+across
  if(grid.lanes[laneIndex(car.street,sign)].some(c=>c!==car&&Math.abs(c.along-at)<c.s.z*.5+long+.6))return true
  if(grid.streets[car.street].some(h=>h.owner!==car&&h.bottom<=car.s.y&&within(h.p,car.axis?h.rx:h.rz,car.axis?h.rz:h.rx)))return true
  const {player,hitBins}=grid
  if(player&&!player.vanished&&within(player.eye,1,1)&&Math.abs(player.eye.y-p.y)<4)return true
  const x=Math.floor((p.x-4)/12),z=Math.floor((p.z-4)/12)
  for(let i=x;i<=x+1;i++)for(let j=z;j<=z+1;j++)for(const a of hitBins?.get(tileKey(i,j))??[]){
    if(!a.dead&&!a.indoor&&within(a.p,.6,.6))return true
  }
  return false
}

// Nobody gets past a car that stands across the middle of the road. Roll away
// from the obstacle to the parked row, so that one of the two lanes is free.
function tuck(car,d,dt,grid){
  const f=heading(car),side=car.axis?'z':'x',centre=Math.round(d.home.p[side]/PITCH)*PITCH
  const across=car.axis?f.z:f.x,facing=car.axis?f.x:f.z,to=Math.sign(across)*d.wedged
  const left=kerbside-(car.p[side]-centre)*to-(Math.abs(across)*car.s.z+Math.abs(facing)*car.s.x)*.5
  const free=clear(car,grid,d.wedged,d.box)
  d.held=free?0:d.held+dt
  if(Math.abs(across)>.8&&left>.01&&d.held<2){
    d.speed=free?Math.min(.9,.1+left):0
    car.velocity=d.speed*d.wedged
    car.p.addScaledVector(forward,car.velocity*dt)
    return false
  }
  car.velocity=0
  // From now on the car belongs to the lane that it covers.
  if((car.p[side]-centre)*(d.target-centre)>.4)car.sign=-d.home.sign
  return true
}

// Something may come to rest in the way halfway through. The driver then goes
// back the way the car came, along the same arcs. With both ways blocked the
// car stays there and takes no more of the road than it covers.
function advanceTurn(car,d,dt,grid){
  if(d.wedged)return tuck(car,d,dt,grid)
  const way=d.undo?-1:1
  const goal=d.undo?[d.start,first,d.second][d.step]:[first,d.second,Math.PI][d.step]
  const radius=d.step<2?lock:d.wide,dir=d.step===1?-way:way
  const left=(goal-d.angle)*way*radius
  const free=clear(car,grid,dir,d.box)
  d.held=free?0:d.held+dt
  if(d.held>patience&&d.speed===0){
    d.held=0
    d.rest=.3
    if(d.undo)d.wedged=-dir
    d.undo=true
    return false
  }
  if(d.rest>0)d.rest-=dt
  const want=!free||d.rest>0?0:d.step===2&&!d.undo?pace:Math.min(pace,.15+Math.sqrt(3.6*left))
  d.speed=Math.max(0,d.speed+clamp(want-d.speed,-7*dt,2.6*dt))
  const run=Math.min(left,d.speed*dt),swing=run/radius*way,yaw=d.yaw+d.angle+swing*.5
  d.angle+=swing
  car.p.x-=Math.sin(yaw)*run*dir
  car.p.z-=Math.cos(yaw)*run*dir
  car.q.setFromAxisAngle(UP,d.yaw+d.angle)
  car.accel=0
  car.velocity=d.speed*dir
  heading(car)
  car.v.copy(forward).multiplyScalar(car.velocity)
  car.turn.left=dir>0
  car.turn.radius=radius
  if((goal-d.angle)*way>1e-6)return false
  if(d.step!==(d.undo?0:2)){
    d.step+=way
    d.speed=0
    d.rest=.3
    return false
  }
  if(d.undo){
    goHome(car,d.home)
    return true
  }
  // Now an ordinary driver in the opposite lane.
  car.p[car.axis?'z':'x']=d.target
  car.sign=-car.sign
  car.q.setFromAxisAngle(UP,d.yaw+Math.PI)
  car.turn=car.v=car.planned=null
  return true
}

// Rolls back along its own arc to the stop line, out of a corner that has
// become a dead end, and leaves the junction to others. `end` is where the
// line or the next driver begins, measured like the travel along the arc.
function retreatEnd(car,grid){
  const {turn}=car,lane=grid.lanes[laneIndex(car.street,car.sign)]
  const last=lane[car.slot]===car?lane[car.slot-1]:null,half=car.s.z*.5
  const line=turn.crossing-11.35-half
  return Math.max(line,last?last.along+last.s.z*.5+half+.6:-Infinity)-turn.enter
}
export const canRetreat=(car,grid)=>!!car.turn?.committed&&car.turn.travel>0&&!car.quay&&retreatEnd(car,grid)<-.6
export const retreat=()=>({kind:'retreat',held:0})

function advanceRetreat(car,d,dt,grid){
  const {turn}=car,end=retreatEnd(car,grid),room=turn.travel-end
  const free=room>.02&&clear(car,grid,-1)
  d.held=free?0:d.held+dt
  car.accel=0
  car.velocity=free?Math.max(-Math.min(2,.1+Math.sqrt(3*room)),car.velocity-1.8*dt):0
  // The next driver may have closed up meanwhile. Never jump forward.
  turn.travel=Math.max(Math.min(end,turn.travel),turn.travel+car.velocity*dt)
  placeOnArc(car)
  if(turn.travel>end+.03&&d.held<4)return false
  car.velocity=0
  // Off the arc nothing is decided any more.
  if(turn.travel<=0){
    turn.travel=0
    turn.committed=false
    car.v=null
  }
  return true
}

const moves={back:advanceBack,turn:advanceTurn,retreat:advanceRetreat}
// Returns true on the tick that completes the move.
export function advanceDrill(car,drill,dt,grid){
  const done=moves[drill.kind](car,drill,dt,grid)
  follow(car)
  return done
}

// Someone who stands in the queue ahead of a siren rolls on a little and turns
// out of the way, as far as the next bumper allows.
const nudge=.55
function squeeze(car,edge,dt,grid){
  const left=edge-car.sway
  if(left<.02)return
  const lane=grid?.lanes[laneIndex(car.street,car.sign)],next=lane?.[car.slot]===car?lane[car.slot+1]:null
  const room=next?next.along-car.along-(car.s.z+next.s.z)*.5-1:1
  const shift=Math.min(left,nudge*dt),right=car.sign*(car.axis?1:-1)
  car.sway+=shift
  car.lean=Math.min(.13,left*.3)
  car.p[car.axis?'z':'x']+=right*shift
  if(room>0&&!car.turn)car.p[car.axis?'x':'z']+=car.sign*Math.min(room,shift*.7)
  if(car.turn)car.turn.origin=car.p[car.axis?'z':'x']
  face(car)
}
function face(car){
  const across=car.axis?-car.sign:car.span&&car.outside?-(car.ramp||0):0
  car.q.setFromAxisAngle(UP,Math.atan2(across,car.axis?0:-car.sign)-car.lean)
  follow(car)
}

// Steer toward the kerb while braking and stop there at a slight angle. The
// driver returns to the lane while driving on, or takes the offset into a turn.
const lean=.2
export function pullOver(car,edge,dt,urgent=false,grid=null){
  const {turn}=car
  // The harbour roads have lanes of their own, see quay-traffic.js.
  if(car.quay)return
  if(turn?.travel||(car.span||car.deck)&&!urgent&&!car.sway){
    car.sway=car.lean=0
    return
  }
  const run=car.velocity*dt
  // The outer lane of the main bridge begins further out than its own row.
  if(car.span&&car.outside){
    const own=laneOutside(car)-laneOffset
    if(car.sway<=own+.01){
      car.sway=own
      if(edge<=own){
        car.sway=car.lean=0
        return
      }
    }
  }
  // At a crawl nobody gets anywhere by steering.
  if(urgent&&car.velocity<1.6)return squeeze(car,edge,dt,grid)
  if(run<=0)return
  car.lean+=clamp(clamp((edge-car.sway)*.4,-lean,lean)-car.lean,-lean*run,lean*run)
  let shift=Math.sin(car.lean)*run
  if(!edge&&Math.abs(car.sway)<.012&&Math.abs(car.lean)<.012){
    shift=-car.sway
    car.lean=0
  }
  const right=car.sign*(car.axis?1:-1),side=car.axis?'z':'x'
  car.sway+=shift
  car.p[side]+=right*shift
  if(turn)turn.origin=car.p[side]
  face(car)
}
