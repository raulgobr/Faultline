import R from '@dimforge/rapier3d-simd-compat'
import {vec,clamp,damp,ID} from './common.js'
import {canStand,clearAerial} from './navigation.js'
import {WATER,onLand} from './world.js'
import {groundUnder,inCountry} from './terrain-contact.js'
import {displayed} from './motion.js'
import {LensRoom,glide,isWall,offHull} from './lens-room.js'

// What every handler in pilot.js needs: a camera behind the vehicle, and a free
// place beside it.

// Yaw of a body that faces -Z at rest, like player.yaw.
export const headingOf=q=>Math.atan2(2*(q.x*q.z+q.w*q.y),1-2*(q.x*q.x+q.y*q.y))

// Nothing else stops the camera at once. Pulling it in for every lamp post, trunk and
// car would jerk the picture. What would fill it is avoided, see lens-room.js.
const lens=new R.Ball(.34)
let targets=null
const solid=c=>isWall(targets.get(c.handle))
function free(arena,from,dir,far){
  const {scene}=arena.physics
  targets=arena.physics.targets
  const hit=scene.castShape(from,ID,dir,lens,0,far,true,undefined,undefined,undefined,undefined,solid)
  targets=null
  return hit?hit.time_of_impact:far
}

const pivot=vec(),goal=vec(),way=vec(),flat=vec(),base=vec(),eye=vec()
const DROP=1.5            // metres that the camera may sink when the player looks up
const EASE=3.2            // how fast it moves out again, per second
const HURRY=5             // and in, away from what is no wall, or not there yet
const SOON=.5             // seconds that it looks ahead for walls
const BOARDING=.45        // seconds from the eyes of the player to the camera
// Puts `eye` on the line from the pivot to the goal, with both ends lowered. Returns
// how far along it that is.
function stand(arena,cam,rise,lower,dt){
  base.copy(pivot).y-=Math.min(lower,rise)
  way.subVectors(goal,base).y-=lower
  const full=cam.full=way.length(),open=Math.min(full,cam.room.far,cam.soon)
  way.divideScalar(full)
  // In at once, or it would be inside the wall. Out again without haste.
  const eased=cam.since?glide(cam.far,open,open<cam.far?HURRY:EASE,dt,full*.8):open
  const far=Math.min(free(arena,base,way,full),full,eased)
  eye.copy(base).addScaledVector(way,Math.max(0,far-.02))
  return far
}
// Low down there is only the place behind the hull. If a wall does not leave that, the
// camera goes up again, no further than it has to, and looks over the roof.
function clearHull(arena,cam,obj,rise,dt){
  const {room}=cam
  let far=stand(arena,cam,rise,room.lower,dt),low=0,high=room.lower
  if(!high||offHull(obj,eye))return far
  for(let i=0;i<5;i++){
    const middle=(low+high)*.5
    stand(arena,cam,rise,middle,dt)
    if(offHull(obj,eye))low=middle
    else high=middle
  }
  return stand(arena,cam,rise,room.lower=low,dt)
}
// How much a wall will leave of the same line in a moment. By then the camera has moved
// most of the way and does not have to jump. It holds until that moment has passed.
function lookAhead(arena,craft,cam,reach){
  const speed=craft.speed||0
  if(cam.since>cam.until)cam.soon=Infinity
  if(Math.abs(speed)<2)return
  base.add(flat.set(0,0,-speed*SOON).applyQuaternion(craft.obj.q))
  const far=free(arena,base,way,cam.full)
  // Any closer, and the vehicle itself is about to meet that wall.
  if(far<reach||far>=cam.full||far>cam.soon)return
  cam.soon=far
  cam.until=cam.since+SOON
}
// Behind and above the vehicle, along the way the player looks. The picture turns
// with the mouse only, so the crosshair never drifts.
//   height  of the point it looks over, above the middle of the vehicle
//   back    metres behind that point, lift  metres above it
//   reach   half of the length of the vehicle: the camera stays off its hull
export function chase(arena,craft,view,{height,back,lift=1,reach=back*.5}){
  const {p}=displayed(craft.obj,view),dt=view.age||0
  const cam=craft.camera??={y:p.y,far:back,from:craft.eye.clone(),since:0,full:back,soon:Infinity,until:0,
    room:new LensRoom(free)}
  // The hull bobs over rubble. The camera only takes the slow part of that.
  cam.y=clamp(damp(cam.y,p.y,7,dt),p.y-1.1,p.y+1.1)
  // From the middle of the hull up to the pivot, in case there is a ceiling.
  pivot.set(p.x,p.y,p.z)
  const rise=height+cam.y-p.y
  pivot.y+=Math.max(0,free(arena,pivot,way.set(0,1,0),rise)-.02)
  way.set(0,0,-1).applyQuaternion(view.q)
  const slope=clamp(-way.y,-1,1),up=Math.max(slope*back,-DROP)+lift
  flat.set(way.x,0,way.z)
  if(flat.lengthSq()<1e-6)flat.set(0,0,-1).applyQuaternion(craft.obj.q).setY(0)
  flat.normalize()
  const behind=Math.max(back*Math.sqrt(1-slope*slope),reach*clamp(1-up/3,0,1))
  goal.copy(pivot).addScaledVector(flat,-behind)
  goal.y+=up
  if(!onLand(goal.x,goal.z))goal.y=Math.max(goal.y,WATER+1.2)
  // Downhill the slope behind the vehicle is higher than its roof.
  else if(inCountry(goal.x,goal.z))goal.y=Math.max(goal.y,groundUnder(arena,goal.x,goal.z)+1.5)
  const above=pivot.y-p.y
  cam.room.settle(arena,craft,pivot,goal,above,reach,dt)
  cam.far=clearHull(arena,cam,craft.obj,above,dt)
  lookAhead(arena,craft,cam,reach)
  cam.since+=dt
  const t=clamp(cam.since/BOARDING,0,1)
  if(t<1)view.eye.lerpVectors(cam.from,eye,t*t*(3-2*t))
  else view.eye.copy(eye)
}

