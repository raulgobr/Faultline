import {PITCH,clamp} from './common.js'
import {planTurn,clearTurn,travelLane,follow,crossingRoom,nextJunction,turnerRoom,
  bridgeClearance,bridgeLane,bridgeSpeed,axleLost,breakingDeck} from './road-course.js'
import {sideDriving,sideCoast} from './quay-traffic.js'
import {playerRoom} from './player-traffic.js'
import {clearance,overrun} from './traffic-grid.js'
import {light} from './signals.js'
import {updateCar} from './car-motion.js'

const none=[]
// Everyone near the player looks at the road on every tick. Beyond this
// distance (squared) a driver decides on every fourth tick and holds that
// acceleration in between, so the car itself still moves on each tick.
const attentive=120**2,stride=4

// Approach lights and queues using stopping distance. A newly arrived wreck
// can demand more deceleration than the tires can deliver. In that case the
// car becomes a dynamic body before contact, carrying its actual momentum.
function obstruction(car,hazards,fx,fz){
  const half=car.s.z*.5,x=Math.abs(fx),z=Math.abs(fz)
  let obstacle=Infinity
  for(let i=0;i<hazards.length;i++){
    const h=hazards[i]
    if(h.bottom>car.s.y)continue
    const dx=h.p.x-car.p.x,dz=h.p.z-car.p.z
    if(Math.abs(dz*fx-dx*fz)>car.s.x*.5+z*h.rx+x*h.rz+clearance)continue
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
    obstacle=Math.min(obstacle,along-half-length)
  }
  return obstacle
}

// Distance to a line this driver has to respect, or Infinity. Claims the
// junction for a turn as soon as the way through is clear.
function lineRoom(car,turn,crossing,gap,key,side,time,braking,grid,lead){
  const line=crossing*car.sign,v=car.velocity
  const state=car.axis?light(time,1,line,car.p.z):light(time,0,car.p.x,line)
  let stop=state===0||state===1&&gap>=v*v/(2*braking)
  if(turn){
    if(!turn.committed&&gap<29){
      if(!stop&&!clearTurn(car,turn,key,side,grid))stop=true
      // Commit before the line, also when the next look comes later.
      if(!stop&&gap<.27+v*lead){
        turn.committed=true
        if(grid)grid.claims[turn.junction]=car
      }
    }
  }else if(grid&&gap<26){
    const junction=grid.junction(car,Math.round(crossing/PITCH))
    const claimed=grid.claims[junction]
    // A right turn on the opposite approach never crosses this lane.
    if(claimed&&(claimed.axis!==car.axis||claimed.sign===car.sign||claimed.turn?.left)||
      grid.inBox[junction]&(2-car.axis))stop=true
  }
  // Whoever has driven past the line goes on. Whoever stands there waits.
  return stop&&!turn?.committed&&(gap>=-.12||turn||v<.5&&gap>=-overrun)?Math.max(0,gap):Infinity
}

// Someone who turns into or across this lane belongs to another lane until
// the turn is complete, and may have to stop halfway.
function claimRoom(car,pos,fx,fz,grid){
  const n=Math.round(pos/PITCH)
  if(!grid||Math.abs(pos-n*PITCH)>18)return Infinity
  const other=grid.claims[grid.junction(car,n)]
  if(!other||other===car||other.active)return Infinity
  return Math.max(0,turnerRoom(car,other,fx,fz)-.7)
}

// Fastest approach that still leaves room for the cars ahead. The grid keeps
// each lane in travelling order. A loose list of peers is searched in full.
function queueSpeed(car,fx,fz,braking,dt,ordered){
  const lane=car.peers,v=car.velocity,half=car.s.z*.5
  const from=ordered&&lane[car.slot]===car?car.slot+1:0
  let limit=Infinity
  car.queueContact=null
  for(let i=from;i<lane.length;i++){
    const other=lane[i]
    if(other===car||other.active)continue
    const dx=other.p.x-car.p.x,dz=other.p.z-car.p.z
    const ahead=dx*fx+dz*fz
    if(ahead>62&&from)break
    if(ahead<=0||ahead>62||Math.abs(dx*fz-dz*fx)>(car.span||other.span||other.turn?.travel?3.7:(car.s.x+other.s.x)*.5+.25))continue
    const spacing=other.turn?.travel?turnerRoom(car,other,fx,fz):ahead-half-other.s.z*.5
    const lead=other.v?Math.max(0,other.v.x*fx+other.v.z*fz):other.velocity
    const closing=v-lead
    // Include the lead vehicle's remaining braking distance and driver
    // reaction time. When the gap is already gone, release both bodies
    // at their actual speeds for the contact solver.
    const leadRun=lead>0?lead*lead/(other.kind==='tanker'?13.4:17.6):0
    const available=Math.max(0,spacing-1.61+leadRun)
    const reaction=.45*braking
    limit=Math.min(limit,Math.sqrt(2*braking*available+reaction*reaction)-reaction)
    if(closing>.25&&spacing<.045+closing*dt)car.queueContact=other
  }
  return limit
}

