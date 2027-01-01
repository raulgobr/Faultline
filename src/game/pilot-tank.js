import {vec,quat,clamp} from './common.js'
import {chase,stepOut} from './pilot-tools.js'
import {chassis,mountHull,releaseHull,rollHull,rightHull} from './tank-drive.js'
import {guns,workGuns} from './tank-gun.js'
import {ram} from './tank-ram.js'
import {NAMES,leaveStanding,throwOut} from './garage.js'
import {warnOthers} from './car-road.js'
import {leaveTrails} from './car-show.js'

// Tanks and armored carriers, see pilot.js for what a handler has to do. The empty
// ones at the army posts are free to take. A crew is thrown out first.
// About four times what the same vehicle takes in the hands of a crew.
const ARMOR={tank:960,apc:560}
const REACH=5             // metres from the hull within which E works
const cameras={
  tank:{height:2.15,back:11,lift:1.15,reach:5.6},
  apc:{height:2.2,back:10.5,lift:1.1,reach:5.4}
}
// The seat in the turret, from the middle of the vehicle. Enemies aim here.
const seats={tank:vec(0,.95,-.2),apc:vec(0,1.02,-.4)}

// Seconds between two puffs behind the tracks at full speed, and where they rise.
const PUFF=.13,heels={tank:vec(1.43,-1.1,3.1),apc:vec(1.27,-1.25,3)}

// A stop as hard as this, in metres per second, is heard, and what it costs.
const THUD=2.6,BRUISE=.45

const gap=vec(),inverse=quat(),heel=vec()
// Distance from a point to the box of a vehicle, wherever it is turned to.
function outside(u,eye){
  gap.subVectors(eye,u.p).applyQuaternion(inverse.copy(u.q).invert())
  gap.set(Math.max(0,Math.abs(gap.x)-u.s.x*.5),Math.max(0,Math.abs(gap.y)-u.s.y*.5-1),Math.max(0,Math.abs(gap.z)-u.s.z*.5))
  return gap.length()
}
// Not while a landing craft carries it.
const usable=u=>!!chassis[u.kind]&&!!u.body&&u.hp>0&&!u.wrecked&&!u.submerged&&!u.aboard

function nearest(u,eye,best){
  if(Math.abs(u.p.x-eye.x)>12||Math.abs(u.p.z-eye.z)>12||!usable(u))return best
  const dist=outside(u,eye)
  return dist<(best?.dist??REACH)?{obj:u,name:NAMES[u.kind],dist}:best
}

// The tracks throw up dust: a little on asphalt, a lot on rubble.
function raise(arena,craft,dt){
  const {obj:u,state,ground}=craft,pace=Math.abs(ground.speed)
  if(pace<2.5||ground.grip<.3)return
  state.puff=(state.puff??0)+dt*pace/12
  if(state.puff<PUFF)return
  state.puff=0
  state.heel=-(state.heel??1)
  heel.copy(heels[u.kind])
  heel.x*=state.heel
  if(ground.speed<0)heel.z*=-1
  arena.emit('trackDust',heel.applyQuaternion(u.q).add(u.p).clone(),ground.rough<.9?2.2:1,u.v,u)
}

// The solver has stopped the hull: whatever that was did not give way.
const lost=vec(),way=vec()
function thud(arena,craft){
  const {obj:u}=craft,pace=Math.hypot(u.v.x,u.v.z)
  if(pace<THUD)return
  way.copy(u.v).setY(0).divideScalar(pace)
  const loss=-lost.copy(u.body.linvel()).sub(u.v).dot(way)
  if(loss<THUD)return
  const at=u.p.clone().addScaledVector(way,u.s.z*.5)
  arena.emit('impact',at,clamp(1.5+loss*.4,2,5),way.clone().negate(),u)
  craft.strike(loss*loss*BRUISE,at)
}

// Where the bow will be in a moment. The tower there opens, see indoors.js: at full
// speed fifteen metres ahead, so that its rooms are furnished long before the wall breaks.
const LEAD=1.1
function lookAhead({obj:u,speed,bow}){
  bow.set(0,.6,-Math.sign(speed||1)*u.s.z*.5-speed*LEAD).applyQuaternion(u.q).add(u.p)
}

export const armour={
  find(arena,eye){
    let best=null
    if(arena.garage)for(const a of arena.garage)if(a.obj)best=nearest(a.obj,eye,best)
    if(arena.response){
      for(const u of arena.response.units)best=nearest(u,eye,best)
      for(const u of arena.response.parked)best=nearest(u,eye,best)
    }
    return best
  },
  enter(arena,player,u){
    if(!usable(u))return null
    if(!u.offDuty)throwOut(arena,u)
    arena.response?.surrender?.(u)
    // A tank that drives off with a stranger is worth a patrol.
    arena.response?.report?.(0)
    const velocity=vec().copy(u.body.linvel())
    Object.assign(u,{military:true,offDuty:true,dislodged:true,stopped:false,reversing:false,route:null,crew:null,
      driven:true,settleAt:0,settle:0,fired:0})
    u.v??=vec()
    u.mount=guns[u.kind].mount
    mountHull(arena,u,velocity)
    const maxHp=ARMOR[u.kind]
    return {maxHp,hp:Math.max(1,maxHp*u.hp/(u.maxHp||u.hp)),armed:true,muzzleSpeed:guns[u.kind].speed,carry:0,v:vec(),bow:u.p.clone(),horn:0,look:0,
      gun:{wait:.4,pause:0,rounds:0,asked:0,off:0,ready:0,limited:false},state:{}}
  },
  step(arena,player,craft,controls,dt){
    const u=craft.obj,{state}=craft
    thud(arena,craft)
    if(player.craft!==craft)return
    if(!rightHull(arena,u,dt,state)){
      craft.ground=rollHull(arena,u,controls,dt,state)
      ram(arena,u,craft.ground,controls.forward,!!controls.side,dt,state)
      raise(arena,craft,dt)
      leaveTrails(arena,craft.obj,state,heels[u.kind].x,heels[u.kind].z*(craft.ground?.speed<0?-1:1))
      warnOthers(arena,craft,dt)
    }
    u.v.copy(u.body.linvel())
    craft.v.copy(u.v)
    craft.speed=craft.ground?.speed??0
    craft.throttle=(state.throttle??0)*(controls.boost?1:.78)*(controls.forward<0?-1:1)
    u.speed=Math.abs(craft.speed)
    u.reversing=craft.speed<0
    u.viewDistance=craft.eye.distanceTo(u.p)
    workGuns(arena,player,craft,controls,dt)
    player.eye.copy(seats[u.kind]).applyQuaternion(u.q).add(u.p)
    lookAhead(craft)
    // What it cost to break a column, last of all: at zero the player is out of it.
    const {jolt}=state
    state.jolt=0
    if(jolt)craft.strike(jolt,u.p.clone())
  },
  view(player,craft,view,arena){
    chase(arena,craft,view,cameras[craft.obj.kind])
  },
  leave(arena,player,craft){
    const u=craft.obj
    u.driven=false
    u.mount=null
    u.speed=u.fired=0
    if(u.body){
      u.hp=clamp(u.maxHp*craft.hp/craft.maxHp,1,u.maxHp)
      releaseHull(arena,u)
      arena.physics.sync()
      if(!craft.thrown)leaveStanding(arena,player,u)
    }
    stepOut(arena,player,u)
  }
}
