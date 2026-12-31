import {vec,quat,MAT} from './common.js'
import {Frame} from './crowd-rig.js'
import {axes} from './crowd-bones.js'
import {hinge,within,shoulder,elbow,wrist} from './crowd-pose.js'
import {weaponPieces} from './weapon-mesh.js'
import {closeUps} from './close-ups.js'

// What people in uniform hold, and how. The simulation says where it points:
// `a.nozzle` in front of the chest and `a.aim`, the direction. A shot leaves
// the muzzle at a.nozzle+a.aim*MUZZLE. Everything else follows from that: the
// butt sits in the right shoulder, wherever the chest is, and both arms reach
// for the weapon. Whoever does not aim carries a long weapon across the chest,
// muzzle down to the left, and has a short one put away.
export const MUZZLE=.45
const ARM=.303,PALM=.062
// The bore above the butt, in the frame of the chest: at the shoulder and at
// rest, and the way to the muzzle at rest.
const SHOULDER=[-.1,.425,.1],CARRY=[-.135,.35,.135],ACROSS=[.68,-.62,.4]

// A hand on a weapon: the middle of the palm, where the fingers point and
// where the palm faces. Left and right hands hang with the palms inwards.
const hand=(s,[x,y,z],fingers,facing,pole)=>{
  const [fx,fy,fz]=fingers.map(v=>v/Math.hypot(...fingers)),turn=quat()
  axes(turn,-s*facing[0],-s*facing[1],-s*facing[2],-fx,-fy,-fz)
  return {x:x-fx*PALM,y:y-fy*PALM,z:z-fz*PALM,turn,pole}
}
const PISTOL=[0,-.45,.12],OUT=[-.55,-.75,-.3],UNDER=[.4,-.9,-.1]
const specs={
  rifle:{long:.332,right:hand(-1,[-.033,-.09,-.092],[.12,-.16,1],[1,0,0],OUT),left:hand(1,[.004,-.056,.155],[-.34,.12,.93],[-.2,1,0],UNDER)},
  shotgun:{long:.334,right:hand(-1,[-.032,-.048,-.165],[.14,-.3,1],[1,.2,0],OUT),left:hand(1,[.003,-.066,.205],[-.34,.12,.93],[-.2,1,0],UNDER)},
  pistol:{long:0,right:hand(-1,[-.024,-.058,.088],[.08,-.12,1],[1,0,0],[-.6,...PISTOL.slice(1)]),left:hand(1,[.03,-.07,.092],[-.2,-.1,1],[-1,0,0],[.6,...PISTOL.slice(1)])},
  branch:{long:0,right:hand(-1,[-.034,-.082,-.062],[.1,-.2,1],[1,0,0],OUT),left:hand(1,[.004,-.048,.05],[-.4,.1,.9],[-.2,1,0],UNDER)}
}
const gun=new Frame(),bore=vec(),way=vec(),rest=vec(),level=vec()
let held=null,share=0,color=0,near=false

// Takes the weapon in hand, or gives 0. The answer says how far it is raised,
// from .001 at rest to 1. Call it before the pose of the chest is read.
export function take(a,look){
  held=null
  if(!look.tool||a.role==='civilian')return 0
  const spec=specs[look.tool],up=a.figure?.raise??(a.aiming?1:0)
  share=Math.max(.001,up*up*(3-2*up),a.prone||0)
  if(!spec.long&&share<.12)return 0
  held=look.tool
  color=look.grip
  near=a.figure?.near>0
  return share
}
// Whoever shoulders a weapon turns that shoulder back and lays the cheek on
// the stock. `g` is the pose of the body from crowd-pose.js.
export function shoulderIt(g){
  if(!specs[held].long)return
  g.twist-=.42*share
  g.sw=Math.sin(g.twist)
  g.cw=Math.cos(g.twist)
  g.headX-=.036*share
  g.headY-=.024*share
  g.headZ+=.018*share
}
export const cheek=()=>held&&specs[held].long?-.2*share:0

// Places the weapon for a chest that stands where it will be drawn. `p` is
// where the person is shown, which may be a step ahead of the simulation.
export function place(a,chest,p){
  const spec=specs[held],k=a.aiming
  way.copy(!k&&a.prone>0||a.aim.lengthSq()<.01?a.face:a.aim)
  bore.set(a.nozzle.x+p.x-a.p.x,a.nozzle.y+p.y-a.p.y,a.nozzle.z+p.z-a.p.z)
  if(spec.long){
    const wide=a.style.width*2.5
    chest.at(rest,SHOULDER[0]*wide,SHOULDER[1],SHOULDER[2])
    if(k)way.multiplyScalar(MUZZLE).add(bore).sub(rest).normalize()
    // Exact at the muzzle while aiming, exact at the shoulder otherwise.
    if(k)bore.addScaledVector(a.aim,MUZZLE).addScaledVector(way,-MUZZLE)
    else bore.copy(rest).addScaledVector(way,spec.long)
    if(share<1){
      const [x,y,z]=ACROSS
      level.set(chest.rx*x+chest.ux*y+chest.fx*z,chest.ry*x+chest.uy*y+chest.fy*z,chest.rz*x+chest.uz*y+chest.fz*z).normalize()
      chest.at(rest,CARRY[0]*wide,CARRY[1],CARRY[2]).addScaledVector(level,spec.long)
      bore.lerpVectors(rest,bore,share)
      way.lerpVectors(level,way,share).normalize()
    }
  }
  // Straight up or down has no heading of its own, the person has one.
  const flat=Math.sqrt(way.x*way.x+way.z*way.z),pitch=-Math.atan2(way.y,flat)
  flat>1e-4?gun.heading(way.x/flat,way.z/flat,0,pitch):gun.heading(a.face.x,a.face.z,0,pitch)
  gun.p.copy(bore)
}

