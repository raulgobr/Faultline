import R from '@dimforge/rapier3d-simd-compat'
import {vec,quat,clamp,damp,UP} from './common.js'
import {gravity} from './physics.js'
import {shedRotor} from './fleet.js'
import {headingOf} from './pilot-tools.js'
import {WATER,onLand} from './world.js'
import {ceilingOver,isSolid,knock,slowAtEdge,tellEdge} from './pilot-air-tools.js'

// How the player's helicopter flies. The body stays an ordinary one that the solver
// moves. The rotor lifts it along its own axis, so it has to lean before it gets
// anywhere, and it goes on for a while when the keys are released.
const SPOOL=2.3             // seconds until the rotor carries
const READY=.82             // of its speed, from which on it does
const CRUISE=45,DASH=70,SLIP=.6,ASTERN=.5
const CLIMB=13,SINK=-11     // m/s
const DRAG=.045             // m/s2 for each m/s
const LEAN=.5,LEAN_MORE=.62 // radians by which it tilts at most
const PUSH=1.5              // and how much more that is worth than it should be: tilted
                            // any further it would hide what the player aims at
const TURN=1.9              // rad/s
const HALF=1.85             // metres from its middle down to the wheels
const HUB=2.33,DISC=7.15    // the rotor, from the middle of the body
export const FEEL=70        // how far down it looks for the ground
const SPRAY=2.4             // metres above the water at which it stops sinking
const SOFT=4.6,HARD=2.7     // a bump up to this speed is free, and what more costs
const LIMP=-6.4,WHIRL=2.9   // with a broken rotor it sinks and spins this fast
const GRACE=.45             // seconds between two strikes of the blades
const MERCY=8,EASY=8        // seconds after a start, and m/s, up to which the blades only bounce off
const CLEAR=2.4             // metres that the tilted rotor keeps from the ground

export const rotorState=()=>({power:0,down:true,wet:false,rest:0,height:0,floor:vec(),v:vec(),known:false,blades:4,grace:0,spin:0,side:1,
  chop:0,wash:0,keep:null,mercy:0,started:false})

const v=vec(),w=vec(),up=vec(),ask=vec(),lean=vec(),turn=vec(),down=vec(0,-1,0),hub=vec(),away=vec()
const disc=new R.Cylinder(.16,DISC)
let targets=null,own=null
const inReach=c=>{
  const o=targets.get(c.handle)
  return !!o&&o!==own&&!o.rubble&&o.kind!=='person'
}

// The solver has stopped it: a wall, a car or a hard landing.
function bump(arena,craft){
  const {obj:u,flight:s}=craft
  if(!s.known)return
  const loss=away.subVectors(v,s.v).length()
  if(loss<SOFT)return
  away.divideScalar(loss)
  const at=u.p.clone().addScaledVector(away,-1.8)
  arena.emit('impact',at,clamp(1.6+loss*.3,2,6),away.clone(),u)
  craft.strike((loss-SOFT)**2*HARD,at,away.clone())
}
function feel(arena,craft){
  const {obj:u,flight:s}=craft,hit=arena.physics.ray(u.p,down,FEEL,u,true)
  const ground=hit?Math.max(0,hit.dist-HALF):FEEL,sea=onLand(u.p.x,u.p.z)?FEEL:Math.max(0,u.p.y-HALF-WATER)
  s.wet=sea<ground
  s.height=Math.min(ground,sea)
  if(hit)s.floor.copy(hit.p)
  s.level=!!hit&&hit.normal.y>.8
}

