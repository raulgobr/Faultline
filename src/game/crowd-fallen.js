import {vec,quat,clamp,UP} from './common.js'
import {outfit} from './crowd-outfit.js'
import {Frame,CLOTH,horizontal} from './crowd-rig.js'
import {smooth,hipJoint,knee,ankle,shoulder,elbow,wrist} from './crowd-pose.js'
import {HIP,KNEE,ANKLE,TOE,SHOULDER,ELBOW,WRIST,HEAD,axes} from './ragdoll.js'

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
  if(a.ragdoll)limp(rig,a,lod,look,a.ragdoll)
  else if(a.impactBody)struck(rig,a,lod,look)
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

// A turn from three axes that are square to each other.
export function basis(out,xx,xy,xz,yx,yy,yz,zx,zy,zz){
  const trace=xx+yy+zz
  if(trace>0){
    const s=.5/Math.sqrt(trace+1)
    return out.set((yz-zy)*s,(zx-xz)*s,(xy-yx)*s,.25/s)
  }
  if(xx>yy&&xx>zz){
    const s=2*Math.sqrt(1+xx-yy-zz)
    return out.set(.25*s,(yx+xy)/s,(zx+xz)/s,(yz-zy)/s)
  }
  if(yy>zz){
    const s=2*Math.sqrt(1+yy-xx-zz)
    return out.set((yx+xy)/s,.25*s,(zy+yz)/s,(zx-xz)/s)
  }
  const s=2*Math.sqrt(1+zz-xx-yy)
  return out.set((zx+xz)/s,(zy+yz)/s,.25*s,(xy-yx)/s)
}
// The shoe follows the ball of the foot, with its sole away from the shin.
function shoe(rig,frame,style,s,lod,p,k,size){
  const m=rig.foot(frame,style.shoe,lod,0,s),a=(ANKLE+k)*3,b=(TOE+k)*3,c=(KNEE+k)*3
  let tx=p[b]-p[a],ty=p[b+1]-p[a+1],tz=p[b+2]-p[a+2],n=1/(Math.hypot(tx,ty,tz)||1)
  tx*=n;ty*=n;tz*=n
  const sx=p[c]-p[a],sy=p[c+1]-p[a+1],sz=p[c+2]-p[a+2]
  let xx=sy*tz-sz*ty,xy=sz*tx-sx*tz,xz=sx*ty-sy*tx
  n=Math.hypot(xx,xy,xz)
  if(n<1e-4){xx=axes[0];xy=axes[1];xz=axes[2];n=1}
  xx/=n;xy/=n;xz/=n
  const ux=ty*xz-tz*xy,uy=tz*xx-tx*xz,uz=tx*xy-ty*xx
  const yx=.933*ux-.359*tx,yy=.933*uy-.359*ty,yz=.933*uz-.359*tz
  const zx=.359*ux+.933*tx,zy=.359*uy+.933*ty,zz=.359*uz+.933*tz
  basis(m.q,xx,xy,xz,yx,yy,yz,zx,zy,zz)
  m.p.set(p[a]+(zx*.054-yx*.028)*size,p[a+1]+(zy*.054-yy*.028)*size,p[a+2]+(zz*.054-yz*.028)*size)
}
// A body of joints, in the air, on the ground or hanging over something.
const joint=(out,frame,p,i)=>inside(out,frame,delta.set(p[i*3],p[i*3+1],p[i*3+2]))
function limp(rig,a,lod,look,{body,turn,gaze}){
  const {style}=a,size=style.size,{p,time}=body
  body.frame()
  const upright=axes[4],front=axes[7]
  ground.size=chest.size=skull.size=size
  chest.p.set((p[0]+p[3])*.5,(p[1]+p[4])*.5,(p[2]+p[5])*.5)
  basis(orientation,axes[0],axes[1],axes[2],axes[3],axes[4],axes[5],axes[6],axes[7],axes[8])
  chest.copyTurn(orientation)
  for(let k=0;k<2;k++){
    const s=k?1:-1
    joint(hipJoint,chest,p,HIP+k);joint(knee,chest,p,KNEE+k);joint(ankle,chest,p,ANKLE+k)
    joint(shoulder,chest,p,SHOULDER+k);joint(elbow,chest,p,ELBOW+k);joint(wrist,chest,p,WRIST+k)
    rig.bodyPart='leg'
    if(lod===2)rig.limb(chest,hipJoint,ankle,.15,.7,look.bareShins?style.skin:style.pants,'farLimb',CLOTH)
    else{
      rig.legs(chest,style,look,s,lod)
      shoe(rig,chest,style,s,lod,p,k,size)
    }
    rig.bodyPart='arm'
    if(lod===2)rig.limb(chest,shoulder,wrist,.1,.7,style.coat,'farLimb',CLOTH)
    else rig.arms(chest,style,look,s,lod)
  }
  rig.torso(chest,style,look,lod)
  // The skull sits on a neck that leans, and the cheek rolls to the ground.
  const q=HEAD*3,s=SHOULDER*3
  skull.p.set(p[q],p[q+1],p[q+2])
  delta.set(p[q]-(p[s]+p[s+3])*.5,p[q+1]-(p[s+1]+p[s+4])*.5,p[q+2]-(p[s+2]+p[s+5])*.5).normalize()
  localA.set(axes[3],axes[4],axes[5])
  orientation.premultiply(twist.setFromUnitVectors(localA,delta))
  const roll=turn*smooth(body.landed/.3)*(1-Math.abs(upright))*(.72-.42*front)
  if(roll)orientation.multiply(twist.setFromAxisAngle(UP,roll))
  if(gaze&&time<.17)orientation.slerp(gaze,1-smooth(time/.17))
  skull.copyTurn(orientation)
  rig.head(skull,style,look,lod)
  rig.bodyPart=null
}
