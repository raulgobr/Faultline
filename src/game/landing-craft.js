import {UP,clamp,placed,quat,vec} from './common.js'
import {WATER} from './world.js'
import {afloat,carryFires,crafts,labour,settle} from './fleet-motion.js'
import {FLEET,GUN,HINGE,RAMP,WELL,landerParts,rampParts} from './landing-model.js'
import {CRUISE,THRUST,along,backing,departure,distantCourse,free,hiddenCourse,idleCourse,inbound,lay,off,paceAt,unseen} from './landing-course.js'
import {AXLE,berthOf,board,carry,fits,forsake,ground,hang,lip,lower,moveBody,raise,roll,spill} from './landing-deck.js'
import {clashes,forecast,giveWay} from './landing-traffic.js'
import {passable,slips,sound} from './slipway.js'
import {cover} from './spawn-sight.js'
import {ashore} from './arrivals.js'
import {sightRange} from './visibility.js'
export {slips}

// Landing craft bring vehicles over the water when no bridge is left. A craft
// comes in from where nobody looks, puts its ramp on a slipway, lets its cargo
// drive off and goes home. It is hit, burns and sinks like any other boat, see
// boat-damage.js, and lies in arena.landings while there is anything of it.
//   stage  what it is doing, one of the functions below
//   track  the course it follows      at, speed  metres along it, and per second
//   ramp   0 raised, 1 on the quay    gate  the ramp itself, a body of its own
//   cargo  vehicles on deck, the first one at the bow     rolling  on the way off
//   most   the speed limit of its stage     away  its slip is free for others
//   failed slips from which its cargo found no way
const ASTERN=4.6,HOME=11,FULL_ASTERN=3,SWING=.55
// Seconds for which a craft waits for more cargo, and for which it still takes
// some on board as long as nobody can see it.
const WAIT=2.2,BOARDING=6
// Seconds for which a call waits for a way in that nobody can see, and after
// which it counts as a new call.
const UNSEEN=9,LAPSED=5
// Seconds that the road planner gets for one vehicle before another slip is
// tried, and metres between targets that one craft can serve.
const PATIENCE=5,NEAR=170
// A craft that cannot get rid of its cargo goes home after this many slips, or
// after this many seconds. Whoever puts out fires is wanted without a star.
const MISSES=3,LONGEST=160,RESCUE={engine:true,ambulance:true}
// With no way to the target a vehicle makes for a place nearer to its slip and
// looks for the rest of the way from there. These are the shares of the
// distance that it tries, from metres behind the edge on.
const SHARES=[1,.66,.33,0],BEHIND=68
// Seconds for which a craft stays at the quay until its way out is clear, and
// for which it waits for a ship that lies across its course.
const LINGER=14,HELD=6
const way={x:0,z:0,fx:0,fz:0},heading={fx:0,fz:0},place={x:0,z:0},muzzle=vec(),line=vec()
let serial=0

const eyeOf=arena=>(arena.response?.player??arena.trafficGrid?.player)?.eye
const bow=o=>{
  heading.fx=Math.cos(o.yaw)
  heading.fz=-Math.sin(o.yaw)
  return heading
}

// --- the call ---------------------------------------------------------------------

