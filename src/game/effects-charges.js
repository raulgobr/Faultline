import {vec,rand,TAU} from './common.js'
import {CORE,GLOW,SMOKE,signed} from './effects-kinds.js'
import {hue} from './effects-lights.js'
import {dust} from './effects-dust.js'
import {normalOf} from './charges-hold.js'

// Demolition charges. A cutting charge is a white crack and a jet of sparks and
// grit away from the column, then grey smoke that hangs at the place. It has
// nothing of the rolling fire of a shell.
const at=vec(),flow=vec(),across=vec()

function chargeSet(fx,p,r,dir){
  if(r<1)return
  fx.spray('spark',at.copy(p).addScaledVector(dir,.05),5,.06,2.4,dir)
}
function chargeBeep(fx,p,r,dir){
  fx.puff(at.copy(p).addScaledVector(dir,.12),flow.set(0,0,0),.34,.13,0xff4030,GLOW,.9)
}
function chargeBlow(fx,p,r,dir){
  at.copy(p).addScaledVector(dir,.35)
  fx.flash(at,320,.16)
  fx.puff(at,flow.set(0,0,0),2.1,.075,0xfff3d6,CORE,1)
  fx.spray('spark',at,34,.18,24,dir)
  fx.spray('stone',at,20,.12,13,dir)
  // The pressure leaves flat along the wall and in a jet away from it.
  across.set(dir.y,dir.z,dir.x).cross(dir).normalize()
  for(let i=0;i<9;i++){
    const a=TAU*i/9+rand(0,.6),speed=rand(5,11)
    flow.copy(across).applyAxisAngle(dir,a).multiplyScalar(speed).addScaledVector(dir,rand(1,4))
    fx.puff(at,flow,rand(.8,1.4),rand(.5,1),0x8f8a83,SMOKE,.62)
  }
  for(let i=0;i<7;i++){
    flow.copy(dir).multiplyScalar(rand(4,13))
    flow.x+=signed()*2.2;flow.y+=rand(.2,1.8);flow.z+=signed()*2.2
    fx.puff(at,flow,rand(1.2,2.1),rand(1.3,2.8),i%3?0x77726c:0x4c4844,SMOKE,.7)
  }
  dust(fx,p,2.1,dir,.6)
}

// The red lamps throw a little light on what the charges sit on.
const SEEN=45
function draw(fx,arena){
  const system=arena.charges
  if(!system)return
  const {list}=system
  for(let i=0;i<list.length;i++){
    const c=list[i]
    if(!system.lit(c,i)||c.p.distanceToSquared(fx.eye)>SEEN*SEEN)continue
    normalOf(c,flow)
    fx.lit.add(at.copy(c.p).addScaledVector(flow,.2),system.run&&!i?1.7:.45,hue.RED)
  }
}

export const chargeEffects={cues:{chargeSet,chargeBeep,chargeBlow},draw}
