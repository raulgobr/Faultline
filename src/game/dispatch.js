import { PITCH, UP, clamp, vec, quat } from './common.js'
import { localGrid, landAt, NORTH, CENTRAL } from './world.js'
import { fireReachable } from './fire-access.js'
import { nearbyCutouts, axleLost, crossingRoom } from './road-course.js'
import { playerRoom } from './player-traffic.js'
import { inView } from './spawn-sight.js'

const driving={patrol:[18,5,8],engine:[13,2.7,6],apc:[14,3,6],tank:[10,2.1,5]}
const LANE=1.86, SHOULDER=4.94
const fromLane=[SHOULDER-LANE,-2*LANE],fromCurb=[LANE-SHOULDER,-LANE-SHOULDER]
const directions=[{x:0,z:1},{x:1,z:0},{x:0,z:-1},{x:-1,z:0}]
const low=(axis,g)=>axis==='x'?g.left:g.top
const high=(axis,g)=>axis==='x'?g.right:g.bottom
const road=(x,axis,g)=>clamp(Math.round(x/PITCH),low(axis,g),high(axis,g))*PITCH
const onStreet=(p,g)=>p.x>=g.left*PITCH-5&&p.x<=g.right*PITCH+5&&p.z>=g.top*PITCH-5&&p.z<=g.bottom*PITCH+5
// Ground crews stage at the closest quay when the incident is over water.
export function streetTarget(p,g=localGrid(p.z)){
  const parcel=landAt(p.x,p.z)
  if(onStreet(p,g)||parcel===CENTRAL||parcel===NORTH)return p
  return {x:clamp(p.x,g.left*PITCH,g.right*PITCH),z:clamp(p.z,g.top*PITCH,g.bottom*PITCH)}
}
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
const frames=new WeakMap()

// A cleanup hook may retain the arena after disposal. The last projected
// frame still points at cars, their drivers and the sidewalk graph.
export function releaseDispatch(arena){
  frames.delete(arena)
  // Work lists of the last step. They would keep the whole city in memory.
  corridor.length=within.length=0
  siren=driver.p=driver.s=null
}

// Project one body onto the street. Vehicles can become dynamic at any angle,
// so use the rotated box and bottom height. Returns whether it is in the way.
function project(a,held,into){
  if(!(a.vehicle||a.military||a.active) || !a.s || !a.p || a===held)return false
  if(a.rubble && !a.vehicle && (a.mass<.24 || a.s.x+a.s.z<1.6))return false
  const {x,y,z,w}=a.q, s=a.s
  const height=Math.abs(x*y+z*w)*s.x+Math.abs(.5-x*x-z*z)*s.y+Math.abs(y*z-x*w)*s.z
  const bottom=a.p.y-height
  if(bottom>4 || a.p.y+height<.21)return false
  into.a=a
  into.p=a.p
  into.x=Math.abs(.5-y*y-z*z)*s.x+Math.abs(x*y-z*w)*s.y+Math.abs(x*z+y*w)*s.z
  into.z=Math.abs(x*z-y*w)*s.x+Math.abs(y*z+x*w)*s.y+Math.abs(.5-x*x-y*y)*s.z
  into.bottom=bottom
  // A civilian's speed is the driver's cruise setting. It survives the
  // handoff to physics, even when the wreck comes to rest in a parking bay.
  into.moving=!a.wrecked&&!a.resting&&!a.stopped&&
    (a.vehicle?!a.active&&(a.velocity??a.speed)>.15:a.military&&a.speed>.15)
  return true
}

// Share projected road obstructions across the whole dispatch wave. The
// records refer to live positions, so drivers may go on using a frame for a
// moment. Planning a route always starts from the current state of the city.
const GLANCE=.1
function survey(arena,patience=0){
  const frame=frames.get(arena)
  const count=arena.ruins?.length||0
  const changed=!frame||frame.pileCount!==count||frame.revision!==arena.ruinRevision
  if(frame&&!changed){
    const age=arena.time-frame.time
    if(age===0&&frame.count===arena.objects.length||age>=0&&age<patience)return frame
  }
  const next=frame??{list:[],pool:[],piles:[],serial:0}
  // Each permanent pile is widest at its base. Keep that footprint in both
  // approach planning and the live lane-change / braking probes.
  if(changed)next.piles=(arena.ruins||[]).filter(a=>!a.elevated).map(a=>({
    a,p:a.p,x:a.s.x*.5,z:a.s.z*.5,bottom:a.p.y,moving:false
  }))
  const {list,pool}=next
  list.length=0
  for(const a of arena.objects){
    const record=pool[list.length]??={a:null,p:null,x:0,z:0,bottom:0,moving:false}
    if(project(a,arena.held,record))list.push(record)
  }
  for(const pile of next.piles)list.push(pile)
  next.serial++
  next.time=arena.time
  next.count=arena.objects.length
  next.pileCount=count
  next.revision=arena.ruinRevision
  if(Number.isFinite(arena.time))frames.set(arena,next)
  return next
}
const obstacles=arena=>survey(arena).list

