import {vec} from './common.js'

// Would the player watch something appear or vanish here? Only what lies in
// front of them counts, with room for a quick turn of the head, and only if
// no building or ruin stands in between. A lamp post or a passing car hides
// nothing. Something that is already there must not count as its own cover, so
// pass it as `self`.
const WIDE=.35,AT_HAND=14
export const COVER={tower:true,ground:true,ruin:true,bridge:true,falling:true,section:true}
const ray=vec()
export function inView(arena,p,height=1.4,self=null){
  const player=arena.response?.player??arena.trafficGrid?.player,eye=player?.eye
  if(!eye||!player.dir)return false
  ray.set(p.x-eye.x,height-eye.y,p.z-eye.z)
  const d=ray.length()
  if(d<.1)return true
  if(ray.multiplyScalar(1/d).dot(player.dir)<WIDE&&d>AT_HAND)return false
  const hit=arena.physics?.ray?.(eye,ray,d-3,self)
  return !hit||!!hit.obj&&!COVER[hit.obj.kind]
}

// Hostile sight and projectiles share one idea of cover. The vehicle that the
// player drives is not cover, it is the target.
export function obstacle(arena,origin,dir,range,self){
  const ph=arena.physics
  return ph.responseRay?ph.responseRay(origin,dir,range,self):ph.ray(origin,dir,range,self)
}
export function cover(arena,origin,dir,range,self){
  const hit=obstacle(arena,origin,dir,range,self),{driven}=arena.physics
  return driven&&hit?.obj===driven?null:hit
}

// Aircraft come in from beyond the picture. Try the preferred bearing around
// the target first, then further and further to both sides of it. Returns the
// bearing and leaves the place in `out`.
const TURNS=12,STEP=.52,RANGES=[150,260]
export function flyIn(arena,target,bearing,altitude,out){
  for(const range of RANGES)for(let i=0;i<TURNS;i++){
    const angle=bearing+(i%2?1:-1)*Math.ceil(i/2)*STEP
    out.set(target.x+Math.sin(angle)*range,0,target.z-Math.cos(angle)*range)
    out.y=altitude(out.x,out.z)
    if(!inView(arena,out,out.y))return angle
  }
  return bearing
}