// Close to the target, but not under the nose of the player.
function rank(arena,slip,target){
  const eye=eyeOf(arena),far=Math.hypot(slip.x-target.x,slip.z-target.z)
  if(!eye)return far
  const near=Math.hypot(slip.x-eye.x,slip.z-eye.z)
  return far+(near<48?160:near<85?45:0)
}
const TRIES=6
const calls=new WeakMap()
function canWait(arena){
  const t=arena.time,call=calls.get(arena),since=call&&t-call.last<LAPSED?call.since:t
  calls.set(arena,{since,last:t})
  return t-since<UNSEEN
}
function plan(arena,target){
  const list=slips(arena).map(slip=>({slip,cost:rank(arena,slip,target)})).sort((a,b)=>a.cost-b.cost)
  if(!list.length)return null
  const others=forecast(arena),clear=delay=>course=>!clashes(course,others,CRUISE,delay)
  for(let i=0;i<list.length&&i<TRIES;i++){
    const {slip}=list[i],course=hiddenCourse(arena,slip,berthOf(slip),clear(WAIT))
    if(!course)continue
    calls.delete(arena)
    return {slip,course,hidden:true}
  }
  if(canWait(arena))return null
  const {slip}=list[0],course=distantCourse(slip,berthOf(slip),eyeOf(arena),clear(0))
  return course&&{slip,course,hidden:false}
}
// Four craft with figures of their own. Nobody changes these lists: whatever
// is hit gets a new one.
const models=[]
const modelOf=n=>models[n]??={hull:landerParts(String(21+n)),ramp:rampParts(String(21+n))}
function launch(arena,{slip,course,hidden},target){
  const n=serial++%FLEET,{hull,ramp}=modelOf(n),make=crafts.lander
  const o=Object.assign(afloat({craft:'lander',parts:hull,size:make.size,beat:1.3+n*1.9}),{
    index:11+n,tally:{kind:'landing'},mass:make.mass,hp:make.hp,maxHp:make.hp,radius:17.5,
    pace:CRUISE,engine:true,afloat:true,loose:false,broken:false,gone:false,unpaid:false,scare:0,rush:1,lost,
    slip,target:vec(target.x,0,target.z),track:course,at:0,speed:CRUISE,most:CRUISE,sense:1,ease:1,yields:0,stage:wait,hidden,
    turn:serial,away:false,born:arena.time,castsOff:arena.time+(hidden?WAIT:0),review:arena.time+.5,watch:0,landed:0,
    ramp:0,falling:0,angle:0,heldSince:0,failed:[],
    cargo:[],rolling:[],room:WELL.to-.2,burst:0,nextFire:arena.time+3
  })
  o.gate={kind:'boat',craft:'lander',ship:o,boat:o,make,parts:ramp,mass:12,marks:0,radius:6,fires:[],under:false,
    hulls:ramp.filter(a=>a.solid).map(({p,q,s})=>({p,q,s})),p:vec(),q:quat(),v:vec(),s:vec(RAMP,.4,7.5)}
  sail(o,0,CRUISE)
  settle(o,arena.time)
  hang(o)
  arena.physics.attach(o,true)
  arena.physics.attach(o.gate,true)
  arena.landings.push(o)
  return o
}
function joins(arena,o,u,target){
  if(!o.afloat||o.stage!==wait&&(o.stage!==come||arena.time-o.born>BOARDING))return false
  if(!fits(o,u)||Math.hypot(o.target.x-target.x,o.target.z-target.z)>NEAR)return false
  const {fx,fz}=bow(o)
  return o.stage===wait&&!o.hidden||unseen(arena,o.p,fx,fz)
}
// Put a unit on a craft, on one that is just leaving or on a new one. The
// target only needs an x and a z, see streetTarget() in corridor.js. Returns
// false if there is no way in over the water, or for a while if somebody has
// all of them in sight.
export function ferryOver(arena,unit,target){
  const {landings}=arena
  for(const o of landings)if(joins(arena,o,unit,target))return board(o,unit)
  if(landings.length>=FLEET)return false
  const found=plan(arena,target)
  return !!found&&board(launch(arena,found,target),unit)
}

// --- under way --------------------------------------------------------------------

// Advance along the course, at most this fast, and come to rest at its end.
// Returns the metres that are left.
function sail(o,dt,most){
  const {track}=o,left=track.length-o.at
  o.most=most
  // A dead hull runs on for a while.
  if(!o.engine)o.speed*=Math.exp(-dt/o.make.stop)
  else o.speed+=clamp(Math.min(most*o.ease,paceAt(track,o.at))-o.speed,-FULL_ASTERN*dt,THRUST*dt)
  o.at=Math.min(track.length,o.at+o.speed*dt)
  if(o.at===track.length)o.speed=0
  along(track,o.at,way)
  o.p.x=way.x+o.drift.x
  o.p.z=way.z+o.drift.z
  o.v.set(way.fx*o.speed,0,way.fz*o.speed)
  // One course does not always begin quite as the last one ended.
  const miss=Math.atan2(-way.fz*o.sense,way.fx*o.sense)-o.yaw,turn=Math.atan2(Math.sin(miss),Math.cos(miss))
  o.yaw+=dt?clamp(turn,-SWING*dt,SWING*dt):turn
  o.pace=o.speed>o.pace?Math.min(o.speed,o.pace+dt*2):Math.max(o.speed,o.pace-dt*.9)
  return track.length-o.at
}
function follow(o,stage,track,sense=1){
  o.stage=stage
  o.track=track
  o.at=0
  o.sense=sense
  o.away=stage===leave
  o.heldSince=0
}