// One decision and the first tick of carrying it out. `look` is the time
// until this driver decides again. Returns true when the car has to be
// released to the solver.
export function drive(car,dt,time,hazards=none,grid,look=dt) {
  if(breakingDeck(car,look))return true
  if(car.quay)return sideDriving(car,dt,time,hazards,grid,look)
  if((grid?.fixedCount?.[car.street]||car.turn&&grid?.fixedCount?.[car.turn.street])&&axleLost(grid.craters,car))return true
  const key=car.axis?'x':'z', side=car.axis?'z':'x'
  const pos=car.p[key]*car.sign
  const truck=car.kind==='tanker'
  const braking=truck?3.9:5.2, emergency=truck?6.7:8.8
  const v=car.velocity
  const distanceToGap=bridgeClearance(car)
  if(distanceToGap<0)return true
  const crossing=nextJunction(car,pos)
  let turn=planTurn(car,pos,side,crossing,grid)
  const gap=crossing-pos-11.35-car.s.z*.5
  if(turn?.optional&&!turn.committed&&gap<1.6&&v<.3){
    // A missed green should never trap an entire lane. After a full
    // cycle a driver may continue straight and choose a later turn.
    turn.waitingSince??=time
    if(time-turn.waitingSince>22)car.turn=turn=null
  }
  const fx=turn?.travel?-2*car.q.y*car.q.w:car.axis?car.sign:0
  const fz=turn?.travel?2*car.q.y*car.q.y-1:car.axis?0:car.sign
  const hasty=time<car.panicUntil
  let target=hasty?car.speed*1.52:car.speed
  if(car.bridge&&!car.axis&&Math.abs(car.p.x-PITCH)<6.6)target=bridgeSpeed(car,target)
  if(turn){
    const turnSpeed=Math.sqrt(turn.radius*(truck?2.36:3.47))
    target=Math.min(target,Math.sqrt(turnSpeed**2+2*braking*Math.max(0,turn.enter-pos)))
  }
  let room=lineRoom(car,turn,crossing,gap,key,side,time,braking,grid,look-dt)
  room=Math.min(room,crossingRoom(car,grid?.hitBins,fx,fz,braking,look),claimRoom(car,pos,fx,fz,grid))
  target=Math.min(target,queueSpeed(car,fx,fz,braking,dt,!!grid))
  let obstacle=Math.min(distanceToGap,obstruction(car,hazards,fx,fz))
  if(turn?.travel&&grid)obstacle=Math.min(obstacle,obstruction(car,grid.streets[turn.street],fx,fz))
  car.obstacle=obstacle
  // Stop short of rubble with enough road left to turn round, and at the
  // edge of a street that a disaster has shut.
  const alarm=grid?.alarm,berth=alarm?4.1+(car.serial%4)*.7:1.42
  if(alarm?.zones.length&&!turn?.travel)room=Math.min(room,alarm.room(car,pos))
  const available=Math.min(room,Math.max(0,obstacle-berth),playerRoom(grid?.player,car,fx,fz))
  target=Math.min(target,Math.sqrt(2*braking*Math.max(0,available-v*look*.5)))
  if(time<car.impactStopUntil)target=0
  car.accel=clamp((target-v)/look,-emergency,(truck?1.95:3.1)*(hasty?1.39:1))
  car.velocity=Math.max(0,v+car.accel*dt)
  if(car.queueContact||obstacle<.2+v*look&&v>1.5)return true
  const travel=car.velocity*dt
  if(travel)travelLane(car,key,side,pos,travel)
  else if(turn?.travel)car.v.set(0,0,0)
  if(travel||v)follow(car)
  return false
}

// Between two decisions only the car moves, exactly as far as it would have
// under the same acceleration with a decision on every tick.
export function coast(car,dt){
  const v=car.velocity
  if(v===0&&!(car.accel>0))return
  car.velocity=Math.max(0,v+car.accel*dt)
  const travel=car.velocity*dt
  if(car.quay)return sideCoast(car,travel)
  if(car.span)bridgeLane(car)
  if(!car.turn){
    if(car.axis)car.p.x+=car.sign*travel
    else car.p.z+=car.sign*travel
  }else if(travel){
    const key=car.axis?'x':'z'
    travelLane(car,key,car.axis?'z':'x',car.p[key]*car.sign,travel)
  }else if(car.turn.travel)car.v.set(0,0,0)
  follow(car)
}

// A driver whose turn it is decides for the ticks until the next one.
function think(arena,car,dt,look){
  const {alarm,trafficGrid:grid}=arena
  const uneasy=alarm&&(car.nerve||car.sway||car.lean)
  if(uneasy&&alarm.act(car,dt))return
  const hazards=grid.quiet?.(car)?none:grid.streets[car.street]
  if(drive(car,dt,arena.time,hazards,grid,look)){
    if(car.queueContact)arena.activate(car.queueContact)
    arena.activate(car)
    car.queueContact=null
  }else if(uneasy)alarm.steer(car,look)
}

export function advanceTraffic(arena,dt,origin){
  const {cars,trafficGrid:grid,physics}=arena
  const tick=grid.tick=(grid.tick??0)+1
  const player=grid.player,watch=player&&!player.vanished?player.traffic:null
  arena.alarm?.step(dt)
  physics.guides?.update(arena,dt)
  for(let i=0;i<cars.length;i++){
    const car=cars[i],{p}=car
    const near=p.distanceToSquared(origin)<attentive
    if(watch&&near)watch.watch(car,player.eye)
    const phase=(tick+car.serial)%stride
    if(near||car.active||car.serial==null||car.speed&&(car.nerve?.drill||!grid.quiet(car))){
      if(!car.active&&car.speed)think(arena,car,dt,dt)
      car.sliced=false
      updateCar(car,origin,dt,physics)
    }else if(phase&&car.sliced)coast(car,dt)
    else{
      const look=(stride-phase)*dt
      if(car.speed)think(arena,car,dt,look)
      car.sliced=true
      updateCar(car,origin,look,physics)
    }
  }
}
