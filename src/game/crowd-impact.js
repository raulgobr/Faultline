import {vec,clamp} from './common.js'

const traceStart=vec(),travel=vec(),wallNormal=vec()
// Sweep a padded torso path against the same world solids as the round.
// The projected height follows the falling upper body. Terrain and tower
// footprints still use Crowd.support and Crowd.constrain.
export function slideBody(a,physics,dt){
  const {p,v,style}=a
  const length=Math.hypot(v.x,v.z)*dt
  if(length<.0001||!physics?.ray){
    p.addScaledVector(v,dt)
    return
  }
  travel.set(v.x,0,v.z).normalize()
  const radius=.30*style.size
  const height=Math.max(.24,1.04-1.6*a.deathAge)*style.size
  traceStart.copy(p)
  traceStart.y+=height
  const hit=physics.ray(traceStart,travel,length+radius,null,true)
  if(!hit?.normal||Math.abs(hit.normal.y)>.76){
    p.addScaledVector(v,dt)
    return
  }
  wallNormal.copy(hit.normal).setY(0).normalize()
  const fraction=clamp((hit.dist-radius)/length,0,1)
  p.addScaledVector(v,dt*fraction)
  v.addScaledVector(wallNormal,-Math.min(0,v.dot(wallNormal)))
  p.addScaledVector(v,dt*(1-fraction))
  // Turn along the surface so the scripted torso stays on the near side.
  if(a.fallDir.dot(wallNormal)<-.08){
    const side=a.fallDir.x*wallNormal.z-a.fallDir.z*wallNormal.x
    a.fallDir.set(wallNormal.z,0,-wallNormal.x).multiplyScalar(side<0?-1:1)
  }
}
