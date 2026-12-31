import {vec,clamp} from './common.js'
import {MOOD,letGo,interrupt} from './crowd-mood.js'
import {FallPose} from './crowd-pose.js'
import {basis} from './crowd-fallen.js'
import {cell} from './crowd-grid.js'
import {Struggle,LIE,CRAWL,SIT} from './struggle.js'
import {HIP,KNEE,SHOULDER,ELBOW,HEAD,axes} from './ragdoll.js'
import {sinking} from './fall-rest.js'
import {NEAR} from './falls.js'

// Between alive and dead. Every hit leaves `a.injury`, which others may read:
//   severity  1 a graze, walks on   2 goes down on a knee, gets up, limps
//             3 cannot walk: lies, crawls or sits against a wall
//   bleeding  0 to 1, how fast blood is lost. 0 when it has stopped
//   dies      time of the crowd at which severity 3 ends, unless rescued
//   treated   true once somebody has helped, see rescue()
// Severity 3 also keeps `a.down` above 1, so that crews and passers-by treat
// this person like anybody else who lies on the ground.
export const MOST=8
const DOWN=5,CALM=.5
// Seconds of help from a passer-by that stop the bleeding.
const CARE=6.5
// Who was helped waits this long for a stretcher before they get up.
const WAITS=32
const WATCHED=62
const TOUGH=.45
const place=vec(),aside=vec()
const chance=(a,k)=>{const x=Math.sin(a.id*12.9898+k*78.233)*43758.5453;return x-Math.floor(x)}
const DROPS=.62
// Seconds for which somebody crawls in a room, between the furniture.
const INDOORS=4

// A hard hit in a limb brings some people down for good. The rule may not ask
// how far away the player is, or whether a body of joints is free.
export function severity(crowd,a,down,surely=false){
  // Inside a house nobody gets up again and walks about.
  if(a.tenant)return 3
  if(!down)return 1
  const worst=a.role==='civilian'&&(surely||a.trait>=TOUGH)&&!a.indoor&&!a.airborne&&!!crowd.wounded&&inStreet(crowd)<MOST
  return worst?3:2
}
// A blast in an office leaves the street its own number of wounded.
function inStreet({wounded}){
  let n=0
  for(const a of wounded)if(!a.tenant)n++
  return n
}

// The leg gives way and does not come back.
export function collapse(crowd,a,direction,power,hit,weapon){
  const {injury}=a
  injury.dies=crowd.time+40+50*chance(a,5)
  // Whoever a storm has hurt does not die on the account of the player later on.
  injury.unpaid=!!crowd.arena?.unpaid
  injury.care=0
  injury.think=0
  injury.cry=.35+chance(a,6)
  injury.duration=injury.remaining=injury.pause=1e4
  letGo(a)
  interrupt(a)
  a.down=DOWN
  a.tripAt=0
  crowd.wounded.push(a)
  // Nobody out in the street sees them in there.
  if(!a.indoor)crowd.fallen.push(a)
  const pose=crowd.capturePose?.(a,new FallPose(a))
  if(!pose)return
  if(a.p.distanceToSquared(crowd.eye)<NEAR**2&&crowd.falls.start(a,pose,a.v))
    crowd.falls.react(a,direction,power,{weapon:'limb',bodyPart:hit.bodyPart,point:hit.p,variant:weapon})
  else crowd.falls.lay(a,pose,...joint(a))
}

export function leave(crowd,a){
  const i=crowd.wounded.indexOf(a)
  if(i>=0)crowd.wounded.splice(i,1)
}

// Anybody who has treated a person calls this. The bleeding stops and nobody
// dies any more. Returns false when there was nothing to do.
export function rescue(crowd,a){
  const {injury}=a
  if(!injury||a.dead||injury.treated)return false
  injury.treated=true
  injury.bleeding=0
  injury.dies=Infinity
  injury.leaves=crowd.time+WAITS
  if(injury.severity===3){
    a.down=CALM
    const i=crowd.fallen.indexOf(a)
    if(i>=0)crowd.fallen.splice(i,1)
  }
  return true
}

