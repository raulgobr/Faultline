import R from '@dimforge/rapier3d-simd-compat'
import {vec,clamp,damp,ID} from './common.js'
import {WATER} from './world.js'
import {displayed} from './motion.js'
import {isWall} from './lens-room.js'

// The camera of the player's aircraft. It stands behind the machine on the line of
// sight and a little above, so the crosshair stays free. It only turns with the mouse:
// the horizon never leans, whatever the aircraft does. One cast of a small ball keeps
// it out of walls. The camera of the other vehicles looks at every object around it
// each few metres, which is too much at this speed.
const places={helicopter:{back:16.5,lift:5.7,down:.9,pivot:2.7},jet:{back:18.5,lift:4.7,down:.35,pivot:1.6}}
const LOW=1.4               // metres above the water at least
const STRETCH=.013          // it falls behind a little with speed, metres for each m/s
const EASE=2.6              // out again after a wall, per second
const BOARDING=.55          // seconds from the eyes of the player to its place
const lens=new R.Ball(.5)
let targets=null
const solid=c=>isWall(targets.get(c.handle))
function free(arena,from,way,far){
  targets=arena.physics.targets
  const hit=arena.physics.scene.castShape(from,ID,way,lens,0,far,true,undefined,undefined,undefined,undefined,solid)
  targets=null
  return hit?Math.max(0,hit.time_of_impact-.05):far
}

const pivot=vec(),goal=vec(),way=vec(),dir=vec(),above=vec()
export function follow(arena,craft,view){
  const {p}=displayed(craft.obj,view),spec=places[craft.wings],dt=view.age||0
  const cam=craft.camera??={since:0,far:1,from:craft.eye.clone().sub(p),stretch:0}
  cam.stretch=damp(cam.stretch,Math.min(4,Math.abs(craft.speed)*STRETCH),2.4,dt)
  dir.set(0,0,-1).applyQuaternion(view.q)
  pivot.copy(p).y+=spec.pivot
  // Upwards as the picture has it, so the machine is always as far below the crosshair,
  // and further if one looks down on the whole disc of its rotor.
  above.set(0,1,0).applyQuaternion(view.q)
  goal.copy(p).addScaledVector(dir,-spec.back-cam.stretch).addScaledVector(above,spec.lift*(1-spec.down*Math.min(0,dir.y)))
  goal.y=Math.max(goal.y,WATER+LOW)
  way.subVectors(goal,pivot)
  const full=way.length(),open=free(arena,pivot,way.divideScalar(full),full)/full
  // In at once, or it would be inside the wall. Out again without haste.
  cam.far=open<cam.far?open:Math.min(open,damp(cam.far,1,EASE,dt)+.02*dt)
  view.eye.copy(pivot).addScaledVector(way,full*cam.far)
  cam.since+=dt
  const t=clamp(cam.since/BOARDING,0,1)
  if(t<1)view.eye.lerpVectors(goal.copy(cam.from).add(p),view.eye,t*t*(3-2*t))
}
