import {ID,quat,vec} from './common.js'
import {bakedParts,isBaked} from './airliner-parts.js'

// How an airliner moves its own parts and reaches the picture. `pose` holds shares
// from 0 to 1: gear (1 is down), flaps, slats, spoilers, reverse, from -1 to 1:
// rudder, elevator, aileron, and radians: fan, roll (of the wheels), steer. `spool`
// is the speed of the engines from 0 to 1: above a third blades become a disc.
export const newPose=()=>({gear:1,flaps:0,slats:0,spoilers:0,reverse:0,rudder:0,elevator:0,aileron:0,fan:0,spool:0,roll:0,steer:0})
const RESTING=newPose()

const FAR=[170,260,380],MERGED=.985,DISC=.34,WHEELS=7
const at=vec(),off=vec(),turn=quat(),way=quat(),more=quat(),X=vec(1),Y=vec(0,1),Z=vec(0,0,1)
// One part around its hinge: all the way out at k=1.
function swing(scene,into,g,k,p,q,tag){
  turn.setFromAxisAngle(g.axis,g.turn*k)
  at.copy(g.shift).multiplyScalar(k).add(g.at).applyQuaternion(q).add(p)
  into.place(scene.model(g.parts),at,way.copy(q).multiply(turn),tag)
}
const SHARE={flap:'flaps',slat:'slats',spoiler:'spoilers',aileron:'aileron',elevator:'elevator',rudder:'rudder'}
// Whether the thing around `at` of the plane deserves its close-up.
const close=(scene,g,reach,p,q)=>scene.closeTo(off.copy(g.at).applyQuaternion(q).add(p).distanceToSquared(scene.eye),reach)
function legs(scene,near,list,pose,p,q,tag){
  const up=1-pose.gear,{moving}=scene
  for(const g of list.gear){
    // A large plane has eighteen wheels: only those one stands beside are fine.
    const into=near&&close(scene,g,g.wheel*3-WHEELS,p,q)?moving.close:moving
    turn.setFromAxisAngle(g.axis,g.turn*up)
    if(g.nose&&pose.steer)turn.multiply(more.setFromAxisAngle(Y,pose.steer))
    at.copy(g.at).applyQuaternion(q).add(p)
    way.copy(q).multiply(turn)
    into.place(scene.model(g.parts),at,way,tag)
    for(const w of g.wheels){
      off.copy(w.at).applyQuaternion(way).add(at)
      more.setFromAxisAngle(X,-pose.roll*w.flip)
      into.place(scene.model(w.parts),off,turn.copy(way).multiply(more),tag)
    }
  }
  for(const g of list.doors)swing(scene,near?moving.close:moving,g,up,p,q,tag)
}
function engines(scene,list,pose,p,q,tag){
  for(const e of list.engines){
    const into=close(scene,e,e.r*2,p,q)?scene.moving.close:scene.moving
    at.copy(e.at).applyQuaternion(q).add(p)
    if(e.cowl){
      into.place(scene.model(e.cowl),at,q,tag)
      off.set(0,0,pose.reverse*e.r*.56).applyQuaternion(q).add(at)
      into.place(scene.model(e.sleeve),off,q,tag)
    }
    const fast=pose.spool>DISC&&e.disc
    into.place(scene.model(fast?e.disc:e.blades),at,way.copy(q).multiply(turn.setFromAxisAngle(Z,-pose.fan)),tag)
  }
}
// What moves on wings and tail. Further away the plane is one mesh with all of it at
// rest, and only what is out of its place is drawn on top.
function moved(scene,list,pose,all,p,q,tag){
  for(const g of list.movers){
    const k=pose[SHARE[g.kind]]*(g.kind==='aileron'?g.side:1)
    if(k||all(g))swing(scene,scene.moving,g,k,p,q,tag)
  }
}
const never=()=>false,seen={WingR:false,WingL:false,Tail:false}
const bySide=g=>g.kind==='rudder'||g.kind==='elevator'?seen.Tail:g.side>0?seen.WingR:seen.WingL
function drawBaked(scene,plane,list,near,p,q,tag){
  const {moving}=scene,pose=plane.pose??RESTING
  if(!near){
    moving.place(scene.model(list.whole),p,q,tag)
    if(pose.gear>=MERGED)moving.place(scene.model(list.legs),p,q,tag)
    else if(pose.gear>0)legs(scene,false,list,pose,p,q,tag)
    moved(scene,list,pose,never,p,q,tag)
    return
  }
  for(const g of list.pieces){
    const into=close(scene,g,g.reach,p,q)?moving.close:moving
    if(g.id in seen)seen[g.id]=into!==moving
    into.place(scene.model(g.parts),p,q,tag)
  }
  if(pose.gear>0)legs(scene,true,list,pose,p,q,tag)
  moved(scene,list,pose,bySide,p,q,tag)
  engines(scene,list,pose,p,q,tag)
}
// The plain stand-in for the canvas and until the models are there.
function drawPlain(scene,plane,far,near,p,q,tag){
  const {moving}=scene,{pose}=plane
  if(far||!pose){moving.place(scene.model(far?plane.far:plane.parts),p,q,tag);return}
  const into=near?moving.close:moving
  into.place(scene.model(plane.body),p,q,tag)
  if(pose.gear>0)for(const g of plane.gear)swing(scene,into,g,1-pose.gear,p,q,tag)
  for(const g of plane.flaps)swing(scene,into,g,pose.flaps,p,q,tag)
  for(const g of plane.fans)swing(scene,into,g,0,p,q,tag)
}
// Draws `plane` with its wheels at p. Call it once per picture for every plane that
// stands or flies: it looks itself whether anybody can see it.
export function drawAirliner(scene,plane,p=plane.p,q=plane.q??ID,castShadows=false,tag=0){
  const {eye}=scene,dx=p.x-eye.x,dy=p.y-eye.y,dz=p.z-eye.z,d2=dx*dx+dy*dy+dz*dz
  const level=scene.close>=24?2:scene.close>=16?1:0,far=d2>FAR[level]**2,baked=isBaked(plane.type)
  const list=baked?bakedParts(plane.type,plane.livery,plane.number):null
  if(castShadows&&!far)scene.shadowObjects.place(scene.model(baked?plane.pose?.gear<.5?list.whole:list.standing:plane.parts),p,q)
  if(!scene.visible(dx,dy,dz,plane.wide))return
  const near=!far&&scene.closeTo(d2,plane.wide)
  if(!baked)drawPlain(scene,plane,far,near,p,q,tag)
  else if(far)scene.moving.place(scene.model(list.far),p,q,tag)
  else drawBaked(scene,plane,list,near,p,q,tag)
}