// Centerline distance is measured through a straight, optional quarter circle
// and final straight. The last few metres can ease into a curbside bay.
const probe={x:0,z:0,fx:0,fz:0,scale:1}
function course(r,d,out={x:0,z:0,fx:0,fz:0,scale:1}) {
  let x,z,fx,fz
  if(d<r.enter){
    fx=r.first.x
    fz=r.first.z
    x=r.start.x+fx*d
    z=r.start.z+fz*d
  }else if(d<r.exit){
    const t=(d-r.enter)/r.radius, sin=Math.sin(t),cos=Math.cos(t)
    fx=r.first.x*cos+r.last.x*sin
    fz=r.first.z*cos+r.last.z*sin
    x=r.start.x+r.first.x*(r.enter+r.radius*sin)+r.last.x*r.radius*(1-cos)
    z=r.start.z+r.first.z*(r.enter+r.radius*sin)+r.last.z*r.radius*(1-cos)
  }else{
    fx=r.last.x
    fz=r.last.z
    x=r.end.x-fx*(r.length-d)
    z=r.end.z-fz*(r.length-d)
  }
  let offset=0,gradient=0
  const begin=r.mergeAt??r.length-r.merge
  if(r.merge && d>begin){
    const t=Math.min(1,(d-begin)/r.merge)
    const shift=r.shift??SHOULDER-LANE
    offset=shift*t*t*(3-2*t)
    gradient=shift*6*t*(1-t)/r.merge
  }
  const b=r.bypass
  if(b && d>=b.from && d<=b.to){
    const t=clamp(Math.min(d-b.from,b.to-d)/b.ramp,0,1)
    offset=b.offset*t*t*(3-2*t)
    gradient=b.offset*6*t*(1-t)/b.ramp*(d<(b.from+b.to)*.5?1:-1)
  }
  const scale=1/Math.sqrt(1+gradient*gradient)
  out.x=x-fz*offset
  out.z=z+fx*offset
  out.fx=(fx-fz*gradient)*scale
  out.fz=(fz+fx*gradient)*scale
  out.scale=scale
  return out
}

// Oriented vehicle footprint against the other object's street projection.
function overlaps(p,half,width,h,pad) {
  const dx=h.p.x-p.x, dz=h.p.z-p.z, x=Math.abs(p.fx),z=Math.abs(p.fz)
  if(h.radius){
    const along=Math.max(0,Math.abs(dx*p.fx+dz*p.fz)-half)
    const side=Math.max(0,Math.abs(dz*p.fx-dx*p.fz)-width)
    return along*along+side*side<(h.radius+pad)**2
  }
  return Math.abs(dx)<half*x+width*z+h.x+pad && Math.abs(dz)<half*z+width*x+h.z+pad &&
    Math.abs(dx*p.fx+dz*p.fz)<half+x*h.x+z*h.z+pad &&
    Math.abs(dz*p.fx-dx*p.fz)<width+x*h.z+z*h.x+pad
}

