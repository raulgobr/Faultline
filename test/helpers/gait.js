import {vec,seeded} from '../../src/game/common.js'
import {Person} from '../../src/game/crowd-person.js'
import {wardrobe} from '../../src/game/wardrobe.js'
import {outfit} from '../../src/game/crowd-outfit.js'
import {propel,turnTo,stepOn,coast,captureWalk,displayWalk} from '../../src/game/crowd-motion.js'
import {stance,headTurn,leg,arm,hipJoint,knee,ankle,sole,shoulder,elbow,wrist} from '../../src/game/crowd-pose.js'
import {restHand} from '../../src/game/crowd-hands.js'
import {BodyPool} from '../../src/game/crowd-bones.js'
import {Frame} from '../../src/game/crowd-rig.js'

// One person on an empty street, moved by the very functions that move the
// crowd, and all of their joints in the world.
export const dt=1/60
export function person({seed=5,x=0,z=0,y=.02,...more}={}){
  const a=new Person({now:10})
  a.p=vec(x,y,z)
  a.style=wardrobe('civilian',seeded(seed))
  a.id=seed
  a.trait=.5
  a.pace=1.36
  return Object.assign(a,more)
}
const heading=vec()
export function tick(a,wish,look=null){
  captureWalk(a,dt)
  a.clock.now+=dt
  propel(a,wish,dt)
  a.p.x+=a.v.x*dt
  a.p.z+=a.v.z*dt
  a.speed=Math.hypot(a.v.x,a.v.z)
  turnTo(a,look?heading.copy(look):heading.copy(a.v),dt)
  stepOn(a,dt)
}
// One step through the air, and down again.
export function fly(a){
  a.clock.now+=dt
  a.v.y-=9.81*dt
  a.p.addScaledVector(a.v,dt)
  if(a.p.y<=.02){
    a.p.y=.02
    a.airborne=false
    a.recover=.3
    a.v.multiplyScalar(.31).setY(0)
  }
  coast(a,dt)
}
const now={alpha:1}
export const NAMES=['hipR','kneeR','ankleR','shoulderR','elbowR','wristR','hipL','kneeL','ankleL','shoulderL','elbowL','wristL','head']
// World positions in the order of NAMES, with the feet and the pose itself.
export function joints(a,field=null,view=now){
  const pose=displayWalk(a,view,dt,0,field),look=outfit(a.style,a.role),{size,width}=a.style,{face}=pose,list=[],feet=[]
  const g=stance(a,pose,look),root=vec(pose.p.x+g.shift*size*face.z,pose.p.y,pose.p.z-g.shift*size*face.x)
  const world=p=>vec(root.x+size*(p.x*face.z+p.z*face.x),root.y+size*p.y,root.z+size*(p.z*face.z-p.x*face.x))
  headTurn(a,look)
  for(let s=-1;s<2;s+=2){
    leg(s,pose,size)
    list.push(world(hipJoint),world(knee),world(ankle))
    feet.push({pitch:sole.pitch,turn:sole.turn,height:ankle.y*size+pose.p.y})
    arm(s,a,face,root,size,width)
    list.push(world(shoulder),world(elbow),world(wrist))
  }
  list.push(world(vec(g.headX,g.headY,g.headZ)))
  return {list,feet,g:{...g},pose:{speed:pose.speed,phase:pose.phase},face:face.clone(),planted:pose.feet?.map(f=>f.planted>=0&&!f.lift)}
}
const pool=new BodyPool(),frame=new Frame()
// Both hands of a smooth body, the right one first. In the world: the wrist,
// the tip of the fingers and a point beside the thumb. In the frame of the
// body, with x counted outwards: where the fingers point and the palm faces.
// `bend` and `roll` are what the wrist does against the forearm, in degrees.
export function hands(a){
  const pose=displayWalk(a,now,dt,0,null),look=outfit(a.style,a.role),{size,width}=a.style,{x:sin,z:cos}=pose.face,g=stance(a,pose,look)
  headTurn(a,look)
  frame.size=size
  frame.heading(sin,cos,0,0)
  frame.p.set(pose.p.x+g.shift*size*frame.rx,pose.p.y,pose.p.z+g.shift*size*frame.rz)
  return [-1,1].map(s=>{
    arm(s,a,pose.face,frame.p,size,width)
    const palm=pool.arm(frame,shoulder,elbow,wrist,s),turn=palm.q.clone().invert(),at=frame.at(vec(),wrist.x,wrist.y,wrist.z)
    restHand(palm,s,frame,g)
    turn.multiply(palm.q)
    const way=(x,y,z)=>vec(x,y,z).applyQuaternion(palm.q),own=v=>vec(s*(v.x*cos-v.z*sin),v.y,v.x*sin+v.z*cos)
    const deg=360/Math.PI,roll=Math.atan2(turn.y,turn.w)*deg
    return {wrist:at,tip:way(0,-.17*size,0).add(at),thumb:way(0,-.08*size,.045*size).add(at),fingers:own(way(0,-1,0)),palm:own(way(-s,0,0)),
      bend:Math.acos(Math.min(1,Math.hypot(turn.y,turn.w)))*deg,roll:roll>180?roll-360:roll< -180?roll+360:roll}
  })
}
// Angles in degrees, seen from the side: hip and knee flexion, dorsiflexion.
export function angles({list,feet,face},k){
  const [hip,mid,end]=list.slice(k*6,k*6+3),fore=(p,q)=>(q.x-p.x)*face.x+(q.z-p.z)*face.z
  const thigh=Math.atan2(fore(hip,mid),hip.y-mid.y),shin=Math.atan2(fore(mid,end),mid.y-end.y),deg=180/Math.PI
  return {hip:thigh*deg,knee:(thigh-shin)*deg,ankle:(-shin-feet[k].pitch)*deg}
}
// Where a foot touches the ground, by default at the edge that it rolls over:
// the heel, the ball, or the middle of a flat foot.
export const edge=pitch=>pitch>1e-3?.125:pitch< -1e-3?-.055:0
export function contact({list,feet,face},k,size,pivot=edge(feet[k].pitch)){
  const p=list[k*6+2],{pitch,turn}=feet[k]
  const along=size*(pivot*Math.cos(pitch)-.088*Math.sin(pitch)),down=size*(pivot*Math.sin(pitch)+.088*Math.cos(pitch))
  const c=Math.cos(turn),s=Math.sin(turn),x=face.x*c+face.z*s,z=face.z*c-face.x*s
  return vec(p.x+x*along,p.y-down,p.z+z*along)
}
