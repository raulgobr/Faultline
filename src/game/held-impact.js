import {vec,damp} from './common.js'
import {fracture} from './structure.js'
import {massOf} from './physics.js'
import {boatImpact} from './boat-damage.js'

// Metres per second. Below this a gripped object is being placed or steered
// around a corner and only pushes against things.
export const RAM_SPEED=8
const pause=.2
const step=vec()

// Track how fast the gripped object really moves. Its body velocity also
// contains the pull of the grip while a wall holds it back. The wall stops it
// a step before the contact is reported, so after a sharp stop the swing
// still counts for three more.
// Returns how fast the viewer is closing in along the line of sight, smoothed
// over display frames of uneven length.
export function follow(held,eye,dir,dt){
  const grip=held.grip??={eye:eye.clone(),p:held.p.clone(),swing:vec(),slower:0,rush:0}
  grip.rush=damp(grip.rush,step.subVectors(eye,grip.eye).dot(dir)/dt,12,dt)
  grip.eye.copy(eye)
  step.subVectors(held.p,grip.p).multiplyScalar(1/dt)
  grip.p.copy(held.p)
  if(step.lengthSq()>.6*grip.swing.lengthSq()||++grip.slower>3){
    grip.swing.copy(step)
    grip.slower=0
  }
  return grip.rush
}
export const swung=held=>held.grip?.swing.lengthSq()>RAM_SPEED*RAM_SPEED

// The grip keeps carrying an object that hits something. The other body and
// the held bodywork take the damage of the swing.
export function ram(arena,a,b,hit){
  const held=a===arena.held?a:b,other=held===a?b:a
  if(!held.body||!held.grip||hit.ongoing||arena.time<(held.nextRam??0))return
  const {point,normal}=hit,velocity=o=>o===held?held.grip.swing:arena.pointSpeed(o,point)
  const speed=normal.dot(velocity(b))-normal.dot(velocity(a))
  if(speed<RAM_SPEED)return
  held.nextRam=arena.time+pause
  // Street furniture, cars and units give way. Everything else stands.
  const mass=other.active||other.vehicle||other.military?other.mass:
    ['bin','lamp','tree','sculpture'].includes(other.kind)?massOf(other)+(other.rooted??0):Infinity
  const energy=.5*speed*speed/(1/held.mass+1/mass)
  const outward=normal.clone().negate()
  if(other.military){
    if(energy>14)arena.response?.damage(other,point,Math.min(330,Math.sqrt(energy-14)*4.1),held===a?normal:outward)
    return
  }
  arena.collision(a,b,point,normal,speed,energy,hit.second)
  arena.collision(b,a,point,outward,speed,energy,hit.first)
  if(other.kind==='boat')boatImpact(arena,other,held,point,other===a?outward:normal,speed)
  if(other.kind!=='tower'||energy<60||held.breakUntil>arena.time)return
  held.breakUntil=arena.time+pause
  const tiles=fracture(other,point,Math.min(5,Math.max(2.4,Math.sqrt(energy)*.13)))
  if(tiles.length)arena.wound(other,tiles,point,'impact')
}
