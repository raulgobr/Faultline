import { UP, clamp } from './common.js'
import { nearbyCutouts, axleLost, crossingRoom } from './road-course.js'
import { playerRoom } from './player-traffic.js'
import { LANE, SHOULDER, GLANCE, survey, course, overlaps, distance, flows, onStreet, releaseSurvey } from './corridor.js'
import { legAt } from './route-legs.js'
import {isTruck} from './automotive-parts.js'
import { TRACKS } from './street-graph.js'
import { deckRoom, holds, hurry, reconsider, reversing, ride, swiftness } from './transit.js'
import { pushable, releaseShove, shove } from './shove.js'
export { approach, streetAccess, streetTarget } from './corridor.js'
export { arrive, headstart, homeward } from './arrivals.js'
export { givenUp } from './transit.js'

const fromLane=[SHOULDER-LANE,-2*LANE],fromCurb=[LANE-SHOULDER,-LANE-SHOULDER]
const probe={x:0,z:0,fx:0,fz:0,scale:1}

// A cleanup hook may retain the arena after disposal. The last projected
// frame still points at cars, their drivers and the sidewalk graph.
export function releaseDispatch(arena){
  releaseSurvey(arena)
  // Both the last clearance check and the search around a wreck keep cars.
  within.length=firm.length=0
  releaseShove()
  siren=driver.p=driver.s=null
}

// The striker may still be touching the chassis on the first frame of a
// skid. Allow the car to separate, but never to penetrate farther.
function contactMargin(p,r,h){
  const dx=h.p.x-p.x,dz=h.p.z-p.z,x=Math.abs(p.fx),z=Math.abs(p.fz)
  return Math.max(Math.abs(dx)-r.half*x-r.width*z-h.x,
    Math.abs(dz)-r.half*z-r.width*x-h.z,
    Math.abs(dx*p.fx+dz*p.fz)-r.half-x*h.x-z*h.z,
    Math.abs(dz*p.fx-dx*p.fz)-r.width-x*h.z-z*h.x)-1e-8
}

// A slide follows the local right vector of the route. Apply the same
// lateral offset and yaw to the chassis and its forward clearance probes.
function slide(p,offset,angle){
  const {fx,fz}=p,c=Math.cos(angle),s=Math.sin(angle)
  p.x-=fz*offset
  p.z+=fx*offset
  p.fx=fx*c+fz*s
  p.fz=fz*c-fx*s
  return p
}

// The course can swing across every lane of a street on the way.
const SWERVE=9
// Inches between a siren and those who make room, and where they cannot give
// more: past somebody who has not managed to, past a truck, which reaches from the
// kerb to the bow of a tank, and on a harbour bridge, where two rows of cars stand
// between the siren and the pylons.
const BESIDE=.31,TIGHT=.07
// Seconds until somebody scrapes along what stands right beside him.
const SCRAPE=1.2
const within=[]
function clearance(r,near,horizon) {
  if(!near.length)return Infinity
  const {x,z}=course(r,r.travel,probe),reach=horizon+r.half+SWERVE
  within.length=0
  for(const h of near)
    if(Math.abs(h.p.x-x)<reach+h.x&&Math.abs(h.p.z-z)<reach+h.z)within.push(h)
  if(!within.length)return Infinity
  const underway=r.travel<r.lead,pad=r.skid ? .04 : r.travel<r.tight?TIGHT:BESIDE
  // No vehicle is shorter than two of the longer steps far ahead.
  for(let d=0,step=1.25;d<horizon+step;d+=step){
    if(d>24)step=2.4
    const sample=Math.min(d,horizon)
    const p=course(r,r.travel+sample,probe)
    if(r.skid)slide(p,r.skid.offset,r.skid.angle)
    // The model turns about its middle. A real driver keeps the corners in.
    const turning=underway&&Math.abs(p.fx*p.fz)>.05
    for(const h of within)if(overlaps(p,turning&&flows(h)?r.half*CORNERS:r.half,r.width,h,h.margin??(underway&&(h.a.quay||isTruck(h.a))?TIGHT:pad))){
      r.block=h
      return Math.max(0,sample-1.6)
    }
  }
  return Infinity
}

