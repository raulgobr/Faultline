import {vec,quat,clamp,toVec,UP} from './common.js'
import {halfExtent,gravity} from './physics.js'
import {fracture} from './structure.js'
import {BOGIE,LONG,GAP,MIDDLE,SPACING} from './train-model.js'
import {makeRake} from './train-run.js'
import {dent,strip} from './train-dents.js'
import {shake,leave} from './train-riders.js'
import {blame} from './score.js'

// What happens to a car that has left the rails: it is set free as one heavy
// body, stays coupled to its neighbours until a coupling tears, ploughs on
// over the street and lies there. The pull goes both ways, so a car that hangs
// over the edge drags the ones behind it, and they hold it.
const STIFF=2000,DAMP=84      // kN a metre, kN per m/s
const TEARS=1100,LONGEST=.6   // kN and metres
const BENDS=.55               // the cosine between two cars
// Metres a second sideways or upward that lift a car off the rails.
const LIFTS=2.6
// A blow of this many metres a second is felt, and one that breaks a wall. The
// solver takes several steps to stop such a body, so its losses are added up
// over a few of them, and the largest sum counts. At rest it stays below 1.5.
const FELT=2.1,BREACH=3.4,MEMORY=.88,OVER=.82

const a1=vec(),a2=vec(),v1=vec(),v2=vec(),pull=vec(),arm=vec(),w=vec(),ahead=vec(),other=vec()

export function derail(line,car,push,point=null){
  if(!car.rail)return
  const {arena}=line,{train}=car,rake=line.rakes.find(a=>a.cars.includes(car)),k=rake.cars.indexOf(car)
  const v=ahead.set(0,0,-rake.v).applyQuaternion(car.q).clone()
  // What is left on the rails goes on as one or two shorter rakes.
  const parts=[[rake.cars.slice(0,k),rake.s],[rake.cars.slice(k+1),rake.s-(k+1)*SPACING]]
  line.rakes.splice(line.rakes.indexOf(rake),1,...parts.filter(([cars])=>cars.length).map(([cars,s])=>makeRake(cars,s,rake.v,false)))
  car.rail=null
  strip(car)
  arena.objects.push(car)
  arena.activate(car)
  // Wheels off the rails scrape along the sleepers. They hold far less than
  // masonry does.
  for(const c of car.colliders)c.setFriction(.34)
  if(push)v.add(push)
  car.body.setLinvel(v,true)
  if(push&&point){
    arm.copy(point).sub(car.p)
    // A blow away from the middle turns the car, but it is long and heavy.
    w.crossVectors(arm,push).multiplyScalar(1/17).clampLength(0,1.3)
    car.body.setAngvel(w,true)
  }
  car.lastV=v.clone()
  // The jolt of leaving the rails is not a collision.
  car.freeAt=arena.time+.1
  car.jolt=vec()
  car.worst=vec()
  car.peak=0
  car.unpaid=!!arena.unpaid
  line.wrecks.push(car)
  line.derailed++
  if(!train.derailed){
    train.derailed=true
    arena.emit('notice',car.p.clone(),1,null,{text:'Train derailed',sub:train.name+' has left the track',tone:'warn'})
  }
  arena.emit('trainDerail',car.p.clone(),3+Math.min(5,rake.v*.4),v.clone(),car)
  if(!arena.unpaid)arena.score.destroy(car)
  arena.award(car.p,650,'train')
}

// A push from a contact or a tool on a car that runs on the rails. Whatever
// comes down on it during a disaster is nobody's doing, unless the player has
// called for that disaster.
export function push(line,car,impulse,point){
  const change=impulse.length()/car.mass,{arena}=line,{disasters}=arena
  if(change>LIFTS)blame(arena,disasters?.active&&!disasters.paid,()=>
    derail(line,car,impulse.clone().multiplyScalar(1/car.mass).clampLength(0,16),point))
  else harm(line,car,change*11,point,impulse)
}
// Damage that does not move the car. It gives way once there is too much.
export function harm(line,car,amount,point,dir){
  car.hp-=amount
  const rake=line.rakes.find(a=>a.cars.includes(car))
  if(rake&&amount>.6)rake.whole=false
  if(car.hp>0||!car.rail)return
  line.arena.emit('ignite',car.p.clone(),2)
  line.arena.emit('fire',car.p.clone(),2.6,null,car)
  throwOff(line,car,dir)
}
// Over the side, and on with the speed of the train.
export function throwOff(line,car,dir=null){
  const way=vec(1,0,0).applyQuaternion(car.q)
  if(dir&&way.dot(dir)<0)way.negate()
  derail(line,car,way.multiplyScalar(4.2).addScaledVector(UP,1.6),null)
}

