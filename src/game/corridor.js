import { PITCH, UP, clamp, vec, quat } from './common.js'
import { landAt, mainGrid, northGrid, CENTRAL, DAMS, NATURE, NORTH } from './world.js'
import { fireReachable } from './fire-access.js'
import { nearbyCutouts } from './road-course.js'
import { inView } from './spawn-sight.js'
import { transit } from './route-legs.js'
import { shoreAt, stopsAt, streetNear } from './street-net.js'

// How a ground unit gets to the scene: what stands in the streets, where it
// can start unseen, which way it takes and where it stops. The driving itself
// is in dispatch.js.
export const driving={patrol:[18,5,8],engine:[13,2.7,6],apc:[14,3,6],tank:[10,2.1,5],truck:[14,3,6],ambulance:[17,4.5,8],works:[15,3.8,7]}
export const LANE=1.86, SHOULDER=4.94
export const directions=[{x:0,z:1},{x:1,z:0},{x:0,z:-1},{x:-1,z:0}]
// Between the outer streets of one shore, or on a road through the country.
export const onStreet=(p,g=shoreAt(p.x,p.z))=>p.x>=g.left*PITCH-5&&p.x<=g.right*PITCH+5&&p.z>=g.top*PITCH-5&&p.z<=g.bottom*PITCH+5||
  stopsAt(p.x,p.z)
// Ground crews stage at the closest quay when the incident is over water, and
// at the closest street when it is in the middle of a wide yard or an airfield.
// Up on a mountain or in the woods that is the nearest road, wherever it leads.
// `areas` are the districts that the city has besides the island and Northbank.
const YARD=60
export function streetTarget(p,areas=[]){
  const g=shoreAt(p.x,p.z,areas),parcel=landAt(p.x,p.z),old=g===mainGrid||g===northGrid
  const country=!old&&(parcel===NATURE||DAMS.includes(parcel))
  let {x,z}=p
  if(!country&&!onStreet(p,g)&&!(old?parcel===CENTRAL||parcel===NORTH:parcel===g.land)){
    x=clamp(x,g.left*PITCH,g.right*PITCH)
    z=clamp(z,g.top*PITCH,g.bottom*PITCH)
  }else if(old)return p
  if(old)return {x,z}
  let best=p,least=Infinity
  for(let axis=0;axis<2;axis++){
    const {line,low,high}=streetNear(axis,x,z,areas)
    const q=axis?{x:clamp(x,low,high),z:line*PITCH}:{x:line*PITCH,z:clamp(z,low,high)},away=Math.hypot(q.x-x,q.z-z)
    if(away<least){least=away;best=q}
  }
  return least>YARD?best:{x,z}
}
export const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
const frames=new WeakMap()
export function releaseSurvey(arena){frames.delete(arena)}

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
export const GLANCE=.1
export function survey(arena,patience=0){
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
  // Rock that came down in the quarry and stays, see quarry-falls.js.
  for(const heap of arena.quarry?.falls.blocks??[])list.push(heap)
  next.serial++
  next.time=arena.time
  next.count=arena.objects.length
  next.pileCount=count
  next.revision=arena.ruinRevision
  if(Number.isFinite(arena.time))frames.set(arena,next)
  return next
}
const obstacles=arena=>survey(arena).list
// Whoever belongs to the traffic drives on or makes room for the siren.
export const flows=({a})=>!!a.vehicle&&!a.active&&!a.wrecked&&!a.abandoned&&a.speed>0

