import {vec,seeded} from './common.js'
import {CENTRAL,DAMS,EAST_DAM,NORTH,NORTH_DAM,WEST_DAM,landAt,WATER} from './world.js'
import {cell} from './crowd-grid.js'
import {pavement} from './crowd-routing.js'
import {blame} from './score.js'

// Keep the same civilian identity as it changes from a handful of fields
// in the vehicle to an actor in the crowd. Empty cars have no such record.
function settle(arena,car,outcome){
  const person=car.driver
  if(person.state==='trapped'&&arena.score)arena.score.trapped--
  person.state=outcome
  car.occupied=false
  // Keep the seat positions, including any cabin deformation.
  if(car.inside)car.inside=car.inside.filter(part=>!part.rider)
}

function loss(arena,car,cause){
  settle(arena,car,'dead')
  const person=car.driver
  person.dead=true
  person.cause=cause
  blame(arena,car.unpaid,()=>arena.score?.casualty?.(person))
  arena.emit?.('casualty',car.p.clone(),1)
}

export function driverImpact(arena,car,detonation=false){
  if(!car.occupied||!car.driver||arena.score?.ended)return
  const d=car.driver
  // Use local cabin crush. Severe damage to a rear bumper alone does
  // not decide the outcome in the front seats.
  if(car.cabinDamage>=.72)return loss(arena,car,'crush')
  if(detonation&&(car.kind==='tanker'||car.cabinObscured))return loss(arena,car,'blast')
  if(d.state==='seated'){
    d.state='trapped'
    d.nextExit=arena.time+.72+.52*(car.cabinDamage||0)
    if(arena.score)arena.score.trapped=(arena.score.trapped||0)+1
  }
}

const immersed=car=>car.submerged&&car.p.y<WATER-.9&&!landAt(car.p.x,car.p.z)
export function retireDriver(arena,car){
  if(!car.occupied||!car.driver||arena.score?.ended)return
  // A sinking car may reach the removal depth before its immersion timer.
  // World cleanup on its own must never generate a casualty.
  if(immersed(car))loss(arena,car,'submersion')
  else settle(arena,car,'departed')
}

// Along the roads through the open country and on the causeways somebody can walk to
// the next houses. The three short dams of the old bay have nothing but the sea.
const walkable=new Set([CENTRAL,NORTH,...DAMS.filter(dam=>dam!==NORTH_DAM&&dam!==WEST_DAM&&dam!==EAST_DAM)])
const down=vec(0,-1),probe=vec(),across=vec(),door=vec()
function exitPoint(arena,car){
  const cabin=car.hulls.find(h=>h.cabinHull)
  door.copy(cabin.p).applyQuaternion(car.q).add(car.p)
  for(const side of [-1,1]){
    const distance=car.s.x*.5+.81
    across.set(side,0,0).applyQuaternion(car.q)
    const spot=door.clone().addScaledVector(across,distance)
    // The street crowd has routes on the two islands and in the districts on
    // the shores. A harbor deck, rooftop or ferry turnaround is not a sidewalk
    // on the nearest shore.
    const land=landAt(spot.x,spot.z,2.1)
    if(!land||!walkable.has(land)&&!arena.crowd.blocks?.get(cell(spot.x,spot.z))?.shore)continue
    spot.y=pavement(spot.x,spot.z,arena.craters)
    if(Math.abs(spot.y-(car.p.y-car.s.y*.5))>.52)continue
    // Nobody stays in a car that is full of water, even at the bottom of a crater.
    if(arena.crowd.exitBlocked(spot,.5,car,!!car.stalled))continue
    if(arena.fx?.fires?.some(f=>f.life>0&&spot.distanceToSquared(f.p)<(f.r+.62)**2))continue
    // Check the route through the door as well as the landing. A wall
    // may fit entirely between two otherwise unoccupied points.
    if(arena.physics.ray(door,across,distance,car,true))continue
    probe.copy(spot).y+=.38
    const floor=arena.physics.ray(probe,down,.68,car,true)
    if(floor?.obj?.kind==='ground'&&floor.normal.y>.76)return spot
  }
}