// Rounds are told by the place they hit. Every car is one simple box.
const near=vec(),turn=quat()
function inside(car,p,play){
  near.copy(p).sub(car.p).applyQuaternion(turn.copy(car.q).conjugate())
  return Math.abs(near.x)<car.s.x*.5+play&&Math.abs(near.y)<car.s.y*.5+play&&Math.abs(near.z)<car.s.z*.5+play
}
export function hitTrain(line,p,amount,dir){
  if(p.y<RAILS)return
  for(const rake of line.rakes)for(const car of rake.cars)if(inside(car,p,.35)){
    harm(line,car,amount,p,dir&&dir.clone().negate())
    shake(line,car,1.2,p)
    return
  }
}
const RAILS=6
export function blastTrain(line,p,radius){
  if(!line.rakes.length)return
  const reach=radius*1.72,hits=[]
  for(const rake of line.rakes)for(const car of rake.cars){
    const distance=car.p.distanceTo(p)
    if(distance>reach+LONG*.5)continue
    const dir=distance>.01?car.p.clone().sub(p).divideScalar(distance):UP.clone()
    const travel=Math.max(0,distance-halfExtent(car.s,car.q,dir)*.8)
    if(travel>=reach)continue
    let amount=1-travel/reach
    if(travel>2.5){
      const wall=line.arena.physics.ray(p.clone().addScaledVector(dir,.2),dir,travel-.3)
      if(wall&&wall.obj!==car)amount*=wall.obj.kind==='tower'?.12:.7
    }
    hits.push([car,amount,dir])
  }
  // All of them are looked at before the first one moves.
  for(const [car,amount,dir] of hits){
    if(!car.rail)continue
    const speed=15*amount**1.5
    shake(line,car,speed*.8,p)
    if(speed>4.6)derail(line,car,dir.setY(Math.max(dir.y,.24)).normalize().multiplyScalar(speed),p.clone().lerp(car.p,.6))
    else harm(line,car,amount*70,p,dir)
  }
}

// A gravity well plucks cars off the rails. After that it holds them like
// everything else.
const WELL=26
export function pullTrain(line,p){
  for(const rake of line.rakes.slice())for(const car of rake.cars.slice()){
    const way=p.clone().sub(car.p),d=way.length()
    if(d<WELL&&car.rail)derail(line,car,way.multiplyScalar((7-4*d/WELL)/Math.max(d,1)).addScaledVector(UP,1.5),null)
  }
}

const hook=(car,end,out)=>out.set(0,.62-MIDDLE,end*(LONG+GAP)*.5).applyQuaternion(car.q)
function speedAt(car,arm,out){
  if(!car.active)return out.set(0,0,-car.pace).applyQuaternion(car.q)
  return out.crossVectors(car.body.angvel(),arm).add(car.body.linvel())
}
// One coupling between two neighbours of a train, of which at least one is
// off the rails.
function couple(line,front,back,dt){
  if(front.uncoupled||!front.body||!back.body)return
  hook(front,1,a1);hook(back,-1,a2)
  pull.copy(back.p).add(a2).sub(front.p).sub(a1)
  speedAt(front,a1,v1);speedAt(back,a2,v2)
  // Cars on the rails have made their next step already, loose ones have not.
  if(front.active)pull.addScaledVector(v1,-dt)
  if(back.active)pull.addScaledVector(v2,dt)
  const stretch=pull.length()
  pull.multiplyScalar(STIFF).addScaledVector(v2.sub(v1),DAMP)
  const force=pull.length()
  ahead.set(0,0,-1).applyQuaternion(front.q);other.set(0,0,-1).applyQuaternion(back.q)
  if(force>TEARS||stretch>LONGEST||ahead.dot(other)<BENDS){
    front.uncoupled=true
    line.arena.emit('snap',a1.add(front.p).clone(),2,UP)
    return
  }
  if(force<2)return
  haul(line,front,back,pull,a1,dt)
  haul(line,back,front,pull.negate(),a2,dt)
}
function haul(line,car,by,force,arm,dt){
  if(car.active){
    car.body.applyImpulseAtPoint({x:force.x*dt,y:force.y*dt,z:force.z*dt},{x:car.p.x+arm.x,y:car.p.y+arm.y,z:car.p.z+arm.z},true)
    return
  }
  const rake=line.rakes.find(a=>a.cars.includes(car))
  if(!rake)return
  ahead.set(0,0,-1).applyQuaternion(car.q)
  const along=force.dot(ahead)
  rake.v=clamp(rake.v+along*dt/(rake.cars.length*car.mass),0,16)
  if(Math.abs(force.y)>car.mass*gravity*.9&&force.y>0||Math.hypot(force.x-ahead.x*along,force.z-ahead.z*along)>330)car.torn=by
}