// Estimate the usable frontage before allocating a reinforcement. Check a
// short arrival corridor on either side of each street. The full route
// planner still has to find a safe start, transit and stopping place.
export function streetAccess(arena,target){
  const grid=localGrid(target.z)
  target=streetTarget(target,grid)
  const nearby=obstacles(arena).filter(h=>!h.moving&&h.bottom<2.8&&
    Math.abs(h.p.x-target.x)<h.x+46&&Math.abs(h.p.z-target.z)<h.z+46)
  nearbyCutouts(arena.craters,target,46,nearby)
  let open=0,wide=0
  for(const {x:fx,z:fz} of directions){
    let light=false,heavy=false
    for(const lane of [LANE,SHOULDER]){
      const x=fx?target.x-20*fx:road(target.x,'x',grid)-lane*fz
      const z=fz?target.z-20*fz:road(target.z,'z',grid)+lane*fx
      if(!onStreet({x,z},grid))continue
      const p={x,z,fx,fz}
      if(!nearby.some(h=>overlaps(p,13,1.77,h,.34))){heavy=light=true;break}
      if(!nearby.some(h=>overlaps(p,11,1.02,h,.34)))light=true
    }
    if(light)open++
    if(heavy)wide++
  }
  return {open,wide}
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

const corridor=[]
function evaluate(route,traffic,reserved,best) {
  const {start,goal,half,width,first,last}=route
  const reach=distance(route.target,start)
  if(reach<65||reach>115||!onStreet(start,localGrid(route.target.z)))return Infinity
  let score=route.cost+.09*Math.abs(reach-90)
  if(score>=best)return Infinity
  const beginning={...start,fx:first.x,fz:first.z}
  const finish={...goal,fx:last.x,fz:last.z}
  const berth={p:goal,x:last.x?half:width,z:last.x?width:half}
  for(const h of reserved){
    if(overlaps(finish,half,width,h,1.35))return Infinity
    // A faster unit cannot park in the path of a vehicle still en route.
    for(const p of h.path){
      if(overlaps(p,h.route.half,h.route.width,berth,.5)){score+=32;break}
    }
  }
  const left=Math.min(start.x,goal.x)-10,right=Math.max(start.x,goal.x)+10
  const top=Math.min(start.z,goal.z)-10,bottom=Math.max(start.z,goal.z)+10
  const near=corridor
  near.length=0
  for(const h of traffic){
    if(h.p.x+h.x<left || h.p.x-h.x>right || h.p.z+h.z<top || h.p.z-h.z>bottom)continue
    if(overlaps(beginning,half,width,h,1.45))return Infinity
    if(overlaps(finish,half,width,h,.72) && !h.moving)return Infinity
    near.push(h)
  }
  for(let d=0;d<route.length;d+=3.5) {
    const p=course(route,d,probe)
    for(const h of reserved)if(overlaps(p,half,width,h,.31))score+=9
    for(const h of near){
      if(!overlaps(p,half,width,h,.38))continue
      // Give a clear road priority over one occupied by moving traffic.
      if(!h.moving)return Infinity
      score+=h.a.military?3.5:1.55
      if(score>=best)return Infinity
    }
  }
  return score
}

// A start in plain view only wins when every hidden street is blocked. While
// the call can wait, it does not count at all.
const ANNULUS=126, SEEN=60
export function approach(arena,u,target,sequence,fire=null,patient=false) {
  const grid=localGrid(target.z)
  target=streetTarget(target,grid)
  const [cruise,accel,brake]=driving[u.kind]
  // No candidate starts or passes further out than this from the scene.
  const traffic=obstacles(arena).filter(h=>h.a!==u && h.bottom<u.s.y &&
    Math.abs(h.p.x-target.x)<ANNULUS+h.x && Math.abs(h.p.z-target.z)<ANNULUS+h.z)
  nearbyCutouts(arena.craters,target,ANNULUS,traffic)
  const reserved=[]
  for(const {a} of traffic){
    if(!a.military || a.stopped || !a.route)continue
    const {goal,last,half,width}=a.route
    const path=[]
    for(let d=a.route.travel;d<a.route.length;d+=3.5)path.push(course(a.route,d))
    reserved.push({p:goal,x:last.x?half:width,z:last.x?width:half,path,route:a.route})
  }
  let best=Infinity,route
  const half=u.s.z*.5,width=u.s.x*.5
  const standOff=traffic.some(h=>h.radius&&distance(h.p,target)<h.radius+13)
  const ranges=standOff?[16,22,11,-16,-22,-11,28,-28,34,-34]:[16,22,11,-16,-22,-11]
  const radius=7.6+half*.4
  const views=new Map()
  const seen=({x,z})=>{
    const key=Math.round(x)*4096+Math.round(z)
    if(!views.has(key))views.set(key,inView(arena,{x,z},u.s.y*.6))
    return views.get(key)
  }
  const consider=r=>{
    let score=evaluate(r,traffic,reserved,best)
    if(score<best&&seen(r.start))score+=patient?Infinity:SEEN
    if(score<best){best=score;route=r}
  }
  // With the spawn annulus at most two blocks across, enumerate every
  // approach direction plus its two feeder streets. Incoming lanes follow
  // right-hand traffic. Reserve the stopping bay as soon as a unit deploys.
  for(let n=0;n<4;n++){
    const last=directions[(sequence+n)%4]
    const axis=last.x?'x':'z', across=last.x?'z':'x', sign=last[axis]
    const side=last.x||-last.z
    const lane=road(target[across],across,grid)
    for(const shoulder of [false,true])for(const range of ranges){
      const lateral=lane+side*(shoulder?SHOULDER:LANE)
      const off=Math.abs(lateral-target[across])
      const end={x:0,z:0}
      end[across]=lane+side*LANE
      const advance=sign*Math.sign(range)*Math.sqrt(Math.max(0,range*range-off*off))
      end[axis]=clamp(target[axis]-advance,low(axis,grid)*PITCH-5,high(axis,grid)*PITCH+5)
      const goal={...end,[across]:lateral}
      if(fire&&!fireReachable(fire,vec(goal.x,0,goal.z)))continue
      const arrival=distance(target,goal)
      const junction=Math.abs(goal[axis]-road(goal[axis],axis,grid))<8+half
      const cost=.46*n+.24*Math.abs(16-arrival)+(arrival>24||arrival<9?15:0)+
        (shoulder?1.9:0)+(range<0?6.5:0)+(junction?.38:0)
      if(cost>=best)continue
      const common={end,goal,last,target,half,width,radius,merge:shoulder?26:0}
      for(const d of range<0?[104,118,92]:[76,87,68,97]){
        const start={x:end.x-d*last.x,z:end.z-d*last.z}
        const straight={...common,start,first:last,length:d,enter:0,exit:0,cost:cost+(sequence%3===0?2:0)}
        consider(straight)
        if(shoulder){
          consider({...straight,start:{...start,[across]:lateral},end:goal,merge:0,curb:true,cost:cost+4})
        }
      }
      const crossing=sign>0?Math.floor((end[axis]-radius-3)/PITCH):Math.ceil((end[axis]+radius+3)/PITCH)
      if(crossing<low(axis,grid)||crossing>high(axis,grid))continue
      for(const dir of [-1,1]){
        const first=last.x?{x:0,z:dir}:{x:dir,z:0}
        const corner={...end,[axis]:crossing*PITCH+(first.x||-first.z)*LANE}
        const run=(end[axis]-corner[axis])*sign-radius
        if(run<common.merge+1)continue
        for(const depth of [75,88,60,98]){
          const start={x:corner.x-first.x*depth,z:corner.z-first.z*depth}
          const enter=depth-radius,exit=enter+radius*Math.PI*.5
          consider({...common,start,first,enter,exit,length:exit+run,cost:cost+(sequence%3===0?0:1.75)})
        }
      }
    }
  }
  if(!route)return false
  const {first,start}=route
  u.route={...route,target:{x:target.x,z:target.z},travel:0,cruise,accel,brake,cooldown:0,waiting:0}
  u.p=vec(start.x,u.s.y*.5+.035,start.z)
  u.q=quat().setFromAxisAngle(UP,Math.atan2(-first.x,-first.z))
  u.speed=cruise*.76
  u.v=vec(first.x*u.speed,0,first.z*u.speed)
  u.stopped=false
  return true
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
const within=[]
function clearance(r,near,horizon) {
  if(!near.length)return Infinity
  const {x,z}=course(r,r.travel,probe),reach=horizon+r.half+SWERVE
  within.length=0
  for(const h of near)
    if(Math.abs(h.p.x-x)<reach+h.x&&Math.abs(h.p.z-z)<reach+h.z)within.push(h)
  if(!within.length)return Infinity
  for(let d=0;d<horizon+1.25;d+=1.25){
    const sample=Math.min(d,horizon)
    const p=course(r,r.travel+sample,probe)
    if(r.skid)slide(p,r.skid.offset,r.skid.angle)
    for(const h of within)if(overlaps(p,r.half,r.width,h,h.margin??(r.skid ? .04 : .31)))return Math.max(0,sample-1.6)
  }
  return Infinity
}

function bypass(r,near,gap,room) {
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
  if(crowd.disembarking?.has(u))return false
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

function reopen(r,near,remaining){
  // Only release the brakes for a genuinely clear approach. The entire
  // proposed lane change is tested before the vehicle backs up to start it.
  const gap=clearance(r,near,Math.min(remaining,25))
  r.cooldown=0
  if(gap===Infinity||bypass(r,near,gap,remaining-r.merge)){
    r.reverseTo=null
    r.backed=false
    return true
  }
  if(r.backed||(gap>=9&&r.reverseTo==null)||r.bypass||r.travel>(r.mergeAt??r.length-r.merge))return false
  const from=r.reverseTo??r.travel-11.75
  if(r.exit&&r.travel>r.enter&&from<r.exit)return false
  const trial={...r,travel:from,cooldown:0}
  const start=course(trial,from)
  if(!onStreet(start,localGrid(r.target.z)))return false
  if(clearance(trial,near,r.travel-from)!==Infinity)return false
  const space=clearance(trial,near,25)
  if(!bypass(trial,near,space,trial.length-from-trial.merge))return false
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
const LOOK=53
function surroundings(arena,u,r){
  const frame=survey(arena,r.skid?0:GLANCE),seen=r.seen??=[],near=r.near??=[]
  if(r.serial!==frame.serial){
    r.serial=frame.serial
    seen.length=0
    for(const h of frame.list){
      if(h.a===u || h.bottom>=u.s.y)continue
      if(Math.abs(h.p.x-u.p.x)<LOOK+h.x&&Math.abs(h.p.z-u.p.z)<LOOK+h.z)seen.push(h)
    }
  }
  near.length=0
  nearbyCutouts(arena.craters,u.p,LOOK,near)
  const start=r.skid&&slide(course(r,r.travel),r.skid.offset,r.skid.angle)
  for(const h of seen){
    if(start&&overlaps(start,r.half,r.width,h,.05))near.push({...h,margin:contactMargin(start,r,h)})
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

export function driveUnit(arena,u,dt) {
  const r=u.route
  if(dt<=0||!r)return
  // Remember this pose, so that the chassis can never pass through the player.
  const walker=arena.trafficGrid?.player
  if(walker&&!walker.vanished)walker.traffic?.watch(u,walker.eye)
  // A road can disappear beneath a stationary appliance as readily as
  // beneath an approaching patrol. Hand off once with its current speed.
  if(axleLost(arena.craters,u)){
    if(!u.body||!arena.activate){stage(r,u,arena.time);return}
    arena.activate(u)
    u.body.setLinvel(u.v,true)
    u.dislodged=true
    u.route=null
    u.stopped=u.reversing=false
    return
  }
  if(u.stopped&&!r.skid&&(!r.staged||arena.time<r.staged))return
  const remaining=r.length-r.travel
  const near=surroundings(arena,u,r)
  if(r.skid&&u.reversing){
    r.reverseTo=null
    stage(r,u,arena.time)
  }
  if(!r.skid&&(r.staged||r.reposition)){
    if(!protectCrew(arena,u,near,!!r.staged)){
      stage(r,u,arena.time)
      return
    }
    if(r.staged){
      if(!reopen(r,near,remaining)){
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
  let gap=clearance(r,near,Math.min(remaining,25))
  if(bypass(r,near,gap,remaining-r.merge))gap=Infinity
  const room=Math.min(gap,remaining,r.skid?Infinity:footRoom(arena,u,r))
  let target=Math.min(r.cruise,Math.sqrt(2*r.brake*room))
  if(r.travel<r.exit){
    const entry=Math.max(0,r.enter-r.travel)
    target=Math.min(target,Math.sqrt(4.3*r.radius+2*r.brake*entry))
  }
  if(r.bypass || r.travel>(r.mergeAt??r.length-r.merge))target=Math.min(target,r.curb?7:10)
  const before=r.skid?r.skid.speed:u.speed
  const speed=u.stopped?0:before+clamp(target-before,-r.brake*dt,r.accel*dt)
  // During a lane change only the longitudinal component of ground speed
  // advances the route. Wheel rotation uses the full distance travelled.
  const scale=r.scale??1
  const ds=Math.min(room,Math.max(0,speed*dt*scale))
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
  if(r.skid)return
  r.waiting=u.speed<.1?r.waiting+dt:0
  // A queued truck can unload from the forward cab even if its geometric
  // center is a couple of metres behind the requested stopping radius.
  const cabDistance=distance(r.target,u.p)-Math.min(2,r.half*.5)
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
