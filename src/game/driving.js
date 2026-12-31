import {PITCH,clamp} from './common.js'
import {planTurn,travelLane,follow,crossingRoom,nextJunction,turnerRoom,
  bridgeClearance,bridgeLane,bridgeSpeed,axleLost,breakingDeck} from './road-course.js'
import {sideDriving,sideCoast} from './quay-traffic.js'
import {playerRoom} from './player-traffic.js'
import {arcRoom,obstruction} from './obstacles.js'
import {claimRoom,lineRoom,stuckGap} from './junctions.js'
import {updateCar} from './car-motion.js'
import {replaceLost} from './newcomers.js'

const none=[]
// Everyone near the player looks at the road on every tick. Beyond this
// distance (squared) a driver decides on every fourth tick and holds that
// acceleration in between, so the car itself still moves on each tick.
const attentive=120**2,stride=4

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
    // Behind a driver who is stuck, everybody keeps room to pull out.
    const available=Math.max(0,spacing-(other.nerve?.mode==='wait'?stuckGap:1.61)+leadRun)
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
  planTurn(car,pos,side,crossing,grid)
  const gap=crossing-pos-11.35-car.s.z*.5
  let room=lineRoom(car,crossing,gap,pos,key,side,time,braking,grid,look,dt)
  const {turn}=car
  const fx=turn?.travel?-2*car.q.y*car.q.w:car.axis?car.sign:0
  const fz=turn?.travel?2*car.q.y*car.q.y-1:car.axis?0:car.sign
  const hasty=time<car.panicUntil
  let target=hasty?car.speed*1.52:car.speed
  if(car.bridge&&!car.axis&&Math.abs(car.p.x-PITCH)<6.6)target=bridgeSpeed(car,target)
  if(turn){
    const turnSpeed=Math.sqrt(turn.radius*(truck?2.36:3.47))
    target=Math.min(target,Math.sqrt(turnSpeed**2+2*braking*Math.max(0,turn.enter-pos)))
  }
  room=Math.min(room,crossingRoom(car,grid?.hitBins,fx,fz,braking,look),claimRoom(car,pos,fx,fz,grid))
  target=Math.min(target,queueSpeed(car,fx,fz,braking,dt,!!grid))
  const bends=turn?.committed&&grid?.quiet
  const obstacle=Math.min(distanceToGap,!bends?obstruction(car,hazards,fx,fz):grid.quiet(car)?Infinity:
    arcRoom(car,turn,grid,turn.travel||pos-turn.enter,v*v/(2*braking)+5))
  car.obstacle=obstacle
  // Stop short of rubble with enough road left to turn round, and at the
  // edge of a street that a disaster has shut.
  const alarm=grid?.alarm,berth=alarm&&!bends?4.1+(car.serial%4)*.7:1.42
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
  const uneasy=alarm&&(car.nerve||car.sway||car.lean||alarm.sirens.edge(car)>0)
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
  replaceLost(arena)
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
