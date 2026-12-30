import {vec} from './common.js'

// Would the player watch a vehicle appear here? Only what lies in front of
// them counts, with room for a quick turn of the head, and only if no
// building or ruin stands in between.
const WIDE=.35,AT_HAND=14
const ray=vec()
export function inView(arena,p,height=1.4){
  const player=arena.response?.player,eye=player?.eye
  if(!eye||!Number.isFinite(player.yaw))return false
  ray.set(p.x-eye.x,height-eye.y,p.z-eye.z)
  const d=ray.length(),pitch=player.pitch||0,level=Math.cos(pitch)
  if(d<.1)return true
  ray.multiplyScalar(1/d)
  const facing=Math.sin(pitch)*ray.y-level*(Math.sin(player.yaw)*ray.x+Math.cos(player.yaw)*ray.z)
  if(facing<WIDE&&d>AT_HAND)return false
  return !arena.physics?.ray?.(eye,ray,d-3,null,true)
}