// Out of sight, in case another vehicle is called.
function wait(arena,o){
  if(arena.time<o.castsOff&&o.room>WELL.from+5)return
  o.castsOff=0
  o.stage=come
}
function come(arena,o,dt){
  if(arena.time>=o.review){
    o.review=arena.time+.5
    const held=o.heldSince&&arena.time-o.heldSince>HELD
    if((held||hasRoom(o)&&futile(arena,o)||!passable(arena,o.slip))&&divert(arena,o))return
  }
  const left=sail(o,dt,CRUISE)
  if(left>2.7&&!o.ramp)return
  if(!o.ramp)for(const u of o.cargo)arena.emit('exhaust',vec(0,.3,u.s.z*.45).applyQuaternion(u.q).add(u.p),1.1,o.v)
  if(!lower(o,dt))return
  // Steel on concrete, and the wave that the hull has pushed ahead of it.
  arena.emit('rampDown',lip(o,vec()),3,UP,o)
  arena.emit('splash',o.gate.p.clone().setY(WATER),2.6)
  arena.emit('dust',lip(o,vec()),1.1)
  o.landed=arena.time
  o.stage=unload
}

// The first in line drives, the others follow at a distance.
function unload(arena,o,dt){
  sail(o,dt,CRUISE)
  const {cargo,rolling,slip}=o,guest=visitor(arena,o)
  if(!cargo.length){
    if(rolling.length||guest||arena.time<o.review)return
    o.review=arena.time+.5
    depart(arena,o)
    return
  }
  if(!rolling.length&&!guest&&arena.time>=o.review){
    o.review=arena.time+.5
    const missed=arena.time-o.landed>PATIENCE
    if(missed)o.failed.push(slip)
    if((missed||!sound(arena,slip))&&divert(arena,o))return
  }
  // Backwards, since the first one may have left the list at the end.
  for(let i=cargo.length-1;i>=0;i--)drive(arena,o,cargo[i],i?cargo[i-1]:rolling.at(-1)??guest,dt)
}
// The vehicle of the player while it is on deck or on the ramp, maybe one of the cargo.
// Everybody waits for that one: a ramp that rises would throw it over.
function visitor({physics:{driven:u}},o){
  if(!u||u===o)return null
  const {fx,fz}=bow(o),x=u.p.x-o.p.x,z=u.p.z-o.p.z,ahead=x*fx+z*fz
  return Math.abs(x*fz-z*fx)<5&&ahead>WELL.from&&ahead<HINGE+RAMP+u.s.z*.5?u:null
}
function drive(arena,o,u,ahead,dt){
  const {slip}=o
  let room=99
  if(ahead)room=(ahead.p.x-u.p.x)*slip.dx+(ahead.p.z-u.p.z)*slip.dz-(ahead.s.z+u.s.z)*.5-1.3
  if(u===o.cargo[0]){
    // Front wheels at the hinge: from here on it needs a road.
    const edge=HINGE-u.s.z*AXLE-u.deck
    if(edge<2.4&&room>.5&&setAshore(arena,o,u))return
    room=Math.min(room,edge)
  }
  const goal=Math.min(u.kind==='tank'?4.4:5.8,Math.sqrt(Math.max(0,5*room)))
  u.speed+=clamp(goal-u.speed,-6*dt,2.8*dt)
  u.deck+=u.speed*dt
}
// The planner finds a way from where the vehicle stands and drives it from now
// on. This craft only keeps its wheels on the ramp, see shepherd().
function setAshore(arena,o,u){
  if(arena.time<(u.asked??0))return false
  u.asked=arena.time+.4
  const {speed}=u,share=SHARES[u.tries++%SHARES.length]
  if(ashore(arena,u,o.slip,nearer(o,share))===false||!u.route)return false
  // Where it is still wanted, see reconsider() in transit.js.
  u.bound=share<1?o.target:null
  u.speed=speed
  u.aboard=null
  u.stopped=false
  u.age=0
  o.landed=arena.time
  o.cargo.shift()
  o.rolling.push(u)
  return true
}
function nearer({slip,target},share){
  const x=slip.x+slip.dx*BEHIND,z=slip.z+slip.dz*BEHIND
  place.x=x+(target.x-x)*share
  place.z=z+(target.z-z)*share
  return place
}
function shepherd(o){
  const {rolling}=o
  for(let i=rolling.length-1;i>=0;i--){
    const u=rolling[i]
    if(!(u.hp>0)||!u.body||u.dislodged||roll(o,u))rolling.splice(i,1)
  }
}

