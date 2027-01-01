import {vec,quat,clamp,damp,UP} from './common.js'
import {chase,headingOf,stepOut} from './pilot-tools.js'
import {drives,jolt,putOn,rollOn,takeOff,turnOver} from './wheel-drive.js'
import {bump,clearRoad,warnOthers} from './car-road.js'
import {burnRubber,moveWheels,smoulder} from './car-show.js'
import {crumple} from './traffic.js'
import {abandonCar,retireDriver} from './drivers.js'
import {closeDoor,openDoor} from './car-door.js'
import {useHorn} from './car-horn.js'
import {MOOD,begin,trip} from './crowd-mood.js'
import {blame} from './score.js'
import {rampHealth,rampNames} from './ramp-vehicles.js'
import {quarryHealth,quarryNames} from './areas/quarry-fleet.js'
import {rollOver,rollsOver} from './areas/quarry-roll.js'

// Everything with wheels that the player drives, see pilot.js for what a handler
// has to do. Any car will do, whoever sits in it. Police cars, fire engines and the
// rest of the city's own are free once their crew has got out.
const NAMES={car:'Sedan',cab:'Taxi',suv:'SUV',hatch:'Hatchback',van:'Van',tanker:'Fuel tanker',
  patrol:'Police car',engine:'Fire engine',truck:'Army truck',ambulance:'Ambulance',
  lorry:'Box truck',armytruck:'Army truck',logger:'Log truck',tipper:'Dump truck',straw:'Hay truck',bus:'City bus',camper:'Camper',
  ...rampNames,...quarryNames,tractor:'Tractor',combine:'Harvester',groomer:'Snow groomer'}
// Points of a sound vehicle in the hands of the player.
const HEALTH={car:200,cab:200,suv:240,hatch:180,van:250,tanker:260,patrol:290,ambulance:300,engine:560,truck:480,
  lorry:420,armytruck:480,logger:460,tipper:520,straw:380,bus:480,camper:260,...rampHealth,...quarryHealth,tractor:420,combine:620,groomer:520}
const REACH=3.5           // metres from the body within which Z works
const BROKEN=.94          // a car with this much damage burns
const WEAK=.4             // below this share of its points the engine loses power
const LEAK=.12            // below this one it burns down by itself
const DROWNS=5            // seconds in deep water until it is dead for good
const ROLLING=16          // seconds that a car without a driver is followed
const DOOR=.85
const IDLE=1.1            // seconds without the mouse before the view follows the road

const gap=vec(),inverse=quat(),seat=vec(),wound=vec(),ahead=vec()
// Distance from somebody to the box of a vehicle. Whoever stands on it is at it.
function outside(o,eye){
  gap.subVectors(eye,o.p).applyQuaternion(inverse.copy(o.q).invert())
  gap.set(Math.max(0,Math.abs(gap.x)-o.s.x*.5),Math.max(0,Math.abs(gap.y)-o.s.y*.5-1.7),Math.max(0,Math.abs(gap.z)-o.s.z*.5))
  return gap.length()
}
// Everybody who sat in it has got out. Paramedics come back to their ambulance, and
// from then on it is theirs again.
function deserted(arena,u){
  if(u.care&&!u.care.done)return u.care.empty
  return !!u.offDuty||u.crew?.length===2||!!arena.crowd?.deployed?.has(u)
}
// Not on the deck of a landing craft, which would go on moving it.
function usable(arena,o){
  if(!drives[o.kind]||!o.body||o.aboard||o.wrecked||o.submerged||o.stalled||o.fuse!=null||o===arena.held)return false
  if(!o.vehicle)return o.hp>0&&deserted(arena,o)
  return o.damage<BROKEN
}
function nearestOf(arena,list,eye,dir,best){
  for(const o of list){
    if(Math.abs(o.p.x-eye.x)>10||Math.abs(o.p.z-eye.z)>10||!usable(arena,o))continue
    const dist=outside(o,eye)
    if(dist>REACH)continue
    // Of two in reach, the one in view.
    const rank=dist-(dir?gap.subVectors(o.p,eye).setY(0).normalize().dot(dir):0)
    if(!best||rank<best.rank)best={obj:o,name:NAMES[o.kind],dist,rank}
  }
  return best
}

