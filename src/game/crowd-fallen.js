import {vec,quat,clamp,UP} from './common.js'
import {outfit} from './crowd-outfit.js'
import {Frame,CLOTH,horizontal} from './crowd-rig.js'
import {smooth,hipJoint,knee,ankle,shoulder,elbow,wrist} from './crowd-pose.js'

// Bodies on their way down and on the ground. The simulation owns the root's
// trajectory. Only the joints move here, on the same simulation clock.
const orientation=quat(),twist=quat(),unwind=quat(),flat=quat(),origin=vec(),offset=vec(),middle=vec(),delta=vec()
const localA=vec(),localC=vec(),shift=vec()
const ground=new Frame(),chest=new Frame(),skull=new Frame()

// Feet lie along the shin. Toes point up and out on the back, away on the
// front, and ease there from the stance the person was in.
function restingFoot(rig,frame,style,s,lod,prone,spread,shin,floor,pitch=0){
  const m=rig.foot(frame,style.shoe,lod,pitch,s)
  flat.copy(shin.q).multiply(twist.setFromAxisAngle(UP,s*(prone?.35:.75)))
  flat.multiply(twist.setFromAxisAngle(horizontal,prone?1.2:.2))
  m.q.slerp(flat,spread)
  offset.set(0,-.028,.054).multiplyScalar(frame.size).applyQuaternion(m.q)
  frame.at(m.p,ankle.x,ankle.y,ankle.z).add(offset)
  m.p.y=Math.max(m.p.y,floor+.042*frame.size)
}

export function drawFallen(rig,a,lod){
  const age=a.deathAge||0
  if(age>=12)return
  const look=outfit(a.style,a.occupation??a.role)
  if(a.impactBody)struck(rig,a,lod,look)
  else fall(rig,a,lod,look,age)
}

function fall(rig,a,lod,look,age){
  const {style,face}=a,size=style.size
  const start=a.fallPose,weight=start?1-smooth(age/.24):0
  const side=(a.id&1)?1:-1,variant=((a.id||0)*13%29)/29
  const dir=a.fallDir||face
  const sign=face.x*dir.x+face.z*dir.z>=0?1:-1,prone=sign>0
  const landed=a.airborne?0:a.deathGroundAge??age
  const air=smooth((age-landed)/.16)*(1-smooth(landed/.24))
  const momentum=air&&a.v?air*clamp(Math.hypot(a.v.x,a.v.y,a.v.z)/13,0,1):0
  const duration=.46+.025*(a.id&3)
  const t=clamp(age/duration,0,1),down=t*(.22+.78*t),spread=smooth(t)
  // The projected heading can be at most a quarter-turn from the walking
  // direction. A hit from the front puts the shoulders down backwards.
  const facing=Math.atan2(face.x,face.z)
  const turn=Math.atan2(sign*(face.z*dir.x-face.x*dir.z),sign*(face.x*dir.x+face.z*dir.z))
  orientation.setFromAxisAngle(UP,facing+turn*spread)
  const pitch=sign*down*(Math.PI*.5-air*.18-momentum*.19)
  const c=Math.cos(pitch),s=Math.sin(pitch)
  const contact=clamp(Math.min(age-duration,landed)/.23,0,1)
  const rebound=contact>0&&contact<1?.041*Math.sin(contact*Math.PI)*(1-contact):0
  const hip=.934-(.934-.153)*t*t+air*.32*down+rebound
  origin.set(0,0,sign*.31*down).applyQuaternion(orientation).multiplyScalar(size).add(a.p)
  origin.y+=hip*size
  if(start){
    unwind.copy(orientation).conjugate()
    // Move the pelvis toward its old location as the old pose blends in.
    offset.lerpVectors(start.points[0],start.points[6],.5).multiplyScalar(size).add(a.p)
    origin.lerp(offset,weight)
    shift.subVectors(a.p,origin).multiplyScalar(1/size).applyQuaternion(unwind)
  }
  ground.size=chest.size=skull.size=size
  ground.p.copy(origin)
  ground.copyTurn(orientation)
  for(const hand of [-1,1]){
    const open=hand===side
    rig.bodyPart='leg'
    bendLeg(hand,open,variant,{air,hip,spread,down,sign,prone})
    if(start)merge(start,hand<0?0:6,hipJoint,knee,ankle,weight)
    if(lod===2)rig.limb(ground,hipJoint,ankle,.15,.7,look.bareShins?style.skin:style.pants,'farLimb',CLOTH)
    else{
      const shin=rig.legs(ground,style,look,hand,lod)
      restingFoot(rig,ground,style,hand,lod,prone,spread,shin,a.p.y,start?start.pitch[hand<0?0:1]*weight:0)
    }
    rig.bodyPart='arm'
    throwArm(hand,open,variant,style.width,{air,hip,spread,t,sign,c,s})
    if(start)merge(start,hand<0?3:9,shoulder,elbow,wrist,weight)
    if(lod===2)rig.limb(ground,shoulder,wrist,.1,.7,style.coat,'farLimb',CLOTH)
    else{
      const palm=rig.arms(ground,style,look,hand,lod)
      palm.p.y=Math.max(palm.p.y,a.p.y+.035*size)
    }
  }
  orientation.multiply(twist.setFromAxisAngle(horizontal,pitch))
  if(start)orientation.slerp(start.coat,weight)
  chest.p.copy(origin)
  chest.copyTurn(orientation)
  rig.torso(chest,style,look,lod)
  // Rest the cheek to one side. Headwear follows the same joint.
  origin.add(localC.set(0,.702,.017*(prone?1:-1)).applyQuaternion(orientation).multiplyScalar(size))
  if(weight)origin.lerp(localC.subVectors(start.head.p,start.root).add(a.p),weight)
  orientation.multiply(twist.setFromAxisAngle(UP,side*spread*(prone?1.18:.64)))
  if(weight)orientation.slerp(start.gaze,weight)
  skull.p.copy(origin)
  skull.copyTurn(orientation)
  rig.head(skull,style,look,lod)
  rig.bodyPart=null
}
function merge(start,index,from,mid,end,weight){
  const place=(out,p)=>out.lerp(offset.copy(p).applyQuaternion(unwind).add(shift),weight)
  place(from,start.points[index])
  place(mid,start.points[index+1])
  place(end,start.points[index+2])
}
// Fold the knees first, then let the feet slide. Constrain the knee
// to the circle midway between hip and ankle, pointing outwards as
// the body reaches the floor. Both links keep their original length.
function bendLeg(hand,open,variant,{air,hip,spread,down,sign,prone}){
  const x=hand*.09,foot=.084+air*(open?.19:.09)
  hipJoint.set(x,0,0)
  const dx=hand*spread*(open?.081+.074*variant:.156)
  const reach=Math.sqrt(Math.max(0,.85**2-dx*dx-(foot-hip)**2))
  ankle.set(x+dx,foot-hip,-sign*Math.min(reach,down*(open?.69+.07*variant:.821)))
  const axis=delta.subVectors(ankle,hipJoint)
  const depth=Math.sqrt(Math.max(0,.425**2-axis.lengthSq()*.25))
  const pole=middle.set(hand*(.23+spread*.41),prone?.07*spread:.67*spread,1-spread*.92)
  pole.addScaledVector(axis,-pole.dot(axis)/axis.lengthSq()).setLength(depth)
  knee.lerpVectors(hipJoint,ankle,.5).add(pole)
}
// Arms lag the torso, then spread asymmetrically on contact.
function throwArm(hand,open,variant,width,{air,hip,spread,t,sign,c,s}){
  const swing=smooth(t*.92+.08)+air*.2,clearance=air*(open?.17:.09)
  shoulder.set(hand*width*.462,.446*c,.446*s)
  const a1=(open?2.05+.5*variant:.44+.64*variant)*spread
  const a2=(open?2.72+.57*variant:1.87-.94*variant)*spread
  const dy=Math.max(.083+clearance-hip-shoulder.y,-.293+.235*swing)
  const dz=Math.sqrt(Math.max(0,.302**2-dy*dy))
  elbow.set(shoulder.x+hand*dz*Math.sin(a1),shoulder.y+dy,shoulder.z-sign*dz*Math.cos(a1))
  const h=Math.max(.061+clearance-hip-elbow.y,-.282+.259*swing)
  const d=Math.sqrt(Math.max(0,.292**2-h*h))
  wrist.set(elbow.x+hand*d*Math.sin(a2),elbow.y+h,elbow.z-sign*d*Math.cos(a2))
}