// --- and away -----------------------------------------------------------------------

function depart(arena,o){
  const late=arena.time-o.landed>LINGER,others=forecast(arena,o)
  const found=departure(arena,o.slip,berthOf(o.slip),course=>!clashes(course,others,ASTERN,0,0),late)
  if(!found&&!late)return
  o.next=found?.ahead??null
  follow(o,back,found?.back??straightOut(o),-1)
}
// Astern along the axis of the slip, from wherever the craft lies on it.
const distanceOut=o=>(o.slip.x-o.p.x)*o.slip.dx+(o.slip.z-o.p.z)*o.slip.dz
const straightOut=o=>lay([0,14,28,42].map(d=>off(o.slip,distanceOut(o)+d,0)))
function back(arena,o,dt){
  raise(o,dt)
  if(o.ramp>.72)return
  if(sail(o,dt,ASTERN)>.3||retry(arena,o))return
  if(o.next)follow(o,leave,o.next)
  else idle(arena,o)
}
// Home, or around the harbour until a slip is free or nobody is looking.
function leave(arena,o,dt){
  raise(o,dt)
  const left=sail(o,dt,HOME)
  if(arena.time<o.review)return
  o.review=arena.time+(o.cargo.length?1.5:.5)
  if(retry(arena,o))return
  const eye=eyeOf(arena),{fx,fz}=bow(o)
  if(!o.cargo.length||futile(arena,o)){
    // The place that its cargo has in the wave is free from now on.
    for(const u of o.cargo)u.leaving=true
    if(left<90&&(!eye||o.p.distanceToSquared(eye)>85*85)&&unseen(arena,o.p,fx,fz)){o.gone=true;return}
  }
  if(left<1)idle(arena,o)
}
function idle(arena,o){
  const {fx,fz}=bow(o),course=idleCourse({x:o.p.x,z:o.p.z},{fx,fz},Math.floor(arena.time)%9)
  if(course)follow(o,leave,course)
  else o.stage=leave
  return true
}

// No street, too long under way, or the alarm is over.
function futile(arena,o){
  const {response}=arena
  return o.failed.length>=MISSES||arena.time-o.born>LONGEST||
    !!response&&!response.level&&!(response.pending>0)&&!o.cargo.some(u=>RESCUE[u.kind])
}
// The slip is blocked. With room to turn, make for another one. Otherwise stop
// and back out first.
const hasRoom=o=>!o.ramp&&o.track.length-o.at>32
function divert(arena,o){
  for(const u of o.cargo)u.speed=0
  if(hasRoom(o))return futile(arena,o)?idle(arena,o):retry(arena,o)
  o.stage=halt
  return true
}
function halt(arena,o,dt){
  raise(o,dt)
  sail(o,dt,0)
  if(o.speed>.2)return
  const out=distanceOut(o)
  let track=straightOut(o),least=Infinity
  // To the side from which the next slip lies ahead of the bow.
  for(const hand of [1,-1])for(const swing of [38,25]){
    const curve=backing(o.slip,out,hand,swing)
    if(!free(curve))continue
    along(curve,curve.length,way)
    const cost=another(arena,o,way,Math.atan2(-way.fz,-way.fx))?.cost??1e6
    if(cost<least){least=cost;track=curve}
    break
  }
  o.next=null
  o.drift.set(0,0,0)
  follow(o,back,track,-1)
}
// The best slip for a craft that lies here and points there, and the way to it.
function another(arena,o,from,angle){
  const others=forecast(arena,o)
  let best=null,cost=Infinity
  for(const slip of slips(arena,o)){
    const extra=rank(arena,slip,o.target)
    if(slip===o.slip||o.failed.includes(slip)||Math.hypot(slip.x-from.x,slip.z-from.z)+extra>=cost)continue
    const course=inbound(slip,berthOf(slip),from,angle,o.speed)
    if(!course||course.length>420||course.length+extra>=cost||clashes(course,others,CRUISE,0,o.speed))continue
    cost=course.length+extra
    best={slip,course,cost}
  }
  return best
}
function retry(arena,o){
  if(!o.cargo.length||futile(arena,o))return false
  const {fx,fz}=bow(o),best=another(arena,o,o.p,Math.atan2(fz,fx))
  if(!best)return false
  // A diversion cannot cancel a unit's recall on a difficulty change.
  for(const u of o.cargo){u.tries=0;u.leaving=u.recalled||null}
  o.slip=best.slip
  o.drift.set(0,0,0)
  follow(o,come,best.course)
  return true
}