// The driver is pulled out. Most stumble and run, some stand there and shout.
function pullOut(arena,player,car){
  const {crowd}=arena,quick=Math.abs(car.velocity)>4
  const side=crowd?abandonCar(arena,car,player.eye,true):0
  if(!side){
    retireDriver(arena,car)
    return 0
  }
  const person=crowd.people.at(-1)
  if(quick||person.trait>.4)trip(crowd,person,quick?2.2:1.1+person.trait)
  else begin(person,MOOD.STARTLED,2.6,car.p)
  return side
}
function takeCar(arena,player,car){
  const side=car.occupied?pullOut(arena,player,car):0
  if(car.door)closeDoor(car)
  arena.physics.guides?.touch(car)
  arena.activate(car)
  if(side&&car.damage<.3)openDoor(car,side)
  car.nerve=null
  car.sway=car.lean=0
  car.driven=true
  const maxHp=HEALTH[car.kind]
  return {maxHp,hp:maxHp*Math.max(.05,1-car.damage/BROKEN),dents:car.damage,shut:side?arena.time+DOOR:0}
}
function takeUnit(arena,u){
  if(!u.offDuty)arena.response?.report?.(0)
  arena.response?.surrender?.(u)
  // Its lights go on flashing. What has none is off duty, and a squad that fights on
  // without its truck still counts, see soldiers.js.
  Object.assign(u,{military:true,offDuty:!u.strobes?.length,dislodged:true,stopped:false,reversing:false,leaving:false,
    route:null,crew:null,fired:0,settle:0,settleAt:0})
  if(u.gate)u.gate.wanted=0
  u.v??=vec()
  arena.activate(u)
  const maxHp=HEALTH[u.kind]
  return {maxHp,hp:maxHp*clamp(u.hp/(u.maxHp||u.hp),.05,1),dents:0,shut:0}
}

// Hits by the city are points already. Dents of a crash are counted here.
function countDents(arena,craft){
  const {obj}=craft
  if(obj.vehicle){
    const fresh=obj.damage-craft.dents
    craft.dents=obj.damage
    // The fuse is lit: out of it, before it goes up.
    if(obj.fuse!=null||obj.damage>BROKEN)craft.strike(Infinity,obj.p)
    else if(fresh>0)craft.strike(fresh/BROKEN*craft.maxHp,obj.p)
    return
  }
  const share=crash(arena,obj)
  if(share)craft.strike(share*craft.maxHp,wound,ahead.clone().negate())
}
// Vehicles of the city keep no dents. Returns the share of its points that a crash
// has cost since the last step, by the rule for cars.
function crash(arena,obj){
  const hit=jolt(obj)
  if(hit<2.4)return 0
  const severity=hit*hit/278*.55
  ahead.copy(obj.tyres.expected).normalize()
  wound.copy(obj.p).addScaledVector(ahead,obj.s.z*.45)
  arena.emit('crumple',wound.clone(),clamp(severity*6,.65,7),ahead.clone().negate(),obj)
  return severity/BROKEN
}
// What is left of the engine: it loses breath, misfires, and burns at the end.
function engineOf(arena,craft,dt){
  const share=craft.hp/craft.maxHp
  if(share<LEAK){
    if(!craft.burning){
      craft.burning=true
      arena.emit('fire',craft.obj.p.clone(),1.1,null,craft.obj)
    }
    craft.strike(craft.maxHp*LEAK*dt/7,craft.obj.p)
  }
  const left=Math.min(share,breath(arena,craft,dt))
  if(craft.obj.stalled)return 0
  if(left>WEAK)return 1
  const cough=Math.sin(arena.time*23)*Math.sin(arena.time*7.1)
  return cough>.35+left?.15:.45+left
}
// In the deep water of a crater it stutters more and more. Back on dry ground it recovers.
function breath(arena,craft,dt){
  const {obj}=craft,deep=!!arena.utilities?.water.swamps(obj)
  craft.wet=deep?craft.wet+dt:Math.max(0,craft.wet-dt)
  if(craft.wet>DROWNS&&!obj.stalled){
    obj.stalled=arena.time
    arena.emit('notice',obj.p.clone(),1,null,{text:'The engine has drowned',sub:'It will not start again: get out',tone:'bad'})
  }
  return craft.wet?WEAK*(1-craft.wet/DROWNS):1
}