// One tick of somebody who cannot walk.
export function suffer(crowd,a,dt){
  const {injury}=a,{time}=crowd,f=a.ragdoll
  a.speed=a.panic=a.wait=0
  a.recover=.5
  // On a stretcher the body goes where that goes, see medic-rider.js.
  if(a.carried?.deck)return
  // A firefighter ends a treatment by letting `down` run out.
  if(a.down<=.1)rescue(crowd,a)
  a.down=injury.treated?CALM:DOWN
  if(!injury.treated){
    if(time>=injury.dies){
      if(injury.unpaid)crowd.arena.score?.excuse?.(a)
      crowd.kill(a,null,0,{weapon:'bleeding',variant:null,bodyPart:null,point:null})
      return
    }
    if(a.partner?.act===MOOD.HELPING&&(injury.care+=dt)>CARE)rescue(crowd,a)
    if((injury.cry-=dt)<=0)cry(crowd,a)
  }else if(!a.partner&&!a.carried&&!a.indoor&&time>injury.leaves){getUp(crowd,a);return}
  if(!f){a.v.set(0,0,0);return}
  sinking(crowd,a,dt)
  // The ground has opened below somebody who lay still.
  if(a.airborne&&!f.ground)crowd.falls.wake(a)
  if(a.p.distanceToSquared(crowd.eye)<WATCHED**2)move(crowd,a,f,dt)
  else if(f.ground)fade(crowd,a,f,dt)
}
// Too far away for anybody to see how they crawl. A fall comes to its end.
function fade(crowd,a,f,dt){
  if(f.body.drive===f.struggle||f.body.landed>1.5)crowd.falls.sleep(a)
  else crowd.falls.step(a,dt)
}

function cry(crowd,a){
  const {injury}=a,left=injury.dies-crowd.time
  injury.cry=(left<12?7:3.2)+chance(a,Math.floor(crowd.time))*4.5
  // Not everybody at once.
  if(crowd.time<crowd.lastCry+.9)return
  crowd.lastCry=crowd.time
  crowd.arena.emit?.('groan',a.p.clone().setY(a.p.y+.35),left<12?.5:1,null,a)
}

function move(crowd,a,f,dt){
  const {injury}=a,{body}=f
  if(!f.ground&&!crowd.falls.wake(a))return
  let s=f.struggle
  if(!s){
    // The fall itself comes first.
    if(body.landed>.45||body.time>2.2)s=begin(crowd,a,f)
  }else if(body.drive!==s){body.drive=s;body.landed=.05}
  if(s){
    if((injury.think-=dt)<=0)think(crowd,a,f,s)
    const left=injury.treated?20:injury.dies-crowd.time
    s.strength=Math.min(s.strength+dt*.9,injury.treated?.5:clamp(left/16,.12,1))
    f.age+=dt
  }
  const x=a.p.x,z=a.p.z
  crowd.falls.step(a,dt)
  a.speed=0
  if(injury.bleeding>0)bleed(crowd,a,f,x,z,dt)
}

// The joint above the wound: thigh, shin, upper arm or forearm.
function joint(a){
  const w=a.wounds?.[a.wounds.length-1],b=w?.bone
  if(a.injury.bodyPart==='arm')return [b===6||b===9||b===7||b===10?ELBOW:SHOULDER,b===8||b===9||b===10?0:1]
  return [b===12||b===15||b===13||b===16?KNEE:HIP,b===14||b===15||b===16?0:1]
}
function begin(crowd,a,f){
  const [limb,side]=joint(a),r=chance(a,8)
  const s=f.struggle=crowd.falls.struggles.pop()??new Struggle()
  s.begin(f.body,LIE,limb,side,r)
  s.strength=.15
  f.body.drive=s
  f.body.landed=.05
  f.age=0
  a.injury.think=.3+r*.7
  a.injury.goal=null
  return s
}

// Every half second: where to, and is it still worth it?
function think(crowd,a,f,s){
  const {injury}=a,{p}=f.body,r=chance(a,9)
  injury.think=.5
  const left=injury.treated?0:injury.dies-crowd.time
  s.call=Math.max(0,s.call-.34)
  if(s.plan===SIT){beckon(crowd,a,s);return}
  const wall=nearestWall(crowd,a.p.x,a.p.z,s.plan===CRAWL?.95:2.8)
  if(wall&&wall.d<.95){
    s.plan=SIT
    s.against(wall.x,a.p.y,wall.z,wall.nx,wall.nz)
    return
  }
  const leg=s.limb===HIP||s.limb===KNEE
  if(left<14||f.age>(a.indoor?INDOORS:26)||!leg&&!wall||r>.74&&!wall){
    if(s.plan===CRAWL){s.plan=LIE;s.call=0}
    beckon(crowd,a,s)
    return
  }
  s.plan=CRAWL
  if(wall)aside.set(wall.x-p[0],0,wall.z-p[2])
  else{
    // Out of the road if they lie on it, otherwise away from the danger.
    const node=crowd.nearest(a.p)
    aside.subVectors(a.p,a.threat??crowd.eye).setY(0).normalize()
    if(node&&a.p.y<.15)aside.multiplyScalar(.35).add(place.subVectors(node.p,a.p).setY(0).normalize())
  }
  s.toward(aside.x,aside.z)
}
function beckon(crowd,a,s){
  if(s.call>0||a.injury.treated||chance(a,Math.floor(crowd.time*.5)+31)>.24)return
  const x=crowd.eye.x-a.p.x,z=crowd.eye.z-a.p.z,d=Math.hypot(x,z)
  if(d>15||d<.3)return
  s.call=1.6;s.callX=x/d;s.callZ=z/d
}
// The closest facade, from the outlines of the towers around.
const found={x:0,z:0,nx:0,nz:0,d:0}
export function nearestWall(crowd,x,z,reach){
  const towers=crowd.blocks?.get(cell(x,z))?.towers
  found.d=reach
  let any=false
  if(towers)for(const b of towers){
    if(!b.rows.length)continue
    const dx=x-b.x,dz=z-b.z,ox=Math.abs(dx)-b.w*.5,oz=Math.abs(dz)-b.d*.5
    // Only straight in front of a side, half a metre away from its corners.
    if(ox>-.5&&oz>-.5||ox<0&&oz<0)continue
    const side=ox>oz,d=side?ox:oz
    if(d>=found.d)continue
    any=true
    found.d=d
    found.nx=side?Math.sign(dx):0;found.nz=side?0:Math.sign(dz)
    found.x=side?b.x+found.nx*b.w*.5:x;found.z=side?z:b.z+found.nz*b.d*.5
  }
  return any?found:null
}