const CORNERS=.74
// On the way through the city a unit drives in the middle of the road. Past
// something that stays there it takes one of the other tracks.
const KEEP=6.5
function sidestep(u,r,near,gap){
  const leg=legAt(r,r.travel),h=r.block
  if(r.skid||r.bypass||r.cooldown>0||gap<7||gap>42||leg.radius||leg.slip)return false
  if(h.moving||flows(h)&&r.waiting<.8)return false
  r.cooldown=.25
  const ahead=course(r,r.travel+gap+1.6),depth=2*Math.abs(ahead.fx)*(h.radius??h.x)+2*Math.abs(ahead.fz)*(h.radius??h.z)
  const end=r.travel+gap+Math.max(24,depth+2*r.half+16)
  if(end>leg.from+leg.length)return false
  for(const offset of TRACKS){
    if(!offset)continue
    r.bypass={from:r.travel,to:end,offset,ramp:clamp(gap*.85,6,26)}
    if(clearance(r,near,end-r.travel)===Infinity&&holds(r))return true
  }
  r.bypass=null
  if(gap>AIM&&pushable(h.a,u)){
    firm.length=0
    for(const other of near)if(!pushable(other.a,u))firm.push(other)
    takeEnd(r,firm,h,end+AIM,clamp(gap*.85,6,26))
  }
  return false
}
// A wreck that is pushed at its middle goes on ahead for ever. At one end it
// turns out of the way. So choose that line early, and drive up to it straight:
// whoever swings out while he pushes jams the wreck against the next one.
const AIM=12,GRASP=.7,WIDEST=4.2
const firm=[],ends=[0,0]
function takeEnd(r,near,h,end,ramp){
  const p=course(r,r.travel,probe),{fx,fz}=p
  const beside=(h.p.x-p.x)*-fz+(h.p.z-p.z)*fx,reach=(Math.abs(fx)>.5?h.z:h.x)+r.width-GRASP
  ends[0]=beside-Math.sign(beside||1)*reach
  ends[1]=beside+Math.sign(beside||1)*reach
  for(const offset of ends){
    if(Math.abs(offset)>WIDEST)continue
    r.bypass={from:r.travel,to:end,offset,ramp}
    if(clearance(r,near,end-r.travel)===Infinity&&holds(r))return
  }
  r.bypass=null
}
// Only where nothing else lies beside it, a wreck may go sideways.
function swingOut(r,near,push){
  const leg=legAt(r,r.travel),end=r.travel+2*r.half+22
  if(!push.car||r.bypass||r.cooldown>0||leg.radius||leg.slip||end>leg.from+leg.length)return
  r.cooldown=.4
  const {length}=near
  near.push(...push.others)
  takeEnd(r,near,push.car,end,8)
  near.length=length
}
// Behind someone who drives the same way there is more room than the gap.
function leadRun(r,gap){
  if(gap===Infinity||!flows(r.block))return 0
  const {a,moving}=r.block
  const {fx,fz}=course(r,r.travel,probe),v=(a.axis?fx:fz)*a.sign*a.velocity
  return moving&&v>0?v*v/18:-Math.min(gap*.6,KEEP)
}

function bypass(u,r,near,gap,room) {
  if(gap===Infinity)return false
  if(r.travel<r.lead)return sidestep(u,r,near,gap)
  // A pair of smooth lane changes can go around a stopped car where the
  // opposite lane or shoulder is clear. Never change lanes inside a turn.
  if(r.skid || r.bypass || r.cooldown>0 || gap<9 || gap>22)return false
  if(r.curb&&!r.staged&&!r.reposition)return false
  const shifts=r.curb?fromCurb:fromLane
  r.cooldown=.25
  // Hold the opposite lane until the rear axle passes a long pile.
  const ahead=course(r,r.travel+gap+1.6)
  let span=24
  for(const h of near)if((h.a.kind==='ruin'||h.radius)&&overlaps(ahead,r.half,r.width,h,.52)){
    const depth=2*(Math.abs(ahead.fx)*h.x+Math.abs(ahead.fz)*h.z)
    span=Math.max(span,depth+2*r.half+Math.min(gap,13)+2.5)
  }
  const end=r.travel+gap+span
  if(r.travel<r.exit && end>r.enter)return false
  if(end>r.travel+room){
    // If a vehicle has queued across the assigned stopping place, ease
    // into the curb rather than queuing behind it indefinitely.
    if(r.merge || r.travel<r.exit)return false
    r.mergeAt=r.travel
    r.merge=Math.min(16,gap*1.1,room)
    for(const shift of shifts){
      const goal={x:r.goal.x-r.last.z*shift,z:r.goal.z+r.last.x*shift}
      if(distance(goal,r.target)>25)continue
      r.shift=shift
      if(clearance(r,near,room)===Infinity){
        r.goal=goal
        return true
      }
    }
    r.shift=null
    r.mergeAt=null
    r.merge=0
    return false
  }
  for(const offset of shifts){
    r.bypass={from:r.travel,to:end,offset,ramp:Math.min(gap,13)}
    if(clearance(r,near,end-r.travel)===Infinity)return true
  }
  r.bypass=null
  return false
}

