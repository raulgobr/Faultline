import {pick,rand,vec} from '../common.js'
import {FIRE,GLOW,SMOKE,signed} from '../effects-kinds.js'
import {drawJet} from '../effects-water.js'

// Smoke of the emergency generator and the hot breath of the engine on its test stand.
const FAR=420
const at=vec(),flow=vec(),SOOT=[0x3a3836,0x4a4744,0x2d2c2b],HAZE=[0xb9b5ab,0xc9c5ba,0xa8a49b]

export const cargoEffects={
  step(fx,dt,arena){
    const works=arena.cargoworks
    if(!works)return
    const {generator:g,engine:e,clock}=works
    if(g?.level>.04&&g.p.distanceToSquared(fx.eye)<FAR*FAR)exhaust(fx,dt,g,clock)
    if(e?.level>.1&&e.mouth.distanceToSquared(fx.eye)<FAR*FAR)jet(fx,dt,e,clock)
  },
  draw(fx,arena){
    const jets=arena.fuelfarm?.foam.jets
    if(jets)for(const c of jets)drawJet(fx,c)
  }
}
// Black while it starts, a thin grey line once it is warm.
function exhaust(fx,dt,g,clock){
  if((clock.smoke-=dt)>0)return
  const cold=1-g.level
  clock.smoke=(.26-.05*fx.quality)*(1+g.level)
  const s=fx.puff(at.set(g.p.x+signed()*.12,g.p.y+2.35,g.p.z-1.2),flow.set(.6+signed()*.3,rand(2.2,3.4)+cold*1.6,signed()*.3),rand(.5,.8)+cold*.7,rand(3,4.6),pick(SOOT),SMOKE,.24+cold*.34)
  if(s)s.swell=1.5
}
function jet(fx,dt,e,clock){
  if((clock.jet-=dt)>0)return
  clock.jet=.07-.014*fx.quality
  const {mouth,level}=e,speed=rand(22,32)*level
  const s=fx.puff(at.set(mouth.x+signed()*.5,mouth.y+signed()*.5,mouth.z+rand(0,1.5)),flow.set(signed()*1.6,rand(.4,1.6),speed),rand(1.1,1.7),rand(.7,1.1),pick(HAZE),SMOKE,.13*level)
  if(s)s.swell=3.2
  if(Math.random()<.5*level)fx.puff(at.set(mouth.x,mouth.y,mouth.z+.2),flow.set(0,0,speed*.6),rand(.7,1),rand(.09,.16),0x7fb0ff,Math.random()<.5?FIRE:GLOW,.4*level)
}
