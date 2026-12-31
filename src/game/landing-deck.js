import {Euler} from 'three'
import {UP,clamp,quat,vec} from './common.js'
import {onLand} from './world.js'
import {DECK,HINGE,RAMP,WELL} from './landing-model.js'
import {quayHeight} from './slipway.js'
import {blame} from './score.js'

// The deck of a landing craft: where vehicles stand on it, how the ramp hangs
// and how they roll over it to the street. A vehicle on board has
//   aboard  its craft      deck  metres from the middle of the craft
// and keeps its body, so it can be aimed, shot at and destroyed as usual.
const GAP=.9,CLEARANCE=.035
// Angle of the raised ramp, and what it hangs at with no quay below it.
const RAISED=1.5,LOOSE=-.12
// Half the wheelbase, as a share of the length.
export const AXLE=.31
const zAxis=vec(0,0,1),level=quat(),tilt=quat(),angles=new Euler(0,0,0,'YXZ'),point=vec()

export function moveBody(o){
  if(!o.body)return
  o.body.setNextKinematicTranslation(o.p)
  o.body.setNextKinematicRotation(o.q)
}

// --- the ramp -------------------------------------------------------------------

// Metres from the quay to the middle of a craft whose ramp just reaches it.
export const berthOf=slip=>HINGE+(slip.sill?slip.sill-.35:-.5)+Math.sqrt(RAMP*RAMP-(slip.rise+1)**2)

// Lowered, it lies on the quay whatever the swell does with the hull.
export function hang(o){
  const {gate,slip}=o
  if(!gate)return
  gate.p.set(HINGE,DECK,0).applyQuaternion(o.q).add(o.p)
  const rest=slip?Math.asin(clamp((slip.rise-gate.p.y)/RAMP,-.45,.45)):LOOSE
  o.angle=RAISED+(rest-RAISED)*o.ramp
  gate.q.copy(o.q).slerp(level.setFromAxisAngle(UP,o.yaw),o.ramp).multiply(tilt.setFromAxisAngle(zAxis,o.angle))
  gate.v.copy(o.v)
  moveBody(gate)
}
// It falls faster and faster and lands with a bang. Returns true at that moment.
export function lower(o,dt){
  if(o.ramp===1)return false
  o.falling+=2.4*dt
  o.ramp=Math.min(1,o.ramp+o.falling*dt)
  if(o.ramp<1)return false
  o.falling=0
  return true
}
export const raise=(o,dt)=>{o.ramp=Math.max(0,o.ramp-.36*dt)}
// The outer lip of the ramp in the world.
export const lip=(o,out)=>out.set(RAMP,0,0).applyQuaternion(o.gate.q).add(o.gate.p)

// --- vehicles on board -------------------------------------------------------------

export const fits=(o,u)=>o.room-u.s.z>WELL.from+.1
// Behind the last one. Who comes first stands at the bow and leaves first.
export function board(o,u){
  u.aboard=o
  u.deck=o.room-u.s.z*.5
  o.room-=u.s.z+GAP
  u.route=null
  u.speed=u.tries=0
  u.stopped=false
  u.v=vec()
  o.cargo.push(u)
  u.p.set(u.deck,0,0).applyQuaternion(o.q).add(o.p)
  ride(o,u,Math.cos(o.yaw),-Math.sin(o.yaw))
  return true
}
// Height of whatever carries a wheel: deck, ramp, or the quay behind it.
function surface(o,x,z){
  const {slip,p,q}=o,cos=Math.cos(o.yaw),sin=Math.sin(o.yaw)
  const local=(x-p.x)*cos-(z-p.z)*sin
  if(local<=HINGE||!o.gate)return p.y+local*2*(q.x*q.y+q.w*q.z)+DECK*(1-2*(q.x*q.x+q.z*q.z))
  const reach=RAMP*Math.cos(o.angle)
  if(!slip||local<HINGE+reach)return o.gate.p.y+(local-HINGE)*Math.tan(Math.min(o.angle,.5))
  return quayHeight(slip,(x-slip.x)*slip.dx+(z-slip.z)*slip.dz)
}
// Stand a vehicle on both of its axles, heading (fx, fz). On deck it rolls with
// the hull, on the quay it does not.
export function ride(o,u,fx,fz){
  const {p,s}=u,half=s.z*AXLE,{q}=o
  const front=surface(o,p.x+fx*half,p.z+fz*half),rear=surface(o,p.x-fx*half,p.z-fz*half)
  const local=(p.x-o.p.x)*Math.cos(o.yaw)-(p.z-o.p.z)*Math.sin(o.yaw)
  const share=clamp((HINGE+1-local+half)/(2*half),0,1)
  p.y=(front+rear)*.5+s.y*.5+CLEARANCE
  angles.set(Math.atan2(front-rear,2*half),Math.atan2(-fx,-fz),2*(q.y*q.z-q.w*q.x)*share)
  u.q.setFromEuler(angles)
}
// Everybody who is still standing on the deck.
export function carry(o){
  const {cargo}=o,cos=Math.cos(o.yaw),sin=Math.sin(o.yaw)
  for(let i=cargo.length-1;i>=0;i--){
    const u=cargo[i]
    // A wreck lies on the deck as a loose body, or has gone over the side.
    if(!(u.hp>0)||!u.body){
      u.aboard=null
      cargo.splice(i,1)
      continue
    }
    u.p.set(o.p.x+cos*u.deck,u.p.y,o.p.z-sin*u.deck)
    ride(o,u,cos,-sin)
    u.v.copy(o.v)
    u.v.x+=cos*u.speed
    u.v.z-=sin*u.speed
    moveBody(u)
  }
}
// A vehicle that already follows its road still has wheels on the ramp. The
// road planner knows the way, not the height. Returns true once it is on the
// street with both axles.
export function roll(o,u){
  const {q,p,s}=u,{slip}=o
  let fx=-2*(q.x*q.z+q.y*q.w),fz=2*(q.x*q.x+q.y*q.y)-1
  const k=1/(Math.hypot(fx,fz)||1)
  fx*=k
  fz*=k
  ride(o,u,fx,fz)
  moveBody(u)
  const half=s.z*AXLE,inland=(p.x-slip.x)*slip.dx+(p.z-slip.z)*slip.dz
  return inland-Math.abs(fx*slip.dx+fz*slip.dz)*half>Math.max(4.6,slip.rim+.4)
}

// The ramp is gone. Whoever has most of his weight on land stays there.
export function ground({slip},u){
  const {p,s}=u
  if((p.x-slip.x)*slip.dx+(p.z-slip.z)*slip.dz<s.z*.12)return false
  p.y=s.y*.5+CLEARANCE
  return true
}

// The hull goes down. What lives on its deck slides with it into the water,
// where arena.step counts it. Nobody is paid for what the city sinks itself.
export function spill(arena,o){
  for(const u of o.cargo){
    if(!(u.hp>0)||!u.body)continue
    if(o.unpaid){
      blame(arena,true,()=>arena.response?.damage(u,point.copy(u.p),u.hp))
      continue
    }
    arena.activate(u)
    u.dislodged=true
    u.speed=0
    u.body.setLinvel(o.v,true)
  }
}
// The water has closed over the craft. Whoever got off it is on his own.
export function forsake(arena,o){
  for(const u of o.cargo){
    u.aboard=null
    if(u.hp>0&&u.body&&u.p.y<0&&!onLand(u.p.x,u.p.z))
      blame(arena,o.unpaid,()=>arena.response?.damage(u,point.copy(u.p),u.hp))
  }
  o.cargo.length=0
}
