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
  {close:4,full:6.5,medium:19,far:80},
  {close:6,full:9,medium:30,far:113},
  {close:9,full:12,medium:40,far:158}
]
// The close-up is for the nearest people only, and takes this many seconds to
// come and go.
const CLOSE_UPS=14,TURNOVER=.22
// Beyond `medium` a simple pose will do, but the farthest mesh has a pointed
// head. It waits until a head is only a few pixels wide.
const PLAIN=1.6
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

// Everybody in this picture with their level, one after the other.
const seen=[]
function visible(person,lod){
  seen.push(person,lod)
  if(!lod&&person.figure)nearest.push(person)
}
// The nearest people show their close-up. Whoever comes near or goes away is
// for a moment drawn as both, so that nobody sees one mesh replace the other.
const nearest=[]
const byGap=(a,b)=>a.figure.gap-b.figure.gap
function approach(crowd,limit,dt){
  nearest.sort(byGap)
  const {serial}=crowd.bodies,step=dt/TURNOVER
  let left=CLOSE_UPS
  for(const {figure:f} of nearest){
    const reach=f.near>0?limit*1.1:limit,want=f.gap<reach*reach&&left-->0?1:0
    // Whoever was not in the last picture appears at once as they should be.
    f.near=f.serial!==serial?want:want?Math.min(1,f.near+step):Math.max(0,f.near-step)
  }
  nearest.length=0
}
// Two people with one face catch the eye when they stand together. Whoever
// comes into view for the first time takes a body that nobody near by has, and
// so does a double who was out of sight for so many seconds that no one
// remembers the face.
const APART=16,DOUBLE=2.6,FORGOTTEN=12
const worn=new Map()
const isStranger=(a,time)=>a.role==='civilian'&&time-(a.figure?.shown??time)>FORGOTTEN&&
  !a.dead&&!a.ragdoll&&!a.injury&&!a.carried&&!a.escort&&!(a.down>0)
function around(library,person){
  worn.clear()
  for(let i=0;i<seen.length;i+=2){
    const {p,style}=seen[i],look=style?.outfit
    if(seen[i]===person||look?.library!==library)continue
    const gap=p.distanceTo(person.p)
    if(gap<APART)worn.set(look.body,Math.min(6,(worn.get(look.body)??0)+DOUBLE*(1-.6*gap/APART)))
  }
  return worn
}
function bodyOf(library,person,time){
  const {style,figure}=person,role=person.occupation??person.role,look=outfit(style,role)
  const isNew=look.library!==library
  if(isNew||isStranger(person,time)){
    const others=around(library,person)
    if(!isNew&&others.has(look.body))look.library=null
    library.choose(look,role,style,others)
  }
  if(figure)figure.shown=time
  return look.body
}
// People as smooth bodies, one run per model and level of detail: the
// close-up, then the three levels. `queue` holds the people of each run while
// the crowd is looked through.
const queue=[],RUNS=4
function queued(library,person,lod,plain,time){
  const i=bodyOf(library,person,time),{figure:f}=person,near=lod?0:f?.near??0
  if(near&&library.models[i].close){
    (queue[i*RUNS]??=[]).push(person)
    if(near===1)return
  }
  let mesh=lod
  if(f){
    const reach=f.mesh===1?plain*1.1:plain
    f.lod=lod
    f.mesh=mesh=lod===2&&f.gap<reach*reach?1:lod
  }
  ;(queue[i*RUNS+1+mesh]??=[]).push(person)
}
function drawBodies(crowd,view,field){
  const {rig,bodies}=crowd,{models}=view.people
  bodies.begin(view.people,crowd.time)
  rig.bodies=bodies
  for(let i=0;i<queue.length;i++){
    const list=queue[i],run=i%RUNS,lod=Math.max(0,run-1),model=(i-run)/RUNS
    if(!list?.length)continue
    bodies.group(model,lod,!run)
    for(const person of list){
      const f=person.figure
      // The second mesh of somebody who changes between the two.
      if(run===1&&f?.near>0&&models[model].close&&f.serial===bodies.serial)bodies.echo(person,(person.coverage??1)*f.near,-f.near)
      else{
        const pose=run>1?f?.lod??lod:lod
        rig.draw(person,pose,displayWalk(person,view,crowd.dt,pose,field,rig.waits(person,pose)))
      }
    }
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
  // After a cut nobody goes on with the pose of the last picture.
  if(library&&view.resetMotion)crowd.bodies.serial++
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
    if(library)visible(person,lod)
    else rig.draw(person,lod,displayWalk(person,view,crowd.dt,lod,field))
    if(person.jet){
      rig.hose(person)
      crowd.jets.push(person)
    }
  }
  // The residents of open storeys bring a pose of their own.
  for(const {pose,lod} of tenantsInView(crowd,view,dt,forward)){
    pose.figure.gap=pose.p.distanceToSquared(view.eye)/(zoom*zoom)
    if(library)visible(pose,lod)
    else rig.draw(pose,lod)
  }
  // So do those in the cable cars and on the summit, who drives on the apron, and who sits
  // in the rides of the pier.
  const aboard=riders=>{
    if(riders)for(const {pose,lod} of riders){
      pose.figure.gap=pose.p.distanceToSquared(view.eye)/(zoom*zoom)
      if(library)visible(pose,lod)
      else rig.draw(pose,lod)
    }
  }
  aboard(crowd.arena.cableway?.people(view,forward,dt))
  aboard(crowd.arena.ramp?.people(view,forward))
  aboard(crowd.arena.rides?.people(view,forward,dt))
  if(library){
    approach(crowd,bands[detail].close,dt)
    for(let i=0;i<seen.length;i+=2)queued(library,seen[i],seen[i+1],medium*PLAIN,crowd.time)
    seen.length=0
    drawBodies(crowd,view,field)
  }
  return rig.parts
}