// One of the four blades is gone. fleet.js lets all of them go at once.
function breakBlade(arena,u){
  const rest=u.blades.slice(1)
  u.blades=[u.blades[0]]
  shedRotor(arena,u)
  u.blades=rest
  u.rotorShed=false
}
// A blade strike has its own cost. Include its kick in the expected velocity
// so bump() only charges for what the solver stops against the hull.
function recoil({obj:u,flight:s},delta){
  if(!u.body)return
  s.v.add(delta)
  u.body.applyImpulse(delta.multiplyScalar(u.mass),true)
}
// Right after the start, or at the speed of a careful hover, it only gets a shove.
function bounce(arena,craft,p){
  arena.emit('spark',p.clone(),2.2,away.clone())
  turn.copy(away).multiplyScalar(5)
  turn.y=clamp((hub.y-p.y)*2,-2,3)
  recoil(craft,turn)
  craft.strike(8,p.clone(),away.clone())
}
function loseBlade(arena,{obj:u,flight:s}){
  if(s.blades===4){
    s.side=Math.sign(away.x*v.z-away.z*v.x)||1
    arena.emit('notice',u.p.clone(),1,null,{text:'Rotor hit',sub:'It sinks and spins: set it down or get out',tone:'bad'})
  }
  if(--s.blades>1)breakBlade(arena,u)
  else{
    s.blades=0
    shedRotor(arena,u)
  }
}
function clip(arena,craft,p){
  const {flight:s}=craft
  if(arena.time<s.grace)return
  s.grace=arena.time+GRACE
  away.subVectors(hub,p).setY(0)
  if(away.lengthSq()<.01)away.set(0,0,1)
  away.normalize()
  if(s.blades===4&&(arena.time<s.mercy||v.length()<EASY))return bounce(arena,craft,p)
  arena.emit('impact',p.clone(),3.4,away.clone())
  arena.emit('spark',p.clone(),3,away.clone())
  // Whoever cannot be hurt is only pushed away, see strikeCraft() in pilot.js.
  if(!arena.rules?.invulnerable)loseBlade(arena,craft)
  recoil(craft,turn.copy(away).multiplyScalar(5.5))
  craft.strike(62,p.clone(),away.clone())
}
// Whatever is inside the disc is hit by a blade within a twentieth of a second.
function sweepDisc(arena,craft){
  const {obj:u,flight:s}=craft,{scene}=arena.physics
  hub.copy(up).multiplyScalar(HUB).add(u.p)
  targets=arena.physics.targets
  own=u
  const c=scene.intersectionWithShape(hub,u.q,disc,undefined,undefined,undefined,u.body,inReach)
  const o=c&&targets.get(c.handle)
  targets=own=null
  if(!o)return
  const {point}=c.projectPoint(hub,true),p=vec(point.x,point.y,point.z)
  if(isSolid(o))return clip(arena,craft,p)
  if(arena.time<s.chop)return
  s.chop=arena.time+.22
  arena.emit('spark',p,1.6,UP)
  turn.subVectors(p,hub).setY(0).normalize().multiplyScalar(16)
  craft.strike(knock(arena,o,p,turn,.4)*.3,p,UP)
}

// Weight on the wheels and off again.
function settle(arena,craft,controls,dt){
  const {flight:s}=craft
  if(s.down){
    if(controls.rise>0&&s.power>=READY&&s.blades===4){
      s.down=false
      s.rest=0
      s.keep=null
      s.mercy=arena.time+MERCY
    }
    return
  }
  const asks=controls.rise>0||!controls.rise&&(controls.forward||controls.side)
  const still=!s.wet&&s.height<.35&&v.lengthSq()<6&&(s.blades<4||!asks)
  s.rest=still?s.rest+dt:0
  if(s.rest>.22)s.down=true
}