// A guided chassis has effectively infinite solver mass. Carry the finite
// contact impulse as slip and yaw relative to its planned course. Tracks and
// fire appliances move much less than a patrol car for the same impulse.
export function deflectUnit(u,impulse,p){
  if(!u.route)return
  const r=u.route
  const magnitude=Math.hypot(impulse.x,impulse.z)
  const dv=Math.min(8,magnitude/u.mass)
  if(dv<.05)return
  const heading=course(r,r.travel)
  const side=(impulse.z*heading.fx-impulse.x*heading.fz)/magnitude
  const along=(impulse.x*heading.fx+impulse.z*heading.fz)/magnitude
  const skid=r.skid??={offset:0,v:0,angle:0,w:0,speed:u.speed}
  const lever=((p.x-u.p.x)*heading.fx+(p.z-u.p.z)*heading.fz)/r.half
  skid.v=clamp(skid.v+.84*dv*side,-6.5,6.5)
  skid.w=clamp(skid.w-dv*side*clamp(lever,-1,1)*.32,-1.7,1.7)
  skid.speed=clamp(skid.speed+dv*(.86*along-.58*Math.abs(side)),0,r.cruise)
  if(u.stopped)skid.speed=0
}

function recover(r,skid,p,near,dt){
  skid.v+=clamp(-12*skid.offset-5.3*skid.v,-12,12)*dt
  skid.w+=(-14*skid.angle-5.6*skid.w)*dt
  const shift=clamp(skid.offset+skid.v*dt,-1.85,1.85)-skid.offset
  const turn=skid.w*dt
  // Limit both the initial shove and the recovery. A hit can swing the
  // nose into an obstacle even if the centre is still in the open lane.
  const blocked=t=>{
    const pose=slide({...p},skid.offset+shift*t,skid.angle+turn*t)
    return near.some(h=>overlaps(pose,r.half,r.width,h,h.margin??.05))
  }
  let fraction=1
  if(near.length&&blocked(1)){
    let low=0,high=1
    for(let i=0;i<6;i++){
      const mid=(low+high)*.5
      if(blocked(mid))high=mid
      else low=mid
    }
    fraction=low
    skid.v=skid.w=0
  }
  skid.offset+=shift*fraction
  skid.angle+=turn*fraction
  slide(p,skid.offset,skid.angle)
  if(Math.abs(skid.v)+Math.abs(skid.w)+Math.abs(skid.offset)+Math.abs(skid.angle)<.012)r.skid=null
}

// A crew may already have dismounted when a side lane opens. Use the
// live pedestrian grid, including people approaching the reversing path.
function protectCrew(arena,u,near,planning){
  const crowd=arena.crowd
  if(!crowd)return true
  // While nobody has got out, as on a bridge where there is no room for it, the
  // brakes need not wait for them.
  const job=crowd.disembarking?.get(u)
  if(job&&(job.i!==0||job.opened!==undefined))return false
  let clear=true
  const radius=planning?53:Math.max(16,1.8*u.speed+u.route.half)
  const guard=a=>{
    if(a.dead||a.indoor||a.p.y>u.s.y+.5||a.p.y+1.9<u.p.y-u.s.y*.5)return
    if(a.unit===u&&a.jet)clear=false
    if(Math.abs(a.p.x-u.p.x)>radius||Math.abs(a.p.z-u.p.z)>radius)return
    near.push({p:a.p,x:.45,z:.45,a})
  }
  if(crowd.nearby)crowd.nearby(u.p,radius,guard)
  else for(const a of crowd.people||[])guard(a)
  const walker=arena.trafficGrid?.player
  if(walker&&!walker.vanished&&walker.eye.y-1.64<u.p.y+u.s.y*.5)near.push({p:walker.eye,x:.45,z:.45,a:walker})
  return clear
}

