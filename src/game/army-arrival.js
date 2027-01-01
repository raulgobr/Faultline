import {vec} from './common.js'
import {pavement} from './crowd-routing.js'
import {onLand} from './world.js'
import {Army,MOST,SQUAD} from './soldiers.js'
import {LEDGE,gateOpen,openGate,standUp} from './army-truck.js'

// How the army comes and gets off: one convoy with an armored carrier in front,
// and eight people who jump down behind each truck, one after another.
const from=vec(),leap=vec(),spot=vec()
const FLIGHT=.62,HURRY=1.9,HOP=1.1,STUCK=2.5
// Everybody gets off where the truck is held up, unless the way on foot is
// longer than this. Held up means slower than this over some seconds, because
// in a queue it moves on by a length now and then. Far away they wait longer.
const WALK=118,SLOW=1.6,PATIENCE=1.5,PER_METRE=.035
// Seconds that the driver keeps the brake on for whoever is next.
const BRAKE=1.6

export function muster(crowd,unit){
  crowd.army??=new Army(crowd)
  return crowd.army.muster(unit)
}

// Off the tailgate, left and right in turn. With something close behind the
// truck they climb over the side boards.
function jump(crowd,unit,squad){
  const i=SQUAD-squad.aboard
  for(let k=0;k<4;k++){
    const side=(i+k)%2?1:-1,over=k>1
    from.set(side*(over?1.55:LEDGE.x),LEDGE.y+(over?.35:0)-unit.s.y*.5,LEDGE.z-(over?1.5+k:0))
    leap.set(side*(over?HURRY:.7),0,over?.3:HURRY)
    if(unit.q){from.applyQuaternion(unit.q);leap.applyQuaternion(unit.q)}
    from.add(unit.p)
    spot.copy(from).addScaledVector(leap,FLIGHT)
    spot.y=pavement(spot.x,spot.z,crowd.arena.craters)
    if(crowd.exitBlocked(spot,.38,unit))continue
    const a=crowd.add(from.clone(),unit.kind,unit)
    a.v.copy(leap)
    a.v.y=HOP
    a.face.copy(leap).setY(0).normalize()
    a.aim.copy(a.face)
    a.airborne=true
    crowd.army.enlist(a,squad)
    standUp(unit)
    return a
  }
  return null
}

// Can the crew of this unit get out here? Traffic, wrecks or a tank in front may
// keep a squad from its place, and then it walks. Nobody gets off on the deck of
// a landing craft, and a bridge has no pavement for people.
export function halted(crowd,unit){
  const {squad}=unit
  if(!squad)return !unit.aboard&&unit.stopped
  const ashore=!unit.aboard&&onLand(unit.p.x,unit.p.z,3)
  if(!ashore)squad.fromX=Infinity
  return ashore&&(unit.stopped||heldUp(crowd,unit,squad))
}
function heldUp({arena,time},{p},squad){
  const {lastKnown}=arena.response,walk=Math.hypot(p.x-lastKnown.x,p.z-lastKnown.z)
  if(walk>WALK){
    squad.fromX=Infinity
    return false
  }
  const patience=PATIENCE+walk*PER_METRE
  if(Math.hypot(p.x-squad.fromX,p.z-squad.fromZ)>SLOW*patience){
    squad.fromX=p.x
    squad.fromZ=p.z
    squad.rolling=time
  }
  return time-squad.rolling>patience
}

// Returns true once the bed is empty. The tailgate comes down first.
export function unload(crowd,unit,job){
  const {time}=crowd,squad=unit.squad
  if(job.opened===undefined){
    job.opened=time
    unit.holdUntil=time+STUCK+BRAKE
    if(unit.gate)openGate(unit)
  }
  if(time<job.next||unit.gate&&!gateOpen(unit)&&time-job.opened<STUCK)return false
  job.next=time+.2
  // Everybody gets off, however full the street is, but never more than MOST.
  if(crowd.army.men.length>=MOST||squad.aboard&&!jump(crowd,unit,squad))return false
  unit.holdUntil=squad.aboard?time+BRAKE:0
  job.next=time+.32+.2*crowd.rng()
  if(squad.aboard)return false
  if(unit.route)unit.route.staged=false
  return true
}

// A convoy starts when it would be the turn of a truck: an armored carrier,
// then the trucks behind it from the same side. Without a vacant place for a
// carrier the first truck brings one of its own, on top of the usual strength. There is
// no fuel for that one once the refinery is gone, see lifelines.js.
const TOGETHER=13,MORE=5
export function nextOfConvoy(response,eligible){
  const t=response.arena.time,truck=eligible.includes('truck')
  let {convoy}=response
  if(convoy&&(!truck||t>convoy.until))convoy=response.convoy=null
  if(!convoy){
    if(eligible[0]!=='truck')return null
    const extra=!eligible.includes('apc')
    const led=extra&&response.lines.dead('fuel')||response.units.some(u=>u.escort&&u.hp>0&&!u.leaving)
    convoy=response.convoy={sequence:response.serial+1,led,calling:false,extra,until:t+TOGETHER}
  }
  convoy.calling=true
  return convoy.led?'truck':'apc'
}
export function escorted(response,kind,unit){
  const {convoy}=response
  convoy.calling=false
  if(!unit)return
  // A long search for a street must not break up the rest.
  convoy.until=Math.max(convoy.until,response.arena.time+MORE)
  if(kind!=='apc'||convoy.led)return
  convoy.led=true
  unit.escort=convoy.extra
}
// Trucks still count while their squads fight on without them.
export const heldOut=crowd=>crowd?.army?.orphans??0
export const roomForSquad=crowd=>(crowd?.army?.strength??0)+SQUAD<=MOST
