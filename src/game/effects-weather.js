import {rand,vec} from './common.js'
import {spray} from './effects-chips.js'

// Where a bolt ends: a white glare, sparks and a puff of torn off dust. The
// channel in the sky belongs to the renderer, see src/render/rain-bolt.js.
const at=vec()

function strike(fx,p,power){
  if(p.distanceToSquared(fx.eye)>900**2)return
  fx.flash(at.copy(p).setY(p.y+.6),-210*power,.16)
  spray(fx,'spark',p,26,.4,13)
  for(let i=0;i<3;i++)fx.puff(at.set(p.x+rand(-.5,.5),p.y+.3,p.z+rand(-.5,.5)),vec(rand(-1,1),rand(1.5,3.5),rand(-1,1)),
    rand(.8,1.4),rand(1.2,2.2),0xb9b4ac,40,.5)
}
export const weatherEffects={cues:{lightning:strike,thunder(){}}}
