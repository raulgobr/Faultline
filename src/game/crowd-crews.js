import {vec,UP,clamp} from './common.js'
import {UNIFORMED} from './crowd-person.js'
import {fireReachable} from './fire-access.js'
import {pavement} from './crowd-routing.js'
import {assistCrew,holdCordon,standDown} from './crew-duty.js'
import {nozzle} from './soldier-pose.js'
import {maneuver} from './soldier-moves.js'
import {halted,muster,unload} from './army-arrival.js'
import {gravity} from './gravity.js'

export {nozzle}
const probe=vec(),heading=vec()

// Try the intended door first, then its twin and the other doors on that
// vehicle. If both sides are blocked, wait for a clear exit.
function stepOut(crowd,unit,job){
  for(let attempt=0;attempt<6;attempt++){
    const side=(job.i+attempt)%2?1:-1
    const slot=(job.i+Math.floor(attempt/2))%3
    const spot=vec(side*((unit.s?.x??2.3)*.5+.81),0,(slot-1)*1.32)
    if(unit.q)spot.applyQuaternion(unit.q)
    spot.add(unit.p)
    spot.y=pavement(spot.x,spot.z,crowd.arena.craters)
    if(crowd.exitBlocked(spot,.52,unit))continue
    const a=crowd.add(spot,unit.kind,unit)
    if(unit.kind==='patrol'||unit.kind==='engine')(unit.crew??=[]).push(a)
    a.offset=side
    a.station=a.dest.p.clone().lerp(spot,.5)
    if(crowd.buried(a.station))a.station.copy(a.dest.p)
    a.station.y=spot.y
    a.face.subVectors(a.station,spot).setY(0).normalize()
    return a
  }
}

export function deploy(crowd){
  const units=crowd.arena.response?.units
  crowd.army?.step()
  if(crowd.disembarking.size)for(const unit of crowd.disembarking.keys()){
    if(unit.hp<=0||!units?.includes(unit))crowd.disembarking.delete(unit)
  }
  if(!units?.length)return
  for(const unit of units){
    if(unit.kind==='truck'&&!unit.squad)muster(crowd,unit)
    if(!UNIFORMED[unit.kind]||crowd.deployed.has(unit)||unit.hp<=0||!halted(crowd,unit))continue
    let job=crowd.disembarking.get(unit)
    if(!job)crowd.disembarking.set(unit,job={next:0,i:0,opened:undefined})
    if(unit.kind==='truck'){
      if(unload(crowd,unit,job)){
        crowd.deployed.add(unit)
        crowd.disembarking.delete(unit)
      }
      continue
    }
    if(crowd.time<job.next||crowd.people.length+crowd.queue.length>=crowd.maxPeople)continue
    job.next=crowd.time+.25
    if(!stepOut(crowd,unit,job))continue
    job.next=crowd.time+.33+.12*crowd.rng()
    if(++job.i===(unit.kind==='apc'?3:2)){
      crowd.deployed.add(unit)
      crowd.disembarking.delete(unit)
    }
  }
}

function nearestFire(a,fires){
  let nearest=41**2,best=null
  for(const f of fires){
    const d2=f.p.distanceToSquared(a.p)
    if(d2>=nearest||!fireReachable(f,a.p))continue
    nearest=d2
    best=f
  }
  return best
}

// Trace short segments of the same parabola used to draw the water.
// A wall that blocks the nozzle catches the spray and protects the fire.
function traceWater(physics,a,end,rise){
  const from=a.nozzle.clone()
  for(let i=1;i<=5;i++){
    const t=i/5
    probe.lerpVectors(a.nozzle,end,t)
    probe.y+=rise*t*(1-t)
    heading.subVectors(probe,from)
    const reach=heading.length()
    const hit=physics?.ray(from,heading.normalize(),reach,a.unit,true)
    if(hit)return hit
    from.copy(probe)
  }
}

export function firefight(crowd,a,dt,wish){
  const {fx,physics}=crowd.arena
  if(!fireReachable(a.fire,a.p)||!fx?.fires.includes(a.fire)){
    a.jet=null
    a.aiming=false
    a.fire=nearestFire(a,fx?.fires||[])
  }
  if(!a.fire){
    assistCrew(crowd,a,dt,wish)
    return
  }
  standDown(a)
  const {p,r}=a.fire
  const dist=p.distanceTo(a.p)
  a.aiming=true
  a.aim.subVectors(p,a.nozzle).normalize()
  wish.subVectors(p,a.p).setY(0)
  if(dist>23&&a.p.distanceToSquared(a.unit.p)<16*16)wish.setLength(3.7)
  else wish.set(0,0,0)
  nozzle(a)
  if(a.cooldown>0)return
  a.cooldown=.091
  const end=p.clone().addScaledVector(UP,r*.59)
  end.x+=(crowd.rng()-.5)*r*.59
  end.z+=(crowd.rng()-.5)*r*.59
  const flight=clamp(dist/28,.11,1.84)
  const rise=.5*gravity*flight*flight
  const obstruction=traceWater(physics,a,end,rise)
  if(obstruction)end.copy(obstruction.p)
  const ratio=end.distanceTo(a.nozzle)/Math.max(1,dist)
  a.jet={end,rise:rise*ratio*ratio}
  const direct=obstruction?!!a.fire.obj&&obstruction.obj===a.fire.obj:end.distanceTo(p)<r*1.23
  if(direct)a.fire.life-=.29
  fx.mist?.(a.nozzle,end,a.jet.rise)
}

function shootBack(crowd,a,unit,eye,ready){
  const {response,physics}=crowd.arena
  nozzle(a)
  const distance=eye.distanceTo(a.nozzle)
  a.aiming=distance<116&&(response?.canEngage?.(a.role,a.nozzle)??!response?.hidden)
  a.aim.subVectors(eye,a.nozzle).normalize()
  if(a.role==='patrol'){
    if(a.aiming)standDown(a)
    else holdCordon(crowd,a,ready)
  }
  if(!a.aiming||!ready||a.cooldown>0||distance<=1)return
  const blocked=physics?.responseRay?physics.responseRay(a.nozzle,a.aim,distance-.46):
    physics?.ray(a.nozzle,a.aim,distance-.46,null,true)
  if(blocked){a.cooldown=.32;return}
  const muzzle=a.nozzle.clone().addScaledVector(a.aim,.45)
  response?.rifle?.(unit,muzzle,a.aim.clone(),a)
  a.cooldown=a.role==='patrol'?.74+crowd.rng()*.63:.43+crowd.rng()*.29
}

export function respond(crowd,a,eye,dt,wish){
  if(a.soldier){maneuver(crowd.army,a,eye,dt,wish);return}
  const unit=a.unit
  if(unit.apron){unit.apron.steer(a,dt,wish);return}
  if(unit.hp<=0 || !crowd.arena.response?.units.includes(unit)){
    crowd.retreat(a,unit.p)
    wish.set(0,0,0)
    return
  }
  if(unit.care){unit.care.steer(a,dt,wish);return}
  // Whoever a paramedic sees to holds still, see needsHelp() in medic-duty.js.
  if(a.partner?.role==='ambulance'){wish.set(0,0,0);a.aiming=false;a.jet=null;return}
  wish.subVectors(a.station,a.p).setY(0)
  const ready=wish.lengthSq()<1.6
  wish.setLength(ready?0:3.34)
  if(a.role==='engine')firefight(crowd,a,dt,wish)
  else shootBack(crowd,a,unit,eye,ready)
  crowd.avoid(a,wish,false)
  wish.clampLength(0,4)
}
