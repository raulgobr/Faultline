import {quat,vec} from './common.js'
import {drawAirliner} from './airliner-draw.js'
import {TAG} from './tracks.js'

// The aeroplanes in the picture, between their last two steps.
const p=vec(),q=quat()
export function drawTraffic(traffic,scene,view,castShadows){
  const late=view?.alpha==null||view.resetMotion||view.alpha>=1?0:1-view.alpha
  for(const plane of traffic.planes){
    let at=plane.p,turn=plane.q
    if(late&&plane.state!=='docked'){
      at=p.lerpVectors(plane.p,plane.was.p,late)
      turn=q.copy(plane.q).slerp(plane.was.q,late)
    }
    drawAirliner(scene,plane,at,turn,castShadows,scene.tracks.follow(plane,at,turn)*TAG)
  }
}
