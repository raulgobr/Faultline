import {vec,rand} from './common.js'
import {SMOKE} from './effects-kinds.js'
import {SHARD,shardShare} from './effects-shards.js'

// What leaves a wound: a short dark mist and a handful of drops along the way
// of the shot. The stains themselves belong to the crowd, see blood.js.
const FAR=48,DARK=[0x43070a,0x360506,0x530b0b]
const flow=vec()
const drops={spread:.05,speed:3.4,normal:null,up:.12,size:[.005,.017],life:[.3,.75],colors:DARK,time:0,craters:null}

export function bloodSpray(fx,p,r,dir){
  const distance=p.distanceTo(fx.eye)
  if(distance>FAR)return
  if(!fx.software){
    drops.normal=dir
    drops.speed=2.6+1.5*r
    drops.time=fx.time
    drops.craters=fx.craters
    fx.shards.burst(SHARD.STONE,p,Math.ceil(26*r*(.5+fx.quality*.25)*shardShare(distance,fx.quality)),drops)
  }
  for(let i=0;i<2;i++){
    flow.set(rand(-.35,.35),rand(-.1,.4),rand(-.35,.35))
    if(dir)flow.addScaledVector(dir,1.1+1.3*i)
    fx.puff(p,flow,(.13+.09*i)*(.7+.4*r),.2+.13*i,0x5a0d0c,SMOKE,.5-.18*i)
  }
}