// Centerline distance is measured through a straight, optional quarter circle
// and final straight. The last few metres can ease into a curbside bay. Units
// from outside the city first cover the `lead`, the way through other streets.
export function course(r,d,out={x:0,z:0,fx:0,fz:0,scale:1}) {
  let x,z,fx,fz,bent=1
  if(d<r.lead)({x,z,fx,fz,scale:bent}=transit(r,d,out))
  else if(d<r.enter){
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
  const scale=bent/Math.sqrt(1+gradient*gradient)
  out.x=x-fz*offset
  out.z=z+fx*offset
  out.fx=(fx-fz*gradient)*scale/bent
  out.fz=(fz+fx*gradient)*scale/bent
  out.scale=scale
  return out
}

// Oriented vehicle footprint against the other object's street projection.
export function overlaps(p,half,width,h,pad) {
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

// Metres from a place to the further one of its two streets. In a full grid it
// is never more than this, where the blocks are larger it may be.
const BLOCK=34
const offStreet=(runs,p)=>Math.max(...runs.map(r=>r?Math.abs((r.axis?p.z:p.x)-r.line*PITCH):0))
// The streets beside a place, one along z and one along x. In the country and on
// the airfield the second one may be far away. Then it is of no use to anybody.
const REMOTE=150
function beside(arena,{x,z}){
  const runs=[0,1].map(axis=>streetNear(axis,x,z,arena.areas??[]))
  const away=runs.map(({axis,line,low,high})=>{
    const at=axis?x:z
    return Math.hypot((axis?z:x)-line*PITCH,Math.max(low-at,0,at-high))
  })
  const far=away[0]>away[1]?0:1
  if(away[far]>REMOTE&&away[far]>away[1-far]+REMOTE*.5)runs[far]=null
  return runs
}

// Estimate the usable frontage before allocating a reinforcement. Check a
// short arrival corridor on either side of each street. The full route
// planner still has to find a safe start, transit and stopping place.
export function streetAccess(arena,target){
  target=streetTarget(target,arena.areas)
  const runs=beside(arena,target)
  const reach=46+Math.max(0,offStreet(runs,target)-BLOCK)
  const nearby=obstacles(arena).filter(h=>!h.moving&&h.bottom<2.8&&
    Math.abs(h.p.x-target.x)<h.x+reach&&Math.abs(h.p.z-target.z)<h.z+reach)
  nearbyCutouts(arena.craters,target,reach,nearby)
  let open=0,wide=0
  for(const {x:fx,z:fz} of directions){
    if(!runs[fx?1:0])continue
    let light=false,heavy=false
    const {line,first,last}=runs[fx?1:0],at=fx?target.x-20*fx:target.z-20*fz
    if(at<first*PITCH-5||at>last*PITCH+5)continue
    for(const lane of [LANE,SHOULDER]){
      const x=fx?at:line*PITCH-lane*fz,z=fz?at:line*PITCH+lane*fx
      const p={x,z,fx,fz}
      if(!nearby.some(h=>overlaps(p,13,1.77,h,.34))){heavy=light=true;break}
      if(!nearby.some(h=>overlaps(p,11,1.02,h,.34)))light=true
    }
    if(light)open++
    if(heavy)wide++
  }
  return {open,wide}
}

// The streets around the scene in square cells. Each cell lists whatever could
// touch a vehicle of this size there, in the order of the survey, so a look at
// one cell replaces a walk through all the traffic.
const CELL=12, ACROSS=24
const cells=()=>Array.from({length:ACROSS*ACROSS},()=>[])
const still=cells(), moving=cells(), used=[], traffic=[], views=new Map()
let left=0,top=0
const column=x=>clamp(Math.floor((x-left)/CELL),0,ACROSS-1)
const row=z=>clamp(Math.floor((z-top)/CELL),0,ACROSS-1)
const cellAt=p=>column(p.x)*ACROSS+row(p.z)
function fillCells(target,margin){
  left=target.x-CELL*ACROSS*.5
  top=target.z-CELL*ACROSS*.5
  for(const h of traffic){
    const x=Math.max(h.x,h.radius||0)+margin,z=Math.max(h.z,h.radius||0)+margin
    const right=column(h.p.x+x),bottom=row(h.p.z+z),list=h.moving?moving:still
    for(let i=column(h.p.x-x);i<=right;i++)for(let j=row(h.p.z-z);j<=bottom;j++){
      list[i*ACROSS+j].push(h)
      used.push(i*ACROSS+j)
    }
  }
}
// The lists point at cars and their drivers. Nothing of a city may stay here.
function clearSearch(){
  for(const i of used)still[i].length=moving[i].length=0
  used.length=traffic.length=0
  views.clear()
}
function touches(list,p,half,width,pad){
  for(const h of list)if(overlaps(p,half,width,h,pad))return true
  return false
}

// One candidate at a time, always in the same record. A search looks at up to
// a thousand of them, and only the winner is worth a copy.
const spot=()=>({x:0,z:0})
const trial={end:spot(),goal:spot(),last:null,target:null,half:0,width:0,radius:0,merge:0,
  start:spot(),first:null,length:0,enter:0,exit:0,cost:0,curb:false}
const STRIDE=3.5
const points=Array.from({length:96},()=>({x:0,z:0,fx:0,fz:0,scale:1}))
const pose={x:0,z:0,fx:0,fz:0}
const place=(at,facing)=>{
  pose.x=at.x
  pose.z=at.z
  pose.fx=facing.x
  pose.fz=facing.z
  return pose
}

// Nobody can stop here, whatever way they come. Otherwise the number of units
// still en route whose path this berth would narrow.
function berthing(reserved){
  const {goal,last,half,width}=trial
  place(goal,last)
  if(touches(still[cellAt(goal)],pose,half,width,.72))return Infinity
  let conflicts=0
  for(const h of reserved)if(overlaps(pose,half,width,h,1.35))return Infinity
  const berth={p:goal,x:last.x?half:width,z:last.x?width:half}
  // A faster unit cannot park in the path of a vehicle still en route.
  for(const h of reserved)for(const p of h.path){
    if(overlaps(p,h.route.half,h.route.width,berth,.5)){conflicts++;break}
  }
  return conflicts
}

function evaluate(reserved,conflicts,grid,best,seconds){
  const {start,half,width,length}=trial
  let score=trial.cost
  if(seconds)score+=HASTE*seconds(start,trial.first)
  else{
    const reach=distance(trial.target,start)
    if(reach<65||reach>115||!onStreet(start,grid))return Infinity
    score+=.09*Math.abs(reach-90)
  }
  if(!(score<best))return Infinity
  for(let i=0;i<conflicts;i++)score+=32
  if(!seconds){
    const home=cellAt(start)
    place(start,trial.first)
    if(touches(still[home],pose,half,width,1.45)||touches(moving[home],pose,half,width,1.45))return Infinity
  }
  // Rubble lies near the scene. Look for whatever blocks the way from there.
  let count=0
  while(count*STRIDE<length)count++
  for(let i=count-1;i>=0;i--){
    const p=course(trial,i*STRIDE,points[i])
    if(touches(still[cellAt(p)],p,half,width,.38))return Infinity
  }
  for(let i=0;i<count;i++){
    const p=points[i]
    for(const h of reserved)if(overlaps(p,half,width,h,.31))score+=9
    // Give a clear road priority over one occupied by moving traffic.
    for(const h of moving[cellAt(p)])if(overlaps(p,half,width,h,.38))score+=h.a.military?3.5:1.55
    if(score>=best)return Infinity
  }
  return score
}

const copy=({x,z})=>({x,z})
function keep(){
  const {end,goal,start,curb,...rest}=trial
  const route={...rest,end:copy(end),goal:copy(goal),start:copy(start)}
  if(curb)route.curb=true
  return route
}

// Units that are still en route, with the way that lies ahead of them. Only its
// end can be in anyone's way here.
const NEARBY=110
function enRoute(){
  const reserved=[]
  for(const {a} of traffic){
    if(!a.military || a.stopped || !a.route)continue
    const {goal,last,half,width}=a.route
    const path=[]
    for(let d=Math.max(a.route.travel,a.route.length-NEARBY);d<a.route.length;d+=STRIDE)path.push(course(a.route,d))
    reserved.push({p:goal,x:last.x?half:width,z:last.x?width:half,path,route:a.route})
  }
  return reserved
}

// A start in plain view only wins when every hidden street is blocked. While
// the call can wait, it does not count at all.
const ANNULUS=126, SEEN=60
const NEAR=[16,22,11,-16,-22,-11], WIDE=[...NEAR,28,-28,34,-34]
const AHEAD=[76,87,68,97], BEYOND=[104,118,92], FEEDER=[75,88,60,98], ONE=[0], SIDES=[-1,1]
// A unit that comes from outside the city enters its last street this far past
// a junction. A second of driving counts as much as this in the comparison.
export const JOINT=15
const HASTE=.7,joints=[]
// Places to stop along a street that is far from the scene lie this much
// further apart than the distances above.
const APART=1.6
const aim=vec()
// No candidate starts or passes further out than the annulus from the scene, or
// from the streets beside it where these are further away.
function search(arena,u,target,sequence,fire,patient,seconds){
  const runs=beside(arena,target)
  const reach=ANNULUS+Math.max(0,offStreet(runs,target)-BLOCK)
  try{
    for(const h of obstacles(arena))if(h.a!==u && h.bottom<u.s.y &&
      Math.abs(h.p.x-target.x)<reach+h.x && Math.abs(h.p.z-target.z)<reach+h.z)traffic.push(h)
    nearbyCutouts(arena.craters,target,reach,traffic)
    arena.response?.lines?.heat?.(u,target,reach,traffic)
    return findRoute(arena,u,target,runs,sequence,fire,patient,seconds)
  }finally{clearSearch()}
}
// The last street of a longer way and the place to stop there. `seconds` tells
// how long it takes to get to a place with a heading.
export const lastStreet=(arena,u,target,sequence,fire,seconds)=>
  search(arena,u,streetTarget(target,arena.areas),sequence,fire,false,seconds)
export function approach(arena,u,target,sequence,fire=null,patient=false) {
  target=streetTarget(target,arena.areas)
  const [cruise,accel,brake]=driving[u.kind]
  const route=search(arena,u,target,sequence,fire,patient,null)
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

// Where the last street can begin: a little way past one of the two junctions
// before the place to stop.
function fromJunctions(stop,sign,{first,last},merge){
  joints.length=0
  const nearest=stop*sign-JOINT-(merge?34:14)
  let n=Math.floor(nearest/PITCH)*sign
  for(let i=0;i<2;i++,n-=sign)if(n>=first&&n<=last)joints.push(stop*sign-JOINT-n*PITCH*sign)
  return joints
}

// `runs` are the streets beside the target, along z and along x.
function findRoute(arena,u,target,runs,sequence,fire,patient,seconds){
  const half=u.s.z*.5,width=u.s.x*.5,radius=7.6+half*.4
  const reserved=enRoute(),zone=shoreAt(target.x,target.z,arena.areas??[])
  fillCells(target,Math.hypot(half,width)+1.45)
  const standOff=traffic.some(h=>h.radius&&distance(h.p,target)<h.radius+13)
  const {start,end,goal}=trial
  Object.assign(trial,{target,half,width,radius})
  let best=Infinity,route,conflicts=0
  const seen=()=>{
    const key=Math.round(start.x)*4096+Math.round(start.z)
    let answer=views.get(key)
    if(answer===undefined)views.set(key,answer=inView(arena,start,u.s.y*.6))
    return answer
  }
  const consider=(first,length,enter,exit,cost)=>{
    trial.first=first
    trial.length=length
    trial.enter=enter
    trial.exit=exit
    trial.cost=cost
    let score=evaluate(reserved,conflicts,zone,best,seconds)
    if(!seconds&&score<best&&seen())score+=patient?Infinity:SEEN
    if(score<best){best=score;route=keep()}
  }
  // With the spawn annulus at most two blocks across, enumerate every
  // approach direction plus its two feeder streets. Incoming lanes follow
  // right-hand traffic. Reserve the stopping bay as soon as a unit deploys.
  for(let n=0;n<4;n++){
    const last=trial.last=directions[(sequence+n)%4],run=runs[last.x?1:0]
    if(!run)continue
    const axis=last.x?'x':'z', across=last.x?'z':'x', sign=last[axis]
    const side=last.x||-last.z,lane=run.line*PITCH
    for(let shoulder=0;shoulder<2;shoulder++)for(const range of standOff?WIDE:NEAR){
      const lateral=lane+side*(shoulder?SHOULDER:LANE)
      const off=Math.abs(lateral-target[across])
      // Far from the street all of these would be one and the same place.
      const advance=sign*(off>BLOCK?range*APART:Math.sign(range)*Math.sqrt(Math.max(0,range*range-off*off)))
      const line=lane+side*LANE
      const stop=clamp(target[axis]-advance,run.low-5,run.high+5)
      goal[axis]=stop
      goal[across]=lateral
      if(fire&&!fireReachable(fire,aim.set(goal.x,0,goal.z)))continue
      const arrival=distance(target,goal)
      const junction=Math.abs(stop-clamp(Math.round(stop/PITCH),run.from,run.to)*PITCH)<8+half
      const cost=.46*n+.24*Math.abs(16-arrival)+(arrival>24||arrival<9?15:0)+
        (shoulder?1.9:0)+(range<0?6.5:0)+(junction?.38:0)
      if(cost>=best)continue
      conflicts=berthing(reserved)
      if(conflicts===Infinity)continue
      const merge=shoulder?26:0
      for(const d of seconds?fromJunctions(stop,sign,run,merge):range<0?BEYOND:AHEAD){
        const extra=cost+(sequence%3===0?2:0)
        end[axis]=stop
        end[across]=line
        start.x=end.x-d*last.x
        start.z=end.z-d*last.z
        trial.merge=merge
        trial.curb=false
        consider(last,d,0,0,extra)
        if(!shoulder||seconds)continue
        start[across]=end[across]=lateral
        trial.merge=0
        trial.curb=true
        consider(last,d,0,0,cost+4)
      }
      end[axis]=stop
      end[across]=line
      trial.merge=merge
      trial.curb=false
      const crossing=sign>0?Math.floor((stop-radius-3)/PITCH):Math.ceil((stop+radius+3)/PITCH)
      if(crossing<run.from||crossing>run.to)continue
      for(const dir of SIDES){
        const first=directions[last.x?(dir>0?0:2):dir>0?1:3]
        const bend=crossing*PITCH+(first.x||-first.z)*LANE
        const rest=(stop-bend)*sign-radius
        if(rest<trial.merge+1)continue
        for(const place of seconds?ONE:FEEDER){
          const depth=seconds?PITCH-JOINT+first[across]*side*LANE:place
          start[axis]=bend-first[axis]*depth
          start[across]=line-first[across]*depth
          const enter=depth-radius,exit=enter+radius*Math.PI*.5
          consider(first,exit+rest,enter,exit,cost+(sequence%3===0?0:1.75))
        }
      }
    }
  }
  return route
}