export function stepWrecks(line,dt){
  const {arena}=line
  for(const rake of line.rakes)for(const car of rake.cars)car.pace=rake.v
  for(const {cars,derailed} of line.trains)if(derailed)for(let i=1;i<cars.length;i++){
    const front=cars[i-1],back=cars[i]
    if(front.rail&&back.rail||front.resting&&back.resting)continue
    couple(line,front,back,dt)
  }
  for(let i=line.wrecks.length-1;i>=0;i--){
    const car=line.wrecks[i]
    // One that is stuck in a heap has no body, but it is still there to be seen.
    if(!car.collider)line.wrecks.splice(i,1)
    else if(car.body&&(!car.resting||car.aboard>0))blame(arena,car.unpaid,()=>blow(line,car))
  }
  for(const rake of line.rakes.slice())for(const car of rake.cars)if(car.torn){
    const {unpaid}=car.torn
    car.torn=null
    blame(arena,unpaid,()=>derail(line,car,null))
    break
  }
  for(const car of line.wrecks)leave(line,car)
  if(arena.time>=(line.scrapeAt??0)){
    line.scrapeAt=arena.time+.1
    for(const car of line.wrecks)scrape(arena,car)
  }
}

// What the solver has taken from the motion: that is how hard the car has hit
// something, and it was the side that led the way.
const change=vec(),point=vec()
function blow(line,car){
  const {arena}=line,{lastV,jolt,worst}=car,{time}=arena
  if(car.body.isSleeping())return
  const v=car.body.linvel()
  change.set(v.x-lastV.x,v.y-lastV.y+gravity/60,v.z-lastV.z)
  lastV.set(v.x,v.y,v.z)
  jolt.multiplyScalar(MEMORY).add(change)
  if(time<car.freeAt)return void jolt.set(0,0,0)
  const now=jolt.length(),hard=car.peak
  if(now>=hard||hard<FELT){
    car.peak=now
    worst.copy(jolt)
    return
  }
  if(now>hard*OVER)return
  change.copy(worst).divideScalar(-hard)
  jolt.set(0,0,0)
  car.peak=0
  car.freeAt=time+.05
  // The corner of the box that is furthest that way.
  turn.copy(car.q).conjugate()
  near.copy(change).applyQuaternion(turn)
  point.set(Math.sign(near.x)*Math.min(1,Math.abs(near.x)*2.4)*car.s.x*.5,Math.sign(near.y)*Math.min(1,Math.abs(near.y)*2.4)*car.s.y*.5,
    Math.sign(near.z)*Math.min(1,Math.abs(near.z)*2.4)*car.s.z*.5)
  dent(car,point,near,clamp(hard*.075,.12,.75))
  point.applyQuaternion(car.q).add(car.p)
  arena.emit('crumple',point.clone(),clamp(hard*.75,1.4,7),change.clone().negate(),car)
  if(hard>4)arena.emit('shatter',point.clone(),Math.min(5,hard*.5),change.clone().negate(),{glazing:1})
  shake(line,car,hard,point)
  if(hard>BREACH)breach(arena,car,hard)
}
// A wall in the way of twenty six tonnes.
function breach(arena,car,hard){
  const reach=halfExtent(car.s,car.q,change)+1.6
  const hit=arena.physics.ray(car.p,change,reach,car)
  if(hit?.obj?.kind!=='tower')return
  const tiles=fracture(hit.obj,hit.p,clamp(1.3+hard*.42,2.2,6.5))
  if(tiles.length)arena.wound(hit.obj,tiles,hit.p,'impact')
}
function scrape(arena,car){
  if(!car.body||car.resting||car.body.isSleeping())return
  const v=car.body.linvel(),speed=Math.hypot(v.x,v.z)
  if(speed<2.5||Math.abs(v.y)>2.5)return
  const low=halfExtent(car.s,car.q,UP)
  point.set(car.p.x+v.x/speed*3,car.p.y-low+.1,car.p.z+v.z/speed*3)
  arena.emit('trainScrape',point.clone(),speed,toVec(v),car)
}