// The view turns with the car (`carry`). Left alone, it comes round behind it and
// looks into the curve a little.
function followRoad(player,craft,controls,dt){
  const {obj}=craft,{speed}=obj.tyres
  if(Math.abs(player.dx||0)+Math.abs(player.dy||0)>4e-4||controls.fire||craft.mark)craft.idle=0
  else craft.idle+=dt
  const spin=obj.body.angvel().y,lean=speed>2?clamp(spin*.2,-.2,.2):0
  const before=craft.lean
  craft.lean=damp(craft.lean,lean,2.6,dt)
  player.yaw+=craft.lean-before
  if(craft.idle<IDLE||Math.abs(speed)<2.5)return
  const wanted=headingOf(obj.q)+craft.lean-player.yaw
  const ease=1-Math.exp(-dt*Math.min(2.2,(craft.idle-IDLE)*2.4))
  player.yaw+=Math.atan2(Math.sin(wanted),Math.cos(wanted))*ease
  player.pitch+=(-.1-player.pitch)*ease*.7
}

// Seen from the roof, so that shots leave the car and the enemy has a clear target.
function seatOf(obj,out){
  return out.set(0,obj.s.y*.5+.3,-obj.s.z*.06).applyQuaternion(obj.q).add(obj.p)
}

// `arena.rolling` holds every car that stands on its own tyres. Without a driver it
// rolls on until it stands, or until the city takes it away. See arena.step().
const free={side:0,forward:0,power:0,hand:false,loose:false}
const clearWay=(arena,craft,dt)=>rollsOver(craft.obj)?rollOver(arena,craft.obj,dt):clearRoad(arena,craft,dt)
const gone=o=>!o.tyres||!o.body||o.wrecked||o.submerged||o.hp<=0
export function rollOut(arena,dt){
  const list=arena.rolling
  for(let i=list.length-1;i>=0;i--){
    const {obj}=list[i]
    if(obj===arena.physics.driven||!gone(obj)&&coast(arena,list[i],dt))continue
    letStand(arena,obj)
    list.splice(i,1)
  }
}
function coast(arena,{obj,craft,until},dt){
  const {tyres}=obj,share=obj.vehicle?0:crash(arena,obj)
  if(share)blame(arena,true,()=>arena.response?.damage(obj,wound,share*obj.maxHp,ahead))
  if(gone(obj))return false
  clearWay(arena,craft,dt)
  rollOn(arena,obj,free,dt)
  obj.velocity=tyres.speed
  obj.v.copy(obj.body.linvel())
  moveWheels(arena,obj,dt)
  return arena.time<until&&(Math.abs(tyres.speed)>.3||tyres.grounded<.5)
}
function letStand(arena,obj){
  moveWheels(arena,obj,0,true)
  takeOff(arena,obj)
  if(!obj.vehicle)obj.speed=0
}