function stage(r,u,time){
  u.stopped=true
  u.reversing=false
  u.speed=0
  u.v.set(0,0,0)
  r.staged=time+.72
}

function reopen(u,r,near,remaining){
  // Only release the brakes for a genuinely clear approach. The entire
  // proposed lane change is tested before the vehicle backs up to start it.
  const gap=clearance(r,near,Math.min(remaining,25))
  r.cooldown=0
  if(gap===Infinity||bypass(u,r,near,gap,remaining-r.merge)){
    r.reverseTo=null
    r.backed=false
    return true
  }
  if(r.backed||(gap>=9&&r.reverseTo==null)||r.bypass||r.travel>(r.mergeAt??r.length-r.merge))return false
  const from=r.reverseTo??r.travel-11.75
  if(r.exit&&r.travel>r.enter&&from<r.exit)return false
  const trial={...r,travel:from,cooldown:0}
  const start=course(trial,from)
  if(!onStreet(start))return false
  if(clearance(trial,near,r.travel-from)!==Infinity)return false
  const space=clearance(trial,near,25)
  if(!bypass(u,trial,near,space,trial.length-from-trial.merge))return false
  r.reverseTo=from
  return true
}

function reverse(r,u,near,dt,time){
  const left=r.travel-r.reverseTo
  // Only straight stretches are eligible. Resolve the exact rear bumper
  // gap so a person entering the lane mid-manoeuvre can stop the vehicle.
  const {fx,fz}=course(r,r.travel)
  let room=left
  for(const h of near){
    const x=u.p.x-h.p.x,z=u.p.z-h.p.z
    const cross=Math.abs(x*fz-z*fx),along=x*fx+z*fz
    if(along<0||cross>=r.width+h.x*Math.abs(fz)+h.z*Math.abs(fx)+.31)continue
    room=Math.min(room,along-r.half-h.x*Math.abs(fx)-h.z*Math.abs(fz)-.31)
  }
  if(room<.005){
    stage(r,u,time)
    return
  }
  const speed=Math.min(3.2,u.speed+r.accel*dt,Math.sqrt(2*r.brake*room))
  const ds=Math.min(room,dt*speed)
  const p=course(r,r.travel-ds)
  r.travel-=ds
  u.v.set((p.x-u.p.x)/dt,0,(p.z-u.p.z)/dt)
  u.p.x=p.x
  u.p.z=p.z
  u.speed=u.v.length()
  if(left-ds<.005){
    // Revalidate at the actual turn-in point. Traffic may have changed.
    r.reverseTo=null
    r.backed=true
    stage(r,u,time)
  }
}

// Everything in the way around a moving unit. The list of candidates lasts
// as long as the survey behind it, and their positions stay live. A skid is
// resolved to the centimetre, against whatever stands there right now.
const LOOK=53,FAST_LOOK=84
function surroundings(arena,u,r){
  const reach=r.travel<r.lead?Math.max(FAST_LOOK,u.speed**2/(2*r.brake)+30):LOOK
  const frame=survey(arena,r.skid?0:GLANCE),seen=r.seen??=[],near=r.near??=[]
  if(r.serial!==frame.serial){
    r.serial=frame.serial
    seen.length=0
    for(const h of frame.list){
      if(h.a===u || h.bottom>=u.s.y)continue
      if(Math.abs(h.p.x-u.p.x)<reach+h.x&&Math.abs(h.p.z-u.p.z)<reach+h.z)seen.push(h)
    }
  }
  near.length=0
  nearbyCutouts(arena.craters,u.p,reach,near)
  // Whatever touches a skidding unit, the bow of one that backs away from it or
  // the flank of one that has waited beside it, is in the way only if the gap would
  // get smaller, see contactMargin.
  const start=r.skid?slide(course(r,r.travel),r.skid.offset,r.skid.angle):
    r.travel<r.lead&&(reversing(r)||r.travel<r.scrape)?course(r,r.travel):null
  for(const h of seen){
    if(start&&overlaps(start,r.half,r.width,h,r.skid?.05:BESIDE))near.push({...h,margin:contactMargin(start,r,h)})
    else near.push(h)
  }
  return near
}

