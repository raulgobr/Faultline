import {vec,seeded} from '../../src/game/common.js'
import {Person} from '../../src/game/crowd-person.js'
import {wardrobe} from '../../src/game/wardrobe.js'
import {outfit} from '../../src/game/crowd-outfit.js'
import {propel,turnTo,stepOn,captureWalk,displayWalk} from '../../src/game/crowd-motion.js'
import {stance,headTurn,leg,arm,hipJoint,knee,ankle,sole,shoulder,elbow,wrist} from '../../src/game/crowd-pose.js'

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
