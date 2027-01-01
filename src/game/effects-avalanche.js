import {UP,rand,vec} from './common.js'
import {SMOKE,signed} from './effects-kinds.js'
import {RUNS} from './cableway-avalanche.js'

// The cloud of powder that an avalanche drives along: it rises from the bodies that run
// and hides them, rolls down the slope with them, and hangs over their track for a while.
// It has to stand well above the ground, where a cloud fades out softly.
const POWDER=[0xf4f7fa,0xe9eff4,0xfcfdfe]
const SEEN=2600,CLOSE=110
const EACH=[.3,1,2]                         // puffs in a step, by quality
const at=vec(),v=vec()
let due=0,turn=0

export const avalancheEffects={
  cues:{
    // A block bursts out of the cornice.
    avalanche(fx,p,size,dir){
      if(size!==2||!dir)return
      for(let i=0;i<9;i++){
        const s=fx.puff(at.copy(p).add(vec(signed()*3,1+signed()*1.5,signed()*3)),v.copy(dir).multiplyScalar(rand(3,11)).addScaledVector(UP,rand(-3,3)),rand(3.2,7),rand(1.6,3.4),POWDER[i%3],SMOKE,.85)
        if(s)s.spray=i%3===0
      }
    }
  },
  step(fx,dt,arena){
    const snow=arena.cableway?.snow
    if(!snow?.running)return
    for(due+=EACH[fx.quality];due>=1;due--)rise(fx,snow)
  }
}
// One body after the other, and the front three times as often as the rest.
function rise(fx,snow){
  const i=(turn++)%4?turn*17%snow.count:snow.front
  if(i<0||snow.state[i]!==RUNS||snow.speed[i]<2)return
  const far=Math.hypot(snow.x[i]-fx.eye.x,snow.z[i]-fx.eye.z)
  if(far>SEEN)return
  const pace=snow.speed[i],fast=Math.min(1,pace/24),x=snow.vx[i],z=snow.vz[i],keeps=rand(.72,1.08)
  // Down the slope with the snow, or it would fly out into the air.
  const fall=Math.sqrt(Math.max(0,pace*pace-x*x-z*z)),size=(6+11*fast)*rand(.7,1.35)*(far<CLOSE?.7:1)
  at.set(snow.x[i]+x*.2+signed()*4,snow.y[i]-fall*.2+size*rand(.22,.55),snow.z[i]+z*.2+signed()*4)
  v.set(x*keeps+signed()*2.5,-fall*keeps+rand(1.5,4)+4*fast*Math.random(),z*keeps+signed()*2.5)
  fx.puff(at,v,size,rand(2.4,4.4)+1.8*fast,POWDER[turn%3],SMOKE,.5+.35*fast)
}
