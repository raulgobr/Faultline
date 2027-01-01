import {clamp} from './common.js'
import {sidesAt} from './pilot-air-tools.js'
import {labour} from './fleet-motion.js'
import {touch} from './boat-contact.js'

// How a boat answers its engine and its rudder once it has left its course. The
// hull has a velocity of its own: the propeller pushes along the keel, the rudder
// only turns the keel, and the water slowly brings the velocity round to it. That
// is where the drift in a turn and the long way to a stop come from.
//   top     m/s at full power      pull   m/s² from a standstill at full power
//   astern  share of the pull when the engine runs backwards
//   radius  metres of the tightest turn at low speed
//   bite    most m/s² that the rudder holds against, which widens a fast turn
//   lag     seconds until the hull follows the rudder
//   wash    share of the top speed that the propeller sends over the rudder
//   grip    how fast a slide to the side dies, per second
//   lever, wheel  how fast engine and rudder follow the order, per second
//   pivot   share of the length that the turning point lies ahead of the middle
//   lean    radians per m/s² of a turn, inwards when positive
//   squat   radians that the bow lifts, plane  metres that a fast hull rises
export const helms={
  motorboat:{top:21,pull:5.5,astern:.5,radius:9,bite:9,lag:.3,wash:.25,grip:1.5,lever:2.6,wheel:3.4,pivot:.12,lean:.044,squat:.11,plane:.26},
  launch:{top:13,pull:2,astern:.5,radius:20,bite:4.6,lag:.8,wash:.3,grip:.9,lever:1.1,wheel:1.7,pivot:.18,lean:.034,squat:.05,plane:.12},
  cutter:{top:15,pull:1.4,astern:.55,radius:30,bite:3.6,lag:1.4,wash:.3,grip:.6,lever:.7,wheel:1,pivot:.2,lean:-.024,squat:.022,plane:.05},
  tug:{top:7,pull:.95,astern:.8,radius:13,bite:3,lag:1.3,wash:.6,grip:.7,lever:.7,wheel:1,pivot:.12,lean:-.04,squat:.018,plane:0},
  ferry:{top:9,pull:.42,astern:.65,radius:46,bite:1.6,lag:2.6,wash:.4,grip:.4,lever:.4,wheel:.6,pivot:.22,lean:-.05,squat:.004,plane:0},
  freighter:{top:8.2,pull:.25,astern:.65,radius:84,bite:1,lag:5,wash:.34,grip:.22,lever:.25,wheel:.35,pivot:.24,lean:-.07,squat:.002,plane:0},
  barge:{top:4,pull:.2,astern:.5,radius:60,bite:.6,lag:4,wash:0,grip:.35,lever:1,wheel:1,pivot:0,lean:0,squat:0,plane:0}
}
const CRUISE=.62          // of full power without Shift
const LIMP=.5             // power that is left when the hull is badly holed
const TURNBACK=34         // metres before the end of the harbour where a boat is turned
const EASE=.22            // m/s that it may still go outwards per metre that is left
const REST=.02            // m/s below which a hull without a crew needs no contacts
// Places that a boat remembers of its way, and what lies between two of them in
// metres: at rest, for each m/s, and as a share of its length.
export const MARKS=32
const GAP=1.6,STRETCH=.26,LONG=.05

export const createHelm=()=>({power:0,rudder:0,turn:0,run:0,slip:0,chop:0,hits:new WeakMap(),still:0,horn:0,far:0,
  // The way of its hindmost end: x, z, strength of the wake, time. The latest
  // place comes first. `heading` is -1 for a boat that goes astern.
  track:new Float64Array(MARKS*4),marks:0,heading:1})
export const ordersNone=Object.freeze({side:0,forward:0,rise:0,boost:false})

const share=(rate,dt)=>1-Math.exp(-dt*rate)