// --- damage ---------------------------------------------------------------------------

// Called by boat-damage.js when the hull gives up. The ramp becomes a part of
// it, so that both go down as one, or break as one.
function lost(arena,o){
  const {gate}=o,inverse=o.q.clone().invert(),hinge=gate.p.clone().sub(o.p).applyQuaternion(inverse)
  arena.physics.remove(gate)
  o.gate=null
  o.parts=o.parts.concat(placed(gate.parts,hinge,inverse.multiply(gate.q)).map(a=>Object.assign(a,{hull:true})))
  // Whoever has made it to the quay drives on. The others go down with it.
  for(const u of o.rolling)if(u.hp>0&&!ground(o,u)){
    u.aboard=o
    u.route=null
    o.cargo.push(u)
  }
  o.rolling.length=0
  spill(arena,o)
}

// Three stars and more: short bursts from the gun on the wheelhouse. Whoever
// stands behind it reports what he sees, like every other crew.
const VISION=125
function gunner(arena,o){
  const {response}=arena
  if(!response||arena.time<o.nextFire)return
  o.nextFire=arena.time+.4
  if(response.level<3||response.hidden||o.hp<o.maxHp*.4)return
  muzzle.copy(GUN)
  muzzle.x+=1.5
  muzzle.applyQuaternion(o.q).add(o.p)
  const range=line.copy(response.player.eye).sub(muzzle).length()
  if(range<6||range>sightRange(arena,response.player.eye,VISION)||cover(arena,muzzle,line.multiplyScalar(1/range),range-.1,o))return
  if(response.searching)response.acquire()
  else response.remember()
  if(!response.canEngage('apc',muzzle))return
  response.launch(o,muzzle,line.clone(),191,.022)
  o.nextFire=arena.time+(++o.burst%5?.13:2.1+.5*(o.index%3))
}

// Whoever has nothing on board gives way to a craft that comes in, and the
// younger one to the older.
const precedence=({stage,turn})=>stage===come||stage===unload?turn:turn+1e6

// --- every step --------------------------------------------------------------------------

export function advanceLandings(arena,dt){
  const {landings}=arena
  for(let i=landings.length-1;i>=0;i--){
    const o=landings[i]
    if(!o.afloat){
      // It runs on for a while and goes down with the other hulks, see
      // fleet-motion.js.
      if(!o.broken&&!o.under){
        sail(o,dt,0)
        labour(o,dt)
      }
      if(arena.hulks.some(h=>h.boat===o&&!h.under))continue
      forsake(arena,o)
      landings.splice(i,1)
      continue
    }
    o.ease=o.yields>arena.time?.12:1
    o.stage(arena,o,dt)
    if(o.gone){
      dismiss(arena,o,i)
      continue
    }
    if(o.loose){
      labour(o,dt)
      // The helmsman brings it back on course.
      o.drift.multiplyScalar(1-Math.min(1,dt*.4))
    }
    settle(o,arena.time)
    hang(o)
    moveBody(o)
    carry(o)
    shepherd(o)
    if(o.loose)carryFires(o)
    gunner(arena,o)
    if(arena.time<o.watch)continue
    o.watch=arena.time+.3
    giveWay(arena,o,precedence)
  }
}
// Gone home, with everything that has not found a way ashore.
function dismiss(arena,o,i){
  for(const u of o.cargo){
    u.aboard=null
    arena.remove(u)
  }
  arena.physics.remove(o)
  arena.physics.remove(o.gate)
  arena.landings.splice(i,1)
}
