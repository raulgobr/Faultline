import {vec,UP,FORWARD} from './common.js'
import {CrowdRig} from './crowd-model.js'
import {displayWalk} from './crowd-motion.js'
import {outfit} from './crowd-outfit.js'
import {BodyPool,memory} from './crowd-bones.js'
import {clock} from './crowd-pose.js'
import {tenantsInView} from './tenants.js'
import {ride} from './medic-rider.js'
import {umbrellaFor} from './weather-people.js'

// Everything the street crowd shows: which people are in view, at which level
// of detail and in which pose. The simulation in crowd.js never reads this.
const bands=[
  {full:6.5,medium:19,far:80},
  {full:9,medium:30,far:113},
  {full:12,medium:40,far:158}
]
const forward=vec(),right=vec(),up=vec(),shift=vec()
const still={alpha:1}
// A separate pool leaves the last displayed frame untouched.
const recorder=new CrowdRig()

// Copy the current limb positions into the start of a fall or a flinch.
export function recordPose(crowd,a,sample){
  recorder.begin()
  // Whoever sat in a room begins the first fall on the chair.
  if(a.tenant&&!a.ragdoll)recorder.draw(a.tenant.pose,0,a.tenant.pose,sample)
  else recorder.draw(a,0,displayWalk(a,still,crowd.dt,0,crowd.arena.craters),sample)
  return sample
}

const ease=(from,to,rate)=>Math.abs(to-from)<.004?to:from+(to-from)*rate
function react(crowd,a,dt){
  const figure=a.figure??=memory(),{spectacle}=crowd
  if(a.dusted>crowd.time)figure.dust=Math.min(1,(figure.dust??0)+dt*.45)
  if(a.dead)return figure
  if(a.role!=='civilian'){
    figure.raise=ease(figure.raise??0,a.aiming?1:0,1-Math.exp(-dt*11))
    return figure
  }
  let brace=0,look=0
  if(a.panic>0&&!a.injury&&!a.airborne){
    // Shield the head close to what fell, longest where it is still near.
    const x=a.threat.x-a.p.x,z=a.threat.z-a.p.z,d2=x*x+z*z
    if(d2<18*18&&a.panic>2.5)brace=a.style.guard||a.speed<.5||d2<81?1:0
  }else if(!a.panic){
    const target=a.heardAt?a.threat:spectacle&&spectacle.until>crowd.time?spectacle.p:null
    if(target){
      const x=target.x-a.p.x,z=target.z-a.p.z,d=Math.sqrt(x*x+z*z)
      const side=x*a.face.z-z*a.face.x,ahead=x*a.face.x+z*a.face.z
      const yaw=Math.atan2(side,ahead)
      if(d<150&&Math.abs(yaw)<2.4){
        look=1
        figure.yaw=ease(figure.yaw,Math.max(-1.15,Math.min(1.15,yaw)),.2)
        figure.lift=ease(figure.lift,Math.max(-.1,Math.min(.62,Math.atan2(target.y+6-a.p.y,d+2))),.2)
      }
    }
  }
  const rate=1-Math.exp(-dt*7)
  figure.brace=ease(figure.brace,brace,rate)
  figure.look=ease(figure.look,look,rate*.6)
  const {weather}=crowd.arena
  if(weather?.rain||figure.brolly)figure.brolly=ease(figure.brolly??0,weather?umbrellaFor(a,weather):0,rate)
  return figure
}
// A person changes level a tenth of the distance later on the way out, so
// nobody flickers between two models while standing near a limit.
function level(figure,d2,full,medium,zoom=1){
  figure.gap=d2/(zoom*zoom)
  const near=figure.lod===0?full*1.1:full,mid=figure.lod>=0&&figure.lod<2?medium*1.1:medium
  return figure.lod=d2<near*near?0:d2<mid*mid?1:2
}

// People as smooth bodies, one run per model and level of detail. `queue`
// holds the people of each run while the crowd is looked through.
const queue=[]
function queued(library,person,lod){
  const {style}=person,role=person.occupation??person.role
  const i=library.choose(outfit(style,role),role,style)*3+lod
  ;(queue[i]??=[]).push(person)
}
function drawBodies(crowd,view,field){
  const {rig,bodies}=crowd
  // After a cut nobody goes on with the pose of the last picture.
  if(view.resetMotion)bodies.serial++
  bodies.begin(view.people,crowd.time)
  rig.bodies=bodies
  for(let i=0;i<queue.length;i++){
    const list=queue[i],lod=i%3
    if(!list?.length)continue
    bodies.group((i-lod)/3,lod)
    for(const person of list)rig.draw(person,lod,displayWalk(person,view,crowd.dt,lod,field,rig.waits(person,lod)))
    list.length=0
  }
  rig.bodies=null
}

export function drawCrowd(crowd,view){
  const {rig,occupants}=crowd,library=view.people
  rig.begin()
  crowd.bodies=library?crowd.bodies??new BodyPool():null
  crowd.jets.length=0
  const detail=Math.min(crowd.arena.detail??2,view.quality==='low'?0:view.quality==='medium'?1:2)
  const {far}=bands[detail]
  const field=crowd.cutCount?crowd.arena.craters:null
  const vertical=Math.tan((view.fov||72)*Math.PI/360)
  const horizontal=vertical*(view.aspect||globalThis.innerWidth/globalThis.innerHeight||16/9)
  // A narrow lens brings people closer, so detail follows their size on screen.
  const zoom=Math.min(3,.7265/vertical),full=bands[detail].full*zoom,medium=bands[detail].medium*zoom
  clock.time=crowd.time
  const dt=Math.min(.1,Math.max(0,crowd.time-(crowd.drawnAt??crowd.time)))||crowd.dt||0
  crowd.drawnAt=crowd.time
  forward.copy(FORWARD).applyQuaternion(view.q)
  up.copy(UP).applyQuaternion(view.q)
  right.set(1,0,0).applyQuaternion(view.q)
  occupants.build(view,detail,crowd.time,forward,right,up,horizontal,vertical)
  for(const person of crowd.people){
    if(view.resetMotion&&person.motion)person.motion.span=0
    const d=shift.subVectors(person.p,view.eye).lengthSq()
    if(d>far*far)continue
    const depth=shift.dot(forward)
    if(!person.jet&&(depth< -1.7 || Math.abs(shift.dot(up))>depth*vertical+2.6 ||
      Math.abs(shift.dot(right))>depth*horizontal+2))continue
    if(d>144&&!person.jet&&occupants.sight.hidden(shift.x,shift.y+.87,shift.z,1.3,1.48,1.3))continue
    const lod=level(react(crowd,person,dt),d,full,medium,zoom)
    if(person.carried?.deck)ride(person.carried,view)
    if(library)queued(library,person,lod)
    else rig.draw(person,lod,displayWalk(person,view,crowd.dt,lod,field))
    if(person.jet){
      rig.hose(person)
      crowd.jets.push(person)
    }
  }
  // The residents of open storeys bring a pose of their own.
  for(const {pose,lod} of tenantsInView(crowd,view,dt,forward)){
    if(library)queued(library,pose,lod)
    else rig.draw(pose,lod)
  }
  if(library)drawBodies(crowd,view,field)
  return rig.parts
}
