import {clamp} from './common.js'
import {MOOD,begin} from './crowd-mood.js'
import {avoidFire} from './fire-avoidance.js'
import {DUTY,think} from './soldier-duty.js'
import {carry,engage} from './soldier-fire.js'
import {flat} from './soldier-march.js'
import {within} from './soldier-rooms.js'

// What a soldier does on every step: where he goes, how low he keeps, and where
// his rifle points. What for is decided in soldier-duty.js.
const {JUMP,SETTLE,RUN,HIDE,PEEK,OPEN,TRAVEL,AID,SEARCH,FLEE,DOOR,STORM}=DUTY
const PACES={[RUN]:4.7,[HIDE]:2.4,[PEEK]:2.6,[TRAVEL]:4,[AID]:4.6,[SEARCH]:2.3,[FLEE]:5.3,[DOOR]:3.6,[STORM]:2.7}
const CATCH_UP=4.4,FASTEST=5.4
const THINK=.26,BESIDE=1.15

// Legs can only brake so hard, see propel() in crowd-motion.js. Whoever runs up
// to his cover slows down in time, or he would slide into it. BRAKE is a little
// less than what the legs can do, and SOFT takes the jolt out of the last step.
const BRAKE=4.4,SOFT=.9,CORNER=1.9
const slowing=(d,onward)=>Math.sqrt(2*BRAKE*d+(onward+SOFT)**2)-SOFT
// Goes toward the goal and stops `short` of it. Returns the distance.
function walk(a,s,wish,short=0){
  const {goal,duty}=s,pace=(duty===SEARCH&&s.behind?CATCH_UP:PACES[duty])*(.94+.12*a.trait)
  wish.set(goal.x-a.p.x,0,goal.z-a.p.z)
  const d=wish.length()
  if(d<short+.06)wish.set(0,0,0)
  else wish.multiplyScalar(Math.min(pace,slowing(d-short,s.onward))/d)
  return d
}
// The pace for a turn from one leg of the way into the next.
function cornering(p,q,next){
  const x=q.x-p.x,z=q.z-p.z,u=next.x-q.x,w=next.z-q.z
  const cos=(x*u+z*w)/Math.sqrt(Math.max(1e-6,(x*x+z*z)*(u*u+w*w)))
  return CORNER+(cos>0?(FASTEST-CORNER)*cos*cos:0)
}
// The points of a planned way, one after another. Along the streets there is
// room at every corner.
function follow(a,s){
  s.onward=s.node?FASTEST:0
  if(!s.steps)return
  if(s.step<s.steps-1&&flat(a.p,s.way[s.step])<.5)s.step++
  s.goal.copy(s.way[s.step])
  // A way around something ends in the middle of a street, and he goes on.
  s.onward=s.step<s.steps-1?cornering(a.p,s.goal,s.way[s.step+1]):s.duty===TRAVEL||s.duty===SEARCH?CORNER:0
}
const steady=(value,wanted,rate)=>value+clamp(wanted-value,-rate,rate)
function posture(a,dt,crouch,prone=0,lean=0){
  a.crouch=steady(a.crouch,crouch,dt*4.2)
  a.prone=steady(a.prone,prone,dt*2.4)
  a.lean=steady(a.lean,lean,dt*3.5)
}

