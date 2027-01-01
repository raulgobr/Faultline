import {PITCH,vec} from './common.js'
import {tile} from './crowd-grid.js'
import {approachCrossing,crosses,escapeTurn,overlaps,refuge,yieldToPlayer} from './crowd-routing.js'
import {onShores,shoreCurb} from './crowd-streets.js'
import {avoidFire} from './fire-avoidance.js'
import {burden,arrive,interrupt} from './crowd-mood.js'
import {manner} from './crowd-manner.js'
import {meet,accompany,rest,together} from './crowd-company.js'
import {haste} from './weather-people.js'

const sq=(x,z)=>x*x+z*z
const link=vec(),away=vec()
// What it costs a runner to go straight back at a corner, in metres of
// distance from the danger: the first time, and after turning back once.
const BACK=8,BEEN=45
// Somebody who stands still only shuffles aside for others.
const SHUFFLE=.4
const CLIMB=1.1
// Metres by which somebody on open ground goes around what they run from.
const BERTH=32

export function route(crowd,a){
  const previous=a.from
  a.from=a.dest
  a.signalWait=a.crossing=false
  if(a.panic){
    // Someone who has turned back before knows what is waiting there.
    a.dest=crowd.exodus.way(a)||escapeTurn(a.from,a.threat,previous,a.strip,crowd.smoke,a.fled?BEEN:BACK)||crowd.nearest(a.p)
    return
  }
  if(a.mate&&together(a))return
  const {danger,smoke,exodus}=crowd,sites=danger.zones.length+danger.heaps.length,smoky=smoke.plumes.length>0,closed=exodus.zones.length>0
  if(sites&&danger.linger(a,a.from))return
  let best=-Infinity, target
  const {block}=a.from,rng=block.north?crowd.northRoute:block.shore?crowd.shoreRoute:crowd.rng
  for(const next of a.from.open||a.from.links){
    const forward=link.subVectors(next.p,a.from.p).normalize()
    let score=rng()*.83
    if(crosses(a.from,next))score-=.23
    if(forward.dot(a.face)<-.87)score-=1.25
    if(sites)score-=danger.toll(a,a.from,next)
    if(smoky)score-=smoke.toll(a.from,next)
    if(closed)score-=exodus.toll(a.from,next)
    if(score>best){best=score;target=next}
  }
  a.dest=target||crowd.nearest(a.p)
  if(a.from.spots&&crowd.spots.join(a,a.from))return
  if(a.from.rest&&rest(crowd,a,a.from.rest,rng))return
  if(rng()<.079)a.wait=.65+rng()*2.2
  else if(!sites&&!smoky)meet(crowd,a)
}

// Turn around after getting nowhere for too long. Only the way covered
// counts: whoever is pushed to and fro between two wrecks moves fast.
const SPOT=.5,SQUEEZE=1.6
export function noticeStall(crowd,a,dt){
  const {p}=a
  if(a.wait>0||a.signalWait||a.recover>0||sq(p.x-a.heldX,p.z-a.heldZ)>SPOT*SPOT){
    a.stall=0
    a.heldX=p.x
    a.heldZ=p.z
    return
  }
  a.stall+=dt
  if(a.stall<=1.91)return
  a.lane=-a.lane
  a.exit=a.spot=null
  a.squeeze=crowd.time+SQUEEZE
  // Leave the place at the cordon to somebody who can reach it.
  if(a.show)interrupt(a)
  if(a.from)[a.from,a.dest]=[a.dest,a.from]
  // The nearest corner is the one that they have just failed to reach.
  else a.dest=refuge(crowd.nearest(p),p,a.threat,a.dest)
  a.stall=0
}

function leaveDoor(a,p){
  if(sq(a.exit.x-p.x,a.exit.z-p.z)<.43){a.exit=null;return}
  // A visible fire may have started on the planned stretch of sidewalk
  // since this person left the lobby. Continue along the same curb to
  // the nearer side of the flame instead of turning back into its centre.
  if(!a.exitAxis||!a.heatSight||a.heatSight.hidden)return
  const fire=a.heatSight.fire
  if(fire.life<=0||sq(a.exit.x-fire.p.x,a.exit.z-fire.p.z)>=(fire.r+.45)**2)return
  const side=a.exitAxis==='x'?'z':'x'
  const sign=Math.sign(p[side]-fire.p[side])||Math.sign(a.dest.p[side]-fire.p[side])||1
  a.exit[side]=fire.p[side]+sign*(fire.r+.45)
  a.detour=true
}

// Leave the path of a falling building by the shortest way, which is across
// it. Running straight ahead only means racing the roof down the street.
function sidestep(crowd,a,wish,speed){
  const {strip:zone,p}=a
  if(zone.leanUntil<=crowd.time||!zone.contains(p.x,p.z)){a.strip=null;return}
  if(a.crossing)return
  const side=(p.z-zone.z)*zone.dx-(p.x-zone.x)*zone.dz
  const push=(Math.abs(side)>.6?Math.sign(side):a.trait<.5?-1:1)*speed*.9
  wish.x-=zone.dz*push
  wish.z+=zone.dx*push
}

