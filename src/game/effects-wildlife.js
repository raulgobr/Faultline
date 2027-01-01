import {vec} from './common.js'
import {SMOKE} from './effects-kinds.js'
import {MEASURES} from './wildlife-pose.js'

// Earth and dust from the hooves of animals that run, and where one of them falls.
const EVERY=.07,FAR=46,UP=vec(0,1,0)
const EARTH=0x9a8a6c
const spot=vec(),back=vec()
let due=0,turn=0

const cues={
  animalFall(fx,p,tall){
    if(fx.eye&&fx.eye.distanceToSquared(p)>90**2)return
    fx.dust(spot.copy(p),Math.min(1.6,tall*.9),UP,.5)
  }
}
function step(fx,dt,arena){
  const wild=arena.wildlife
  if(!wild?.awake.length||(due-=dt)>0)return
  due=EVERY
  for(const g of wild.awake){
    if(g.near>FAR||g.state!=='flee')continue
    const a=g.members[turn++%g.members.length],m=MEASURES[a.kind]
    if(a.dead||a.speed<m.trot*1.4||fx.eye&&Math.hypot(a.x-fx.eye.x,a.z-fx.eye.z)>FAR)continue
    back.set(Math.sin(a.yaw)*.8,.7,Math.cos(a.yaw)*.8).normalize()
    spot.set(a.x+Math.sin(a.yaw)*m.tall*.4,a.y+.05,a.z+Math.cos(a.yaw)*m.tall*.4)
    fx.puff(spot,back,.25+m.tall*.5,.9,EARTH,SMOKE,.22)
    if(m.mass>40)fx.spray('stone',spot,2,.05,2.6,back)
  }
}
export const wildlifeEffects={cues,step}