function hiding(army,a,s,eye,dt,wish){
  const {post}=s,{threat}=army
  s.goal.copy(post.hide)
  const there=walk(a,s,wish)<.3
  // Behind a wall he stands, behind anything lower he kneels.
  posture(a,dt,post.tall&&!s.reloadUntil?.12:1)
  // What he saw a moment ago is no longer in front of the muzzle on the way back.
  if(there&&s.sees&&!s.reloadUntil)engage(army,a,s,eye,dt)
  else carry(a,s,threat.x-a.p.x,threat.z-a.p.z,dt,s.reloadUntil?null:-.34)
}
function peeking(army,a,s,eye,dt,wish){
  const {post}=s
  s.goal.copy(post.peek)
  const there=walk(a,s,wish)<.6
  posture(a,dt,there&&!post.tall&&a.trait<.55?1:0,0,there&&post.tall?-post.side:0)
  engage(army,a,s,eye,dt)
}
// Nothing to hide behind. Under fire he drops flat.
function exposed(army,a,s,eye,dt){
  const down=s.pressed||a.prone>.5&&s.now-s.since<1.6
  s.goal.copy(a.p)
  posture(a,dt,down?0:1,down?1:0)
  engage(army,a,s,eye,dt)
}
// Someone who is looked after gets over the shock sooner.
function aiding(army,a,s,eye,dt,wish){
  const b=s.friend
  walk(a,s,wish,s.step<s.steps-1?0:BESIDE-.2)
  if(flat(a.p,b.p)>=BESIDE){
    posture(a,dt,.3)
    carry(a,s,wish.x,wish.z,dt)
    return
  }
  wish.set(0,0,0)
  posture(a,dt,1)
  a.aiming=false
  if(a.act!==MOOD.TREATING)begin(a,MOOD.TREATING,4,b.p)
  a.wait=1
  if(!b.injury)return
  b.injury.pause-=dt*1.4
  b.injury.remaining-=dt*1.4
}
function waiting(army,a,s,eye,dt){
  const {threat}=army
  posture(a,dt,.6)
  carry(a,s,threat.x-a.p.x,threat.z-a.p.z,dt,-.44)
}
function moving(army,a,s,eye,dt,wish){
  walk(a,s,wish)
  posture(a,dt,s.pressed?.5:.12)
  carry(a,s,wish.x,wish.z,dt)
}
// Weapon up, and from one side of the street to the other at every stop.
function searching(army,a,s,eye,dt,wish){
  const {threat}=army
  if(walk(a,s,wish)>=.6){
    posture(a,dt,.12)
    carry(a,s,wish.x,wish.z,dt,-.16)
    return
  }
  posture(a,dt,s.duty===DOOR?.6:.12)
  const angle=Math.atan2(threat.x-a.p.x,threat.z-a.p.z)+Math.sin(s.now*1.3+a.trait*9)*1.1
  carry(a,s,Math.sin(angle),Math.cos(angle),dt,-.05)
}
// From door to door inside a building. The first man of a pair kneels, so that
// the second one can fire over him.
function storming(army,a,s,eye,dt,wish){
  const {threat}=army,still=walk(a,s,wish)<.3
  if(s.sees&&!s.reloadUntil&&!s.steps){
    posture(a,dt,s.index&1?.08:1)
    engage(army,a,s,eye,dt)
    return
  }
  posture(a,dt,s.reloadUntil?1:.12)
  if(!still)carry(a,s,wish.x,wish.z,dt,-.06)
  else{
    const angle=Math.atan2(threat.x-a.p.x,threat.z-a.p.z)+Math.sin(s.now*2.6+a.trait*9)*.8
    carry(a,s,Math.sin(angle),Math.cos(angle),dt,s.reloadUntil?null:-.06)
  }
}
const acts={[JUMP]:waiting,[SETTLE]:waiting,[HIDE]:hiding,[PEEK]:peeking,[OPEN]:exposed,[AID]:aiding,
  [RUN]:moving,[TRAVEL]:moving,[FLEE]:moving,[SEARCH]:searching,[DOOR]:searching,[STORM]:storming}

export function maneuver(army,a,eye,dt,wish){
  const s=a.soldier,{crowd}=army
  s.now=crowd.time
  if(s.inside&&!a.indoor&&within(s.inside,a.p)){
    a.indoor=s.inside
    crowd.indoors++
  }
  if(s.now>=s.thinkAt){
    s.thinkAt=s.now+THINK*(.8+.4*a.trait)
    think(army,a,s)
  }
  follow(a,s)
  wish.set(0,0,0)
  acts[s.duty](army,a,s,eye,dt,wish)
  // Nobody gets up and lies down again just to make room.
  if(a.prone>.15)wish.set(0,0,0)
  if(crowd.nearFire(a.p))avoidFire(crowd,a,wish)
  crowd.avoid(a,wish,false)
  wish.clampLength(0,FASTEST)
}