// Moves the wrist of arm s to the weapon, in the frame of the body.
export function reach(s,body,size){
  const h=s>0?specs[held].left:specs[held].right,[px,py,pz]=h.pole
  gun.at(rest,h.x,h.y,h.z).sub(body.p).multiplyScalar(1/size)
  rest.set(rest.x*body.rx+rest.y*body.ry+rest.z*body.rz,rest.x*body.ux+rest.y*body.uy+rest.z*body.uz,rest.x*body.fx+rest.y*body.fy+rest.z*body.fz)
  specs[held].long?wrist.copy(rest):wrist.lerp(rest,share)
  within(wrist,shoulder,ARM*1.995)
  hinge(elbow,shoulder,wrist,ARM,px,py,pz)
}
const turn=quat()
// Turns the hand itself. A hand that is a part of its own moves along.
export function grasp(palm,s,frame,loose){
  const h=s>0?specs[held].left:specs[held].right
  turn.copy(gun.q).multiply(h.turn)
  specs[held].long?palm.q.copy(turn):palm.q.slerp(turn,share)
  if(!loose)return
  frame.at(palm.p,wrist.x,wrist.y,wrist.z)
  palm.p.add(rest.set(0,-PALM*frame.size,0).applyQuaternion(palm.q))
}

const METAL=0x2b2e32,STEEL=0xa9afb4
// The dull finish of service weapons, see src/render/materials/device.js.
const DULL=4
const full={
  rifle:[['rifleMetal',METAL,MAT.DEVICE],['rifleGrip',0,MAT.DEVICE]],
  shotgun:[['shotgunMetal',METAL,MAT.DEVICE],['shotgunGrip',0,MAT.DEVICE]],
  pistol:[['pistol',METAL,MAT.DEVICE]],
  branch:[['branch',STEEL,MAT.METAL]]
}
const far={rifle:[['rifleFar',METAL,MAT.DEVICE]],shotgun:[['shotgunFar',METAL,MAT.DEVICE]],pistol:full.pistol,branch:full.branch}
// In the distance: width, height and length of a bar, its middle, its colour.
const BAR=[.045,.08,.78,-.012,.06,METAL]
const bars={rifle:BAR,shotgun:BAR,pistol:[.03,.1,.2,-.03,.15,METAL],branch:[.07,.1,.36,-.02,.018,STEEL]}
// Two parts from close by, one from further off, one bar in the distance. Who
// is near enough for a close-up of the body holds that of the weapon as well.
export function show(rig,lod){
  if(lod===2){
    const [w,h,d,y,z,paint]=bars[held],m=rig.take('box',paint,w,h,d,0,MAT.PLAIN)
    gun.at(m.p,0,y,z)
    m.q.copy(gun.q)
    return
  }
  const pieces=weaponPieces()
  for(const [shape,paint,mat] of (lod?far:full)[held]){
    const {p,s}=pieces[shape],m=rig.take(!lod&&near&&closeUps.get(shape)||shape,paint||color,s[0],s[1],s[2],mat===MAT.DEVICE?DULL:0,mat)
    gun.at(m.p,p[0],p[1],p[2])
    m.q.copy(gun.q)
  }
}
// A long weapon slips from the hand of somebody who falls and ends up flat on
// the ground beside it.
export function dropped(rig,a,look,at,lod){
  if(!take(a,look)||!specs[held].long)return
  const ground=a.p.y+.03,high=Math.min(1,Math.max(0,(at.y-ground)*2.2)),c=Math.cos(look.turn*2.4),s=Math.sin(look.turn*2.4)
  gun.heading(a.face.x*c+a.face.z*s,a.face.z*c-a.face.x*s,0,.5*high)
  // On its side, as far as it is down.
  const roll=(1-high)*Math.PI*.25,{x,y,z,w}=gun.q,u=Math.sin(roll),v=Math.cos(roll)
  gun.turn(x*v+y*u,y*v-x*u,z*v+w*u,w*v-z*u)
  gun.p.set(at.x,Math.max(ground,at.y-.04),at.z)
  show(rig,lod)
}