export function advanceDriver(arena,car){
  if(!car.occupied||!car.driver||arena.score?.ended)return
  const d=car.driver,t=arena.time
  if(d.state==='seated')driverImpact(arena,car)
  if(!car.occupied)return
  if(immersed(car)){
    d.burningSince=undefined
    d.underSince??=t
    if(t-d.underSince>=1.8)loss(arena,car,'submersion')
    return
  }
  d.underSince=undefined
  if(car.wrecked&&arena.fx?.fires?.some(f=>f.life>0&&f.obj===car)){
    d.burningSince??=t
    if(t-d.burningSince>=3.2)loss(arena,car,'fire')
    return
  }
  d.burningSince=undefined
  const crowd=arena.crowd
  if(!crowd?.exitBlocked||t<d.nextExit||car===arena.held||car.fuse!=null)return
  if(crowd.people.length+crowd.queue.length>=crowd.evacuationLimit)return
  if(arena.driverTick!==t){arena.driverTick=t;arena.doorChecks=0}
  if(arena.doorChecks>=4)return
  d.nextExit=t+.36+(d.driverId%7)*.023
  if(car.q.x**2+car.q.z**2>.12)return
  if(!car.resting){
    const v=car.body.linvel(),w=car.body.angvel()
    if(v.x*v.x+v.y*v.y+v.z*v.z>1.3**2||w.x*w.x+w.y*w.y+w.z*w.z>.6**2)return
  }
  arena.doorChecks++
  const spot=exitPoint(arena,car)
  if(spot)stepOut(arena,car,spot,car.p)
}

// The person at the door is the one who sat behind the wheel.
function stepOut(arena,car,spot,threat){
  const {crowd}=arena,d=car.driver
  settle(arena,car,'escaped')
  const person=crowd.add(spot,'civilian',null,seeded(70031+d.driverId),d)
  person.style.skin=d.skin
  person.style.coat=d.coat
  person.face.copy(across).setY(0).normalize()
  person.transient=crowd.time+42
  // Only award an evacuation once the driver reaches a safe sidewalk.
  const {x,y,z,w}=car.q,s=car.s
  person.evacuating={x:car.p.x,z:car.p.z,
    w:Math.abs(1-2*(y*y+z*z))*s.x+2*Math.abs(x*z+w*y)*s.z,
    d:Math.abs(1-2*(x*x+y*y))*s.z+2*Math.abs(x*z-w*y)*s.x}
  crowd.alarm(person,threat)
}

// A frightened driver abandons an intact car where it stands and runs from
// the danger. Returns the side of the open door, or 0 while nobody can leave.
// `pulled` takes out somebody who would not leave, or cannot after a crash.
export function abandonCar(arena,car,threat,pulled=false){
  const {crowd}=arena
  if(!car.occupied||!pulled&&car.driver?.state!=='seated'||arena.score?.ended||!crowd?.exitBlocked)return 0
  if(!pulled&&crowd.people.length+crowd.queue.length>=crowd.evacuationLimit)return 0
  const spot=exitPoint(arena,car)
  if(!spot)return 0
  const side=across.dot(door.set(1,0,0).applyQuaternion(car.q))>0?1:-1
  stepOut(arena,car,spot,threat)
  return side
}

// The driver gets in again, in the same clothes and with none of the history.
export function takeSeat(car,score){
  const last=car.driver,{driverId,skin,coat}=last
  car.driver={driverId,occupation:'civilian',state:'seated',skin,coat}
  car.occupied=true
  // Whoever has been brought to safety once does not count again.
  if(score?.safe?.has(last))score.safe.add(car.driver)
  else last.evacuating=null
  // The seats are fitted again with a person when the car is seen next.
  car.inside=null
}