// Engine, drag and slide in the frame of the hull.
function propel(boat,h,make,orders,dt){
  const {v}=boat,cos=Math.cos(boat.yaw),sin=Math.sin(boat.yaw)
  const health=!boat.engine?0:boat.hp<boat.maxHp*.46?LIMP:1
  const order=orders.forward*(orders.boost?1:CRUISE)*health
  h.power+=clamp(order-h.power,-dt*make.lever,dt*make.lever)
  h.rudder+=clamp(orders.side-h.rudder,-dt*make.wheel,dt*make.wheel)
  let run=v.x*cos-v.z*sin,slip=v.x*sin+v.z*cos
  const past=run/make.top,drag=make.pull*past*(.25+.75*Math.abs(past))
  run+=(make.pull*h.power*(h.power<0?make.astern:1)-drag)*dt
  slip*=1-share(make.grip,dt)
  v.x=run*cos+slip*sin
  v.z=slip*cos-run*sin
  h.run=run
  h.slip=slip
}
// The rudder works on the water that flows past it, so it needs way on or the
// wash of the propeller. A hull turns about a point ahead of its middle: the
// stern swings out.
function turn(boat,h,make,dt){
  const flow=h.run+Math.max(0,h.power)*make.wash*make.top*Math.max(0,1-Math.abs(h.run)/make.top)
  const goal=-h.rudder*flow/(make.radius+h.run*h.run/make.bite)
  h.turn+=(goal-h.turn)*share(1/make.lag,dt)
  const ahead=boat.s.x*make.pivot*clamp(h.run/3,-1,1)
  boat.p.x+=Math.cos(boat.yaw)*ahead
  boat.p.z-=Math.sin(boat.yaw)*ahead
  boat.yaw+=h.turn*dt
  boat.p.x-=Math.cos(boat.yaw)*ahead
  boat.p.z+=Math.sin(boat.yaw)*ahead
}
// Leans into the turn or out of it, lifts the bow on the way up to speed, and
// slaps over the chop when it is fast.
function carriage(boat,h,make,dt){
  const speed=Math.abs(h.run)/make.top,mix=share(3.2,dt)
  const hump=speed*Math.exp(1-speed*2.6)*2.1+.25*speed,fast=Math.max(0,speed-.35)*make.plane
  h.chop+=dt*(2+Math.abs(h.run)*.42)
  boat.lean+=(clamp(h.turn*h.run*make.lean,-.5,.5)-boat.lean)*mix
  boat.pitch+=(make.squat*(hump*Math.sign(h.run||1)*.6+.35*h.power)+fast*.22*Math.sin(h.chop)-boat.pitch)*mix*1.6
  boat.lift+=(make.plane*speed*speed+fast*.42*Math.sin(h.chop+.9)-boat.lift)*mix*1.6
}
// The sea ends softly: the last metres slow the boat down and bring its bow
// round, back to where it came from.
function fence(boat,h,make,dt){
  const {p,s}=boat,cos=Math.cos(boat.yaw),sin=Math.sin(boat.yaw)
  const wide=(Math.abs(cos)*s.x+Math.abs(sin)*s.z)*.5,deep=(Math.abs(sin)*s.x+Math.abs(cos)*s.z)*.5
  const {left,right,top,bottom}=sidesAt(p)
  edge(boat,h,make,dt,'x',1,right-p.x-wide,cos,sin)
  edge(boat,h,make,dt,'x',-1,p.x-wide-left,cos,sin)
  edge(boat,h,make,dt,'z',1,bottom-p.z-deep,-sin,cos)
  edge(boat,h,make,dt,'z',-1,p.z-deep-top,-sin,cos)
}
// One of its four sides, `room` metres away in the direction `out` of an axis.
// `keel` and `beam` are the parts of the bow's and starboard's direction in it.
function edge(boat,h,make,dt,axis,out,room,keel,beam){
  if(room>TURNBACK)return
  const {v,p}=boat,most=Math.max(room*EASE,-1),ahead=Math.sign(h.run||1),cross=beam*out
  if(v[axis]*out>most)v[axis]+=(most*out-v[axis])*share(2.4,dt)
  if(room<0)p[axis]+=out*room*share(1.5,dt)
  if(keel*out*ahead<=-.15)return
  // Which way round is shorter? Straight at the edge the rudder decides.
  const way=Math.abs(cross)<.12?-(Math.sign(h.rudder)||1):Math.sign(cross)
  // With hardly any way on a small boat still comes round, or it would push against
  // the edge for as long as its engine runs.
  h.turn+=way*ahead*Math.max(1,make.bite*.6,Math.abs(h.run))/(make.radius+6)*(1-Math.max(0,room)/TURNBACK)*dt*1.6
}

// The wake stays where it was made, so it lies on the way that the boat has gone
// and not behind the heading of the moment. fleet-view.js draws it.
function leaveTrack(boat,h,now){
  const {track}=h,{p,v,s}=boat,pace=Math.hypot(v.x,v.z)
  if(h.run*h.heading<-.4){
    h.heading=-h.heading
    h.marks=0
  }
  const back=s.x*.5*h.heading,x=p.x-Math.cos(boat.yaw)*back,z=p.z+Math.sin(boat.yaw)*back
  if(h.marks&&Math.hypot(x-track[0],z-track[1])<GAP+s.x*LONG+pace*STRETCH)return
  track.copyWithin(4,0,(MARKS-1)*4)
  track[0]=x
  track[1]=z
  track[2]=Math.min(1,pace/5)
  track[3]=now
  h.marks=Math.min(MARKS,h.marks+1)
}

// One step of a boat that is not on its course. `orders` are the controls of the
// player, see pilot.js, or ordersNone.
export function advanceHull(arena,boat,orders,dt){
  const h=boat.helm,make=helms[boat.craft],{v,p,push,drift}=boat
  propel(boat,h,make,orders,dt)
  turn(boat,h,make,dt)
  fence(boat,h,make,dt)
  labour(boat,dt)
  p.x+=v.x*dt+drift.x
  p.z+=v.z*dt+drift.z
  drift.set(0,0,0)
  carriage(boat,h,make,dt)
  leaveTrack(boat,h,arena.time)
  const pace=Math.hypot(v.x,v.z)
  // Somebody who lies still can be left alone until something pushes them.
  h.still=pace+Math.abs(h.turn)*boat.s.x+Math.hypot(push.x,push.z)>REST?0:h.still+dt
  if(h.still<1||arena.landings?.length)touch(arena,boat)
  // The waves behind it were made at the speed of a while ago, see sail().
  boat.pace=pace>boat.pace?Math.min(pace,boat.pace+dt*make.pull*1.2):Math.max(pace,boat.pace-dt*.25)
}