export const wheels={
  find(arena,eye,dir){
    let best=nearestOf(arena,arena.cars,eye,dir,null)
    if(arena.garage)for(const a of arena.garage)if(a.obj)best=nearestOf(arena,[a.obj],eye,dir,best)
    // Units that the player has driven before are in no list of the response.
    for(const o of arena.active)if(o.military&&!o.vehicle)best=nearestOf(arena,[o],eye,dir,best)
    if(arena.response){
      best=nearestOf(arena,arena.response.units,eye,dir,best)
      best=nearestOf(arena,arena.response.parked,eye,dir,best)
    }
    return best&&{obj:best.obj,name:best.name,dist:best.dist}
  },
  enter(arena,player,obj){
    if(!usable(arena,obj))return null
    const rolling=arena.rolling??=[],i=rolling.findIndex(a=>a.obj===obj)
    if(i>=0){
      letStand(arena,obj)
      rolling.splice(i,1)
    }
    const craft=obj.vehicle?takeCar(arena,player,obj):takeUnit(arena,obj)
    putOn(arena,obj)
    rolling.push({obj,craft,until:0})
    seatOf(obj,player.eye)
    return Object.assign(craft,{carry:1,v:vec(),idle:IDLE,lean:0,burning:false,horn:0,look:0,rub:0,smoke:0,wet:0})
  },
  step(arena,player,craft,controls,dt){
    const {obj}=craft
    countDents(arena,craft)
    if(player.craft!==craft)return
    useHorn(arena,craft,controls.second)
    const power=engineOf(arena,craft,dt)
    if(player.craft!==craft)return
    if(!turnOver(obj,!!controls.forward,dt)){
      if(obj.tyres.struck)bump(arena,craft)
      clearWay(arena,craft,dt)
      if(player.craft!==craft)return
      rollOn(arena,obj,{side:controls.side,forward:controls.forward,power,hand:controls.rise>0,loose:controls.boost},dt)
    }
    const {tyres}=obj
    craft.v.copy(obj.body.linvel())
    obj.v.copy(craft.v)
    craft.speed=tyres.speed
    craft.throttle=tyres.throttle
    craft.gear=tyres.speed<-.5?-1:tyres.gear
    craft.revs=tyres.revs
    craft.slide=tyres.sliding
    obj.velocity=tyres.speed
    if(craft.shut&&arena.time>craft.shut){
      closeDoor(obj)
      craft.shut=0
    }
    moveWheels(arena,obj,dt)
    burnRubber(arena,craft,dt)
    smoulder(arena,craft,dt)
    warnOthers(arena,craft,dt)
    followRoad(player,craft,controls,dt)
    seatOf(obj,player.eye)
    arena.ramp?.drive(craft,controls,dt)
  },
  view(player,craft,view,arena){
    const {s}=craft.obj,frame=craft.frame??={height:s.y*.5+.45,back:3.9+s.z*.95,lift:.2+s.y*.22,reach:s.z*.5+.9}
    chase(arena,craft,view,frame)
  },
  leave(arena,player,craft){
    const {obj}=craft
    if(craft.shut)closeDoor(obj)
    if(obj.body){
      if(!obj.vehicle){
        obj.hp=clamp(obj.maxHp*craft.hp/craft.maxHp,1,obj.maxHp)
        obj.offDuty=true
      }
      arena.physics.sync()
      arena.rolling.find(a=>a.obj===obj).until=arena.time+ROLLING
    }
    stepOut(arena,player,obj)
    // Whoever jumps off at speed runs on for a few steps.
    const speed=craft.v.length()
    if(speed<3||player.flying)return
    player.velocity.copy(craft.v).setY(0).setLength(Math.min(9,speed*.5))
    player.arrival=Math.max(player.arrival,Math.min(1.2,speed*.05))
  },
  // The player has been thrown clear. It goes up a moment later, like any other.
  wreck(arena,obj,p,dir){
    takeOff(arena,obj)
    if(!obj.body)return
    if(obj.military)arena.response?.damage(obj,p,Infinity,dir)
    else{
      obj.unpaid=true
      arena.ignite(obj,.3)
    }
  },
  // A shell leaves a dent as well.
  hurt(arena,player,craft,amount,p,dir){
    const {obj}=craft,share=amount/craft.maxHp
    if(!obj.vehicle||!Number.isFinite(share)||share<.08||p===obj.p)return
    crumple(obj,p,(dir??UP).clone().negate(),Math.min(.35,share))
    arena.physics.reshape(obj)
    craft.dents=obj.damage
  }
}