// On an apron or a square the closest corner may lie behind the danger. Nobody runs past
// it to get there: they go around it, and away from it until they are far enough.
function swerve({p,threat,lane},wish,speed){
  away.set(p.x-threat.x,0,p.z-threat.z)
  const d=away.length()
  if(d>BERTH||d<.01)return
  away.divideScalar(d)
  const back=-wish.dot(away)
  if(back<=0)return
  wish.addScaledVector(away,back)
  if(wish.lengthSq()<(speed*.2)**2)wish.set(-away.z,0,away.x).multiplyScalar(lane<0?-speed:speed)
  wish.setLength(speed).addScaledVector(away,speed*3*(1-d/BERTH)).setLength(speed)
}

export function evacuate(crowd,a,dt,wish){
  const p=a.p
  noticeStall(crowd,a,dt)
  if(a.exit)leaveDoor(a,p)
  const who=manner(a.style),pace=a.pace*burden(crowd,a)*(a.panic>0?who.haste:who.pace*haste(crowd.arena.weather))
  if(a.spot)arrive(a)
  if(a.escort&&a.limp<=0&&accompany(crowd,a,wish))return
  const detour=a.exit||a.spot
  if(!detour&&!a.act&&sq(a.dest.p.x-p.x,a.dest.p.z-p.z)<.96)crowd.route(a)
  const target=a.exit||a.spot||a.dest.p,panic=a.panic>0
  wish.set(target.x-p.x,0,target.z-p.z)
  if(a.signalWait)a.signalWait=false
  let speed=pace*(panic?3.63:1)
  if(!a.exit&&!a.spot&&a.from){
    if(crosses(a.from,a.dest))speed=approachCrossing(a,crowd.time,wish,speed,crowd.arena.response?.units)
    else{
      const x=a.dest.p.x-a.from.p.x,z=a.dest.p.z-a.from.p.z,long=Math.sqrt(x*x+z*z)||1,shift=a.lane/long,rise=a.dest.p.y-a.from.p.y
      wish.x+=z*shift
      wish.z-=x*shift
      // On stairs everybody is slower. In the hills footing-walk.js sees to it.
      if(rise&&!a.wild)speed/=1+Math.abs(rise)/long*CLIMB
    }
  }
  wish.setLength(a.wait>0?0:speed)
  if(a.strip)sidestep(crowd,a,wish,speed)
  else if(panic&&!a.crossing&&!a.spot){
    if(!a.from&&!a.exit)swerve(a,wish,speed)
    away.set(p.x-a.threat.x,0,p.z-a.threat.z)
    if(away.lengthSq()<15**2)wish.addScaledVector(away.normalize(),speed*.75)
  }
  crowd.avoid(a,wish,!panic&&!a.crossing)
  if(crowd.nearFire(p))avoidFire(crowd,a,wish)
  else if(a.heatSight)a.heatSight=null
  wish.clampLength(0,a.act&&a.wait>0&&!a.crossing?SHUFFLE:speed*1.14)
  if(crowd.yielding&&yieldToPlayer(crowd,crowd.path,a,wish))a.dodge=true
}

export function safeArrival(crowd,a){
  if(a.exit&&!a.detour||a.recover>0||a.dead||a.indoor||a.airborne)return
  const {p,evacuating:b}=a
  // The pavement also extends underneath the buildings. Only credit
  // arrivals in the public sidewalk band, clear of the doorway and road.
  const curb=onShores(p.x,p.z)?shoreCurb(p.x,p.z)+7.1:
    Math.min(Math.abs(p.x-PITCH*Math.round(p.x/PITCH)),Math.abs(p.z-PITCH*Math.round(p.z/PITCH)))
  if(curb<7.65||curb>12.1||crowd.buried(p)||
    Math.max(Math.abs(p.x-b.x)-b.w*.5,Math.abs(p.z-b.z)-b.d*.5)<1)return
  if(a.detour){
    // Rejoin a public route as soon as the sidewalk is reached. Stay
    // unconfirmed while still actively steering around the fire.
    if(a.exit){
      a.exit=null
      a.dest=crowd.nearest(p)
    }
    if(a.heatSight&&!a.heatSight.hidden)return
  }
  for(const f of crowd.arena.fx?.fires||[]){
    if(f.life<=0)continue
    if(p.distanceToSquared(f.p)<(1.3+f.r)**2)return
  }
  const bin=crowd.bins.get(tile(p.x,p.z))
  if(bin)for(const item of bin){
    if(Math.abs(item.p.y-p.y)<3&&overlaps(item,p.x,p.z,.47))return
  }
  if(crowd.parkedOver(p,.47))return
  a.evacuating=null
  if(a.resident)crowd.occupants.status(a.resident,'evacuated')
  crowd.arena.score?.evacuate?.(a,b)
}