// The way it is asked to go, as a speed.
function steer(arena,craft,controls,yaw,dt){
  const {flight:s,obj:u}=craft,top=(controls.boost?DASH:CRUISE)*(arena.perks?.speed??1),sin=Math.sin(yaw),cos=Math.cos(yaw)
  const ahead=controls.forward*top*(controls.forward<0?ASTERN:1),aside=controls.side*top*SLIP
  ask.set(-sin*ahead+cos*aside,0,-cos*ahead-sin*aside)
  if(slowAtEdge(u.p,ask)>3)tellEdge(arena,craft)
  // Close to the ground it tilts less, or the blades would mow what stands there.
  const tilt=Math.min(controls.boost?LEAN_MORE:LEAN,Math.asin(clamp((s.height+HALF+HUB-CLEAR)/DISC,0,1)))
  const most=PUSH*gravity*Math.tan(tilt)
  // An acceleration from here on, with what the air takes.
  ask.x=(ask.x-v.x)*1.15+v.x*DRAG
  ask.z=(ask.z-v.z)*1.15+v.z*DRAG
  ask.clampLength(0,most)
  if(s.blades<4)ask.multiplyScalar(.35)
}
function climbRate(arena,craft,controls){
  const {flight:s,obj:u}=craft
  if(s.blades<4)return LIMP
  let climb=controls.rise>0?CLIMB:controls.rise<0?SINK:0
  if(controls.boost)climb*=1.3
  // Without a key it holds the height at which it came to rest.
  if(climb)s.keep=null
  else{
    if(s.keep===null&&Math.abs(v.y)<1)s.keep=u.p.y
    if(s.keep!==null)climb=clamp((s.keep-u.p.y)*1.3,-4,4)
  }
  // It touches down gently, however long the key is held, and not at all on water.
  if(s.wet)climb=Math.max(climb,(SPRAY-s.height)*1.1)
  else if(climb<0)climb=Math.max(climb,-1.3-s.height*.85)
  const left=(ceilingOver(u.p.z)-u.p.y)*.4
  if(climb>left){
    climb=left
    if(left<2)tellEdge(arena,craft,true)
  }
  return climb
}

export function flyRotor(arena,player,craft,controls,dt){
  const {obj:u,flight:s}=craft,{body}=u
  v.copy(body.linvel())
  w.copy(body.angvel())
  bump(arena,craft)
  if(player.craft!==craft)return
  feel(arena,craft)
  if(!s.started){
    s.started=true
    arena.emit('rotorStart',u.p.clone(),1,null,u)
  }
  s.power=Math.min(1,s.power+dt/SPOOL)
  up.copy(UP).applyQuaternion(u.q)
  settle(arena,craft,controls,dt)
  const yaw=headingOf(u.q)
  let thrust=0
  if(s.down){
    // The blades turn flat. It stands on its springs and does not slide.
    thrust=s.power*gravity*.25
    if(body.isSleeping()&&s.power<1)body.wakeUp()
  }else{
    steer(arena,craft,controls,yaw,dt)
    const climb=climbRate(arena,craft,controls),lift=gravity+clamp((climb-v.y)*2.8,-8,11)
    lean.set(ask.x/PUSH,lift,ask.z/PUSH).normalize()
    thrust=s.blades?clamp(lift/clamp(up.y,.55,1),0,gravity*2.3)*s.power:0
    // Rolls and pitches towards the lift that it needs, the nose follows the view.
    turn.crossVectors(up,lean).multiplyScalar(5.6)
    let rate=clamp(Math.atan2(Math.sin(player.yaw-yaw),Math.cos(player.yaw-yaw))*3.4,-TURN,TURN)
    if(s.blades<4)rate=s.spin=damp(s.spin,(s.blades?WHIRL:WHIRL*1.4)*s.side,1.1,dt)
    turn.addScaledVector(up,rate)
    w.lerp(turn,1-Math.exp(-dt*(s.blades?6.5:1.2)))
    body.setAngvel(w,true)
  }
  ask.copy(up).multiplyScalar(thrust)
  if(!s.down){
    ask.x*=PUSH
    ask.z*=PUSH
    ask.addScaledVector(v,-DRAG)
  }
  body.applyImpulse(turn.copy(ask).multiplyScalar(u.mass*dt),true)
  // What it should be doing after the next step if nothing is in the way.
  s.v.copy(v).addScaledVector(ask,dt)
  s.v.y-=gravity*dt
  s.known=!s.down
  if(!s.down)sweepDisc(arena,craft)
  if(player.craft!==craft)return
  u.rotorPower=s.power
  craft.throttle=damp(craft.throttle,s.down?.12:clamp(.45+controls.rise*.35+Math.hypot(ask.x,ask.z)*.04,0,1),4,dt)
  craft.speed=Math.hypot(v.x,v.z)
}
