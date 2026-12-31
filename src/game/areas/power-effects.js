import {vec} from '../common.js'
import {SMOKE} from '../effects-kinds.js'
import {SHELL,shellRadius} from './power-shapes.js'
import {CHIMNEY} from './power-cooling.js'

// The breath of the power station: white vapour over the cooling towers and a
// thin grey trail from the chimneys, as long as it runs. A few large clouds
// each, so the plume can be seen from the whole city and costs nearly nothing.
const EVERY=.75,SEEN=1000        // seconds, metres
const at=vec(),v=vec(),RIM=SHELL.rings.at(-1),WIDE=shellRadius(RIM)

function vapour(fx,shell){
  const {p}=shell.s,turn=Math.random()*Math.PI*2,r=WIDE*.5*Math.sqrt(Math.random())
  at.set(p.x+Math.sin(turn)*r,RIM-2+Math.random()*4,p.z+Math.cos(turn)*r)
  v.set(.6+Math.random(),5.4+Math.random()*1.8,(Math.random()-.5)*1.4)
  fx.puff(at,v,21+Math.random()*7,14+Math.random()*4,0xf2f3f1,SMOKE,.34,0,1.7)
}
function trail(fx,chimney){
  const {p}=chimney
  at.set(p.x,CHIMNEY.high+1,p.z)
  v.set(.8,3.8+Math.random(),(Math.random()-.5)*.6)
  fx.puff(at,v,5+Math.random()*2,10,0x9c9a97,SMOKE,.26,0,1.6)
}
let clock=0
export const plantEffects={
  cues:{},
  step(fx,dt,arena){
    const {plant}=arena
    if(!plant?.live||!fx.quality)return
    clock+=dt
    if(clock<EVERY)return
    clock=0
    const eye=arena.viewer,near=o=>!eye||(o.p.x-eye.x)**2+(o.p.z-eye.z)**2<SEEN*SEEN
    for(const shell of plant.shells)if(shell.standing&&near(shell.s))vapour(fx,shell)
    for(const c of plant.chimneys)if(!c.down&&c.ids.get('part8')?.standing&&near(c))trail(fx,c)
  }
}