// The contact solver owns all these positions in world space. Keep the
// same skeleton at every detail level, including during cleanup.
function inside(out,frame,p){
  const x=(p.x-frame.p.x)/frame.size,y=(p.y-frame.p.y)/frame.size,z=(p.z-frame.p.z)/frame.size
  out.set(x*frame.rx+y*frame.ry+z*frame.rz,x*frame.ux+y*frame.uy+z*frame.uz,x*frame.fx+y*frame.fy+z*frame.fz)
}
function struck(rig,a,lod,look){
  const {style,impactBody:b}=a,size=style.size
  const spread=smooth((b.time-.145)*2.1),prone=b.forward.y<0
  // Reconstruct the chest frame without an Euler singularity during a
  // side fall. The shoulder line captures twist around the spine.
  orientation.setFromUnitVectors(UP,b.up)
  delta.copy(horizontal).applyQuaternion(orientation)
  const turn=Math.atan2(localA.crossVectors(delta,b.right).dot(b.up),delta.dot(b.right))
  orientation.premultiply(twist.setFromAxisAngle(b.up,turn))
  ground.size=chest.size=skull.size=size
  chest.p.copy(b.hips)
  chest.copyTurn(orientation)
  for(const l of b.limbs){
    inside(hipJoint,chest,l.hip.p);inside(knee,chest,l.knee.p);inside(ankle,chest,l.ankle.p)
    inside(shoulder,chest,l.shoulder.p);inside(elbow,chest,l.elbow.p);inside(wrist,chest,l.wrist.p)
    rig.bodyPart='leg'
    if(lod===2)rig.limb(chest,hipJoint,ankle,.15,.7,look.bareShins?style.skin:style.pants,'farLimb',CLOTH)
    else{
      const shin=rig.legs(chest,style,look,l.side,lod)
      // Feet start flat below the ankle, on the heading of the last step.
      ground.p.copy(l.ankle.p)
      ground.heading(Math.sin(b.yaw),Math.cos(b.yaw),0,0)
      ankle.set(0,0,0)
      restingFoot(rig,ground,style,l.side,lod,prone,spread,shin,l.ankle.p.y-l.ankle.radius)
    }
    rig.bodyPart='arm'
    if(lod===2)rig.limb(chest,shoulder,wrist,.1,.7,style.coat,'farLimb',CLOTH)
    else rig.arms(chest,style,look,l.side,lod)
  }
  rig.torso(chest,style,look,lod)
  skull.p.copy(b.head.p)
  delta.subVectors(b.head.p,b.shoulders).normalize()
  orientation.premultiply(twist.setFromUnitVectors(b.up,delta))
  orientation.multiply(twist.setFromAxisAngle(UP,b.side*spread*(.91-.27*b.forward.y)))
  if(b.time<.173)orientation.slerp(b.gaze,1-smooth(b.time/.173))
  skull.copyTurn(orientation)
  rig.head(skull,style,look,lod)
  rig.bodyPart=null
}
