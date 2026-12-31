import {PITCH,clamp} from './common.js'
import {isTruck} from './automotive-parts.js'
import {planTurn,travelLane,follow,crossingRoom,nextJunction,turnerRoom,
  bridgeClearance,bridgeLane,bridgeSpeed,axleLost,breakingDeck,onBridgeRoad} from './road-course.js'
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
// Outside the picture, but not right beside the player, and far away from him,
// a calm driver looks half as often. The picture is this wide (a cosine), with
// room for a quick turn of the head.
const beside=60**2,remote=240**2,WIDE=.35
// Around a landing craft (metres, squared) everyone stays as awake as ever.
const ashore=120**2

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
    const leadRun=lead>0?lead*lead/(isTruck(other)?13.4:17.6):0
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
  if(grid?.decks)car.bridge=grid.deckOf(car)
  if(breakingDeck(car,look))return true
  if(car.quay)return sideDriving(car,dt,time,hazards,grid,look)
  if((grid?.fixedCount?.[car.street]||car.turn&&grid?.fixedCount?.[car.turn.street])&&axleLost(grid.craters,car))return true
  const key=car.axis?'x':'z', side=car.axis?'z':'x'
  const pos=car.p[key]*car.sign
  const truck=isTruck(car)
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
  if(onBridgeRoad(car))target=bridgeSpeed(car,target)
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

// Whoever is on the street of a siren, turns into it or comes to a junction
// that is kept free for it. The player clears his way with one as well. And
// whoever is near the place where a landing craft comes ashore.
function inTheWay(car,{alarm,landings,trafficGrid:grid}){
  if(landings)for(const {p} of landings)if((p.x-car.p.x)**2+(p.z-car.p.z)**2<ashore)return true
  const sirens=alarm?.sirens
  if(!sirens?.count)return false
  if(sirens.streets[car.street].length||car.turn&&sirens.streets[car.turn.street].length)return true
  return grid.inBox[grid.junction(car,Math.ceil(car.along/PITCH))]===3
}
function outOfSight(player,{x,y,z},origin,d){
  if(!player?.dir)return false
  const {dir}=player,ahead=(x-origin.x)*dir.x+(y-origin.y)*dir.y+(z-origin.z)*dir.z
  return ahead<0||ahead*ahead<WIDE*WIDE*d
}
// Ticks from one decision of a driver to the next.
function rhythm(car,d,origin,arena){
  const near=d<attentive,{trafficGrid:grid}=arena,{player}=grid
  const seldom=(near?d>beside&&!player?.traffic?.aboard:d>remote)&&outOfSight(player,car.p,origin,d)
  if(near&&!seldom||car.active||car.serial==null||car.speed&&car.nerve?.drill)return 1
  // From afar nobody can tell whether a driver looks at the rubble ahead sixty
  // or thirty times a second. After a collapse they make two decisions in five.
  if(car.speed&&!grid.quiet(car))return near?1:2
  const often=near?1:stride
  return seldom&&!(car.speed&&(car.nerve||car.sway||car.lean||inTheWay(car,arena)))?often*2:often
}

export function advanceTraffic(arena,dt,origin){
  const {cars,trafficGrid:grid,physics}=arena
  const tick=grid.tick=(grid.tick??0)+1
  const player=grid.player,watch=player&&!player.vanished?player.traffic:null
  arena.alarm?.step(dt)
  physics.guides?.update(arena,dt)
  replaceLost(arena)
  grid.around?.step(arena,origin)
  for(let i=0;i<cars.length;i++){
    const car=cars[i]
    // Far away it is enough to ask in every other tick whether this has changed.
    if(car.rhythm>=stride&&!car.active&&(tick+car.serial&1)){coast(car,dt);continue}
    const d=car.p.distanceToSquared(origin)
    if(watch&&d<attentive)watch.watch(car,player.eye)
    const ticks=rhythm(car,d,origin,arena),phase=(tick+car.serial)%ticks
    // Whoever has to look more often from now on does so right away.
    if(phase&&car.rhythm===ticks){coast(car,dt);continue}
    const look=(ticks-(phase||0))*dt
    if(!car.active&&car.speed)think(arena,car,dt,look)
    car.rhythm=ticks
    updateCar(car,origin,look,physics)
  }
}