// Brake for anyone on foot in the lane, or about to step into it, the player
// included. If they do not clear it by themselves, the siren sends them to
// the side.
const driver={p:null,s:null,velocity:0,axis:0,turn:null,bystander:false}
const front={x:0,y:0,z:0}
let siren=null
function makeWay(a){
  if(a.role!=='civilian'||a.panic>0||a.down>0||a.partner)return
  a.threat.copy(siren.p)
  a.panic=1.5
  a.due=0
}
function footRoom(arena,u,r){
  const {crowd}=arena,{fx,fz}=course(r,r.travel,probe)
  driver.p=u.p
  driver.s=u.s
  driver.velocity=u.speed
  driver.axis=Math.abs(fx)>.5?1:0
  const open=playerRoom(arena.trafficGrid?.player,driver,fx,fz)
  if(!crowd?.hitBins?.size)return open
  const room=crossingRoom(driver,crowd.hitBins,fx,fz,r.brake)
  if(room<3&&r.waiting>1&&!(arena.time<r.siren)){
    r.siren=arena.time+1
    siren=u
    front.x=u.p.x+fx*(r.half+2)
    front.z=u.p.z+fz*(r.half+2)
    crowd.nearby?.(front,4,makeWay)
  }
  return Math.max(0,Math.min(open,room))
}

// Whoever is not where the route has it was moved there by something else.
const ASTRAY=2
function strayed(u,r){
  const at=course(r,r.travel,probe)
  if(r.skid)slide(at,r.skid.offset,r.skid.angle)
  return Math.hypot(at.x-u.p.x,at.z-u.p.z)>ASTRAY
}

// Nothing carries the vehicle any more. The solver takes over at its speed.
export function release(arena,u){
  if(!u.body||!arena.activate){stage(u.route,u,arena.time);return}
  arena.activate(u)
  u.body.setLinvel(u.v,true)
  u.dislodged=true
  u.route=null
  u.stopped=u.reversing=false
}