const spot=vec(),line=vec()
const EYE=1.735
// Sides first, then the ends. Shares of the half width and of the half length.
const doors=[[-1,0],[1,0],[-1,.5],[1,.5],[-1,-.5],[1,-.5],[-1,.9],[1,.9],[-1,-.9],[1,-.9],[0,1],[0,-1]]
// Leaves the player on foot on free ground beside the vehicle, else on its roof,
// else in the air above. Nobody gets out through a wall. `side` is -1 for a
// driver who sits on the left.
export function stepOut(arena,player,obj,side=-1){
  const {p,q,s}=obj
  const ground=(x,z)=>arena.physics.ray(spot.set(x,p.y+s.y*.5+.4,z),line.set(0,-1,0),s.y+3.2,obj,false)
  for(const [x,z] of doors){
    const w=Math.abs(x)*(s.x*.5+.72),d=Math.abs(z)*(s.z*.5+(x?0:.8))
    const at=vec(-side*Math.sign(x)*w,0,Math.sign(z)*d).applyQuaternion(q).add(p)
    const hit=ground(at.x,at.z)
    if(!hit||hit.normal.y<.6||hit.p.y<WATER+.4)continue
    at.y=hit.p.y+EYE
    if(!canStand(arena,at))continue
    line.subVectors(at,spot.set(p.x,Math.max(p.y,at.y-.4),p.z))
    const far=line.length()
    if(arena.physics.ray(spot,line.divideScalar(far),far,obj,false))continue
    return place(player,at,false)
  }
  const top=vec(p.x,p.y+s.y*.5+EYE+.25,p.z)
  if(canStand(arena,top))return place(player,top,false)
  top.y+=2
  return place(player,clearAerial(arena,top)??top,true)
}
function place(player,at,flying){
  player.eye.copy(at)
  player.flying=flying
  player.grounded=!flying
  return !flying
}