// A trail while they move, a pool where they stay.
function bleed(crowd,a,f,x,z,dt){
  const {injury}=a,{p}=f.body,{blood}=crowd,[limb,side]=joint(a),i=(limb+side)*3,j=i+6
  if(!f.body.landed)return
  const wx=(p[i]+p[j])*.5,wz=(p[i+2]+p[j+2])*.5,wy=(p[i+1]+p[j+1])*.5
  if(injury.lastX===undefined){injury.lastX=wx;injury.lastZ=wz;injury.rests=0;return}
  const d=Math.hypot(wx-injury.lastX,wz-injury.lastZ)
  if(d>.34){
    blood?.trace(a,injury.lastX,injury.lastZ,wx,wz,wy,.2+.14*injury.bleeding)
    injury.lastX=wx;injury.lastZ=wz
    injury.rests=0
    a.pooled=false
  }else if((injury.rests+=dt)>2.4&&f.struggle)blood?.pool(a,.55+.3*injury.bleeding)
}
// Whoever still walks loses a drop every few steps.
export function drip(crowd,a,dt){
  const {injury}=a
  if(!(injury.bleeding>0)||a.airborne)return
  injury.bleeding=Math.max(0,injury.bleeding-dt*.03)
  const far=injury.far=(injury.far??DROPS*.6)+a.speed*dt
  if(far<DROPS)return
  injury.far=0
  crowd.blood?.drop(a,a.p.x-a.face.z*.12*injury.side,a.p.y,a.p.z+a.face.x*.12*injury.side,injury.bleeding)
}

// Helped, and not taken away: back on their feet, with a limp.
function getUp(crowd,a){
  const {injury}=a
  leave(crowd,a)
  // From now on one of the people in the street.
  a.tenant=null
  if(a.ragdoll){
    a.reactionPose=poseOf(a)
    crowd.falls.release(a)
    // Whoever is hit again later bleeds again.
    a.pooled=false
    a.p.y=crowd.streetLevel(a)
  }
  a.settled=false
  a.v.set(0,0,0)
  // The pose on the ground flows into that of people who get up.
  a.injury={down:false,bodyPart:injury.bodyPart,side:injury.side,duration:.7,remaining:.7,pause:.7,
    severity:1,bleeding:0,dies:Infinity,treated:true}
  a.down=2.4
  crowd.fallen.push(a)
  a.dest=crowd.nearest(a.p)
  a.from=null
  crowd.limp(a,.8,75)
}
// The joints as the walking people record them, right side first.
function poseOf(a){
  const {body}=a.ragdoll,{p,size}=body,pose=new FallPose(a),q=HEAD*3
  body.frame()
  for(let k=0;k<2;k++)for(let n=0;n<6;n++){
    const j=((n<3?HIP+n*2:SHOULDER+(n-3)*2)+k)*3
    pose.points[k*6+n]=vec(p[j]-a.p.x,p[j+1]-a.p.y,p[j+2]-a.p.z).multiplyScalar(1/size)
  }
  basis(pose.coat,axes[0],axes[1],axes[2],axes[3],axes[4],axes[5],axes[6],axes[7],axes[8])
  pose.gaze.copy(pose.coat)
  pose.head.p.set(p[q],p[q+1],p[q+2])
  return pose
}