export function driveUnit(arena,u,dt) {
  const r=u.route
  // The deck of a landing craft carries whoever is aboard.
  if(dt<=0||!r||u.aboard)return
  // What was knocked or swept off its way is a loose body, which the solver puts
  // back where it lies in every step. The way between there and its route would
  // count as speed, and the vehicle would look ahead for thousands of kilometres.
  if(u.dislodged||u.active){
    u.dislodged=true
    u.route=null
    return
  }
  // Remember this pose, so that the chassis can never pass through the player.
  const walker=arena.trafficGrid?.player
  if(walker&&!walker.vanished)walker.traffic?.watch(u,walker.eye)
  // A road can disappear beneath a stationary appliance as readily as
  // beneath an approaching patrol. Hand off once with its current speed.
  if(axleLost(arena.craters,u)){
    release(arena,u)
    return
  }
  if(u.stopped&&!r.skid&&(!r.staged||arena.time<r.staged))return
  // The way back would count as speed here as well.
  if(strayed(u,r)){
    release(arena,u)
    return
  }
  const remaining=r.length-r.travel,underway=r.travel<r.lead
  const near=surroundings(arena,u,r)
  if(r.skid&&u.reversing&&!underway){
    r.reverseTo=null
    stage(r,u,arena.time)
  }
  if(!r.skid&&(r.staged||r.reposition)){
    if(!protectCrew(arena,u,near,!!r.staged)){
      stage(r,u,arena.time)
      return
    }
    if(r.staged){
      if(!reopen(u,r,near,remaining)){
        r.staged=arena.time+.72
        return
      }
      r.staged=r.waiting=0
      r.reposition=true
      u.stopped=false
      u.reversing=r.reverseTo!=null
    }
    if(u.reversing){
      reverse(r,u,near,dt,arena.time)
      return
    }
  }
  r.cooldown-=dt
  if(r.bypass && r.travel>=r.bypass.to)r.bypass=null
  const push=underway?shove(arena,u,r,near,course(r,r.travel,probe),dt):null
  let gap=clearance(r,near,Math.min(remaining,underway?Math.max(25,u.speed**2/(2*r.brake)+12):25))
  if(push)swingOut(r,near,push)
  if(!push&&bypass(u,r,near,gap,remaining-r.merge))gap=Infinity
  else if(underway)gap+=leadRun(r,gap)
  // Nobody drives on while people jump off the bed, see army-arrival.js.
  const room=arena.time<u.holdUntil?0:
    Math.min(gap,remaining,r.skid?Infinity:footRoom(arena,u,r),r.decks?.length?deckRoom(r):Infinity)
  let target=Math.min(underway?hurry(r,(u.due??0)+2-arena.time,swiftness(arena,u)):r.cruise,Math.sqrt(2*r.brake*room))
  if(!underway&&r.travel<r.exit){
    const entry=Math.max(0,r.enter-r.travel)
    target=Math.min(target,Math.sqrt(4.3*r.radius+2*r.brake*entry))
  }
  if(!underway&&(r.bypass || r.travel>(r.mergeAt??r.length-r.merge)))target=Math.min(target,r.curb?7:10)
  if(push)target=Math.min(target,push.speed)
  const before=r.skid?r.skid.speed:u.speed
  const speed=u.stopped?0:before+clamp(target-before,-r.brake*dt,r.accel*dt)
  // During a lane change only the longitudinal component of ground speed
  // advances the route. Wheel rotation uses the full distance travelled.
  const scale=r.scale??1
  const ds=Math.min(room,push?push.room:Infinity,Math.max(0,speed*dt*scale))
  r.travel+=ds
  const p=course(r,r.travel)
  if(r.skid){
    // Only the route distance is projected onto its longitudinal axis.
    // Feeding that projection back as speed loses momentum every tick.
    r.skid.speed=ds/(dt*scale)
    recover(r,r.skid,p,near,dt)
  }
  u.v.set((p.x-u.p.x)/dt,0,(p.z-u.p.z)/dt)
  r.scale=p.scale
  u.speed=u.v.length()
  u.p.x=p.x
  u.p.z=p.z
  u.q.setFromAxisAngle(UP,Math.atan2(-p.fx,-p.fz))
  if(r.legs){
    if(!ride(arena,u,r)){
      release(arena,u)
      return
    }
    u.reversing=underway&&reversing(r)
  }
  r.waiting=u.speed<.1?r.waiting+dt:0
  // Past a car that cannot give more room a driver takes it by centimetres.
  if(underway&&r.waiting>.5&&r.block&&flows(r.block))r.tight=r.travel+2*r.half+8
  // A wreck against its side holds nobody.
  else if(underway&&r.waiting>SCRAPE&&r.block)r.scrape=r.travel+2*r.half+8
  // A queued truck can unload from the forward cab even if its geometric
  // center is a couple of metres behind the requested stopping radius.
  const cabDistance=distance(r.target,u.p)-Math.min(2,r.half*.5)
  // Far from the scene nobody gets out. Look for another way instead.
  if(underway&&(r.out||cabDistance>59)){
    reconsider(arena,u)
    return
  }
  if(r.skid){
    // A wreck against the chassis can keep it from ever straightening out.
    // The crew then gets out where it stands.
    if(r.waiting>2.45&&!u.stopped)stage(r,u,arena.time)
    return
  }
  // A full-width collapse cannot clear like traffic. Stage on the safe
  // approach so the crew can get out instead of idling there indefinitely.
  const blocked=r.waiting>.6&&near.some(h=>(h.a.kind==='ruin'||h.radius)&&
    overlaps(course(r,r.travel+2),r.half,r.width,h,.6))
  // A bumper-to-bumper queue can close every bypass. Unload within
  // walking distance and keep probing for a safe way to pull closer.
  const queued=r.waiting>2.45&&cabDistance<59&&gap<1.6
  const arrived=r.length-r.travel<.04
  if(!arrived&&(blocked||queued||r.reposition)&&r.waiting>(cabDistance<24?.6:1.5)){
    stage(r,u,arena.time)
  }else if(u.stopped||arrived || (r.waiting>.6 && cabDistance<24)){
    u.speed=0
    u.v.set(0,0,0)
    u.stopped=true
    if(arrived)r.staged=r.reposition=false
  }
}
