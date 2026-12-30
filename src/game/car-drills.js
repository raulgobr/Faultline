import {PITCH,UP,clamp,vec} from './common.js'
import {crossingRoom,follow,laneIndex,laneOffset} from './road-course.js'
import {playerRoom} from './player-traffic.js'

// Low-speed moves that leave the normal course of a lane: backing off, a
// three-point turn into the opposite lane and pulling toward the kerb.
// The turn fits between two rows of parked cars. It swings left, backs up on
// the opposite lock and pulls away, always along arcs a real axle can follow.
const lock=4.6,first=Math.PI*75/180
const sweepAhead=6.1,sweepBehind=2.6,corridor=4.3
const pace=2.9
const forward=vec()

function heading(car){
  const {x,y,z,w}=car.q
  return forward.set(-2*(x*z+y*w),0,2*(x*x+y*y)-1)
}

// Nobody on foot, no player and no debris within the next step of the bumper.
function clear(car,grid,dir){
  const f=heading(car),fx=f.x*dir,fz=f.z*dir
  if(crossingRoom(car,grid.hitBins,fx,fz,3)<.4)return false
  if(playerRoom(grid.player,car,fx,fz)<.4)return false
  const reach=car.s.z*.5+1.3,wide=car.s.x*.5+.2
  for(const h of grid.streets[car.street]){
    if(h.owner===car||h.bottom>car.s.y)continue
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
  if(car.kind==='tanker'||car.quay||car.span||car.deck||car.turn?.committed)return false
  if(car.bridge&&!car.axis&&Math.abs(car.p.x-PITCH)<7&&car.p.z<-PITCH*4+4)return false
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
  const start=-car.lean
  car.turn={travel:1,left:true,radius:lock,street:car.street}
  car.v=vec()
  // Nothing is planned at the next junction any more. A new crater would
  // otherwise make this driver choose again in the middle of the move.
  car.planned=null
  car.sway=car.lean=0
  return {kind:'turn',step:0,angle:start,speed:0,rest:0,held:0,target,second,
    yaw:Math.atan2(car.axis?-car.sign:0,car.axis?0:-car.sign),
    wide:(across-lock*(Math.cos(start)-a)+lock*(a-b))/(1+b),
    box:{owner:car,p,rx:car.axis?reach:corridor,rz:car.axis?corridor:reach,bottom:0}}
}

function advanceTurn(car,d,dt,grid){
  const goal=d.step===0?first:d.step===1?d.second:Math.PI
  const radius=d.step<2?lock:d.wide,dir=d.step===1?-1:1
  const left=(goal-d.angle)*radius
  const free=clear(car,grid,dir)
  d.held=free?0:d.held+dt
  if(d.rest>0)d.rest-=dt
  const want=!free||d.rest>0?0:d.step===2?pace:Math.min(pace,.15+Math.sqrt(3.6*left))
  d.speed=Math.max(0,d.speed+clamp(want-d.speed,-7*dt,2.6*dt))
  const run=Math.min(left,d.speed*dt),yaw=d.yaw+d.angle+run/radius*.5
  d.angle+=run/radius
  car.p.x-=Math.sin(yaw)*run*dir
  car.p.z-=Math.cos(yaw)*run*dir
  car.q.setFromAxisAngle(UP,d.yaw+d.angle)
  car.accel=0
  car.velocity=d.speed*dir
  heading(car)
  car.v.copy(forward).multiplyScalar(car.velocity)
  car.turn.left=dir>0
  car.turn.radius=radius
  if(d.angle<goal-1e-6)return false
  if(d.step<2){
    d.step++
    d.speed=0
    d.rest=.3
    return false
  }
  // Now an ordinary driver in the opposite lane.
  car.p[car.axis?'z':'x']=d.target
  car.sign=-car.sign
  car.q.setFromAxisAngle(UP,d.yaw+Math.PI)
  car.turn=car.v=car.planned=null
  return true
}

// Returns true on the tick that completes the move.
export function advanceDrill(car,drill,dt,grid){
  const done=drill.kind==='back'?advanceBack(car,drill,dt,grid):advanceTurn(car,drill,dt,grid)
  follow(car)
  return done
}

// Steer toward the kerb while braking and stop there at a slight angle. The
// driver returns to the lane while driving on, or takes the offset into a turn.
const lean=.2
export function pullOver(car,edge,dt){
  const {turn}=car
  if(turn?.travel||car.span||car.deck||car.quay){
    car.sway=car.lean=0
    return
  }
  const run=car.velocity*dt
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
  car.q.setFromAxisAngle(UP,Math.atan2(car.axis?-car.sign:0,car.axis?0:-car.sign)-car.lean)
  follow(car)
}
