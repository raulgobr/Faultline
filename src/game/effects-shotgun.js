import {vec,rand,MAT} from './common.js'
import {SMOKE,CORE} from './effects-kinds.js'
import {SHARD} from './effects-shards.js'
import {LENGTH,WIDTH,presence} from './shotgun-shells.js'

const flow=vec(),axis=vec(),at=vec(),size=vec()
const powder=[0xff7725,0xffd69a,0xffa137],haze=0xb7b0a5
// Beyond this distance an empty case is smaller than a pixel.
const NEAR=34

// A short flame, burning powder and a slow roll of smoke. The grains are
// small: an ordinary spray of sparks is made to be seen from across a street
// and would hide the gun.
export function muzzleBlast(fx,p,r,dir){
  fx.burst=.1
  fx.flash(p,38,.1)
  if(!fx.software)fx.shards.burst(SHARD.SPARK,p,16+8*fx.quality,{spread:.03,speed:21,normal:flow.copy(dir).multiplyScalar(2.2),up:0,
    size:[.0015,.004],life:[.1,.45],colors:powder,time:fx.time,craters:fx.craters})
  fx.puff(p,flow.copy(dir).multiplyScalar(7),fx.software?1.7:.36,.06,0xffb765,CORE,.8)
  for(let i=0;i<3;i++){
    flow.copy(dir).multiplyScalar(5.2-1.7*i)
    flow.x+=rand(-.3,.3);flow.y+=rand(.1,.5);flow.z+=rand(-.3,.3)
    fx.puff(p,flow,.5+.3*i,.55+.4*i,haze,SMOKE,.3)
  }
}
// A last wisp as the bolt goes back.
export function openBreech(fx,p){
  fx.puff(p,flow.set(rand(-.2,.2),.7,rand(-.2,.2)),.16,.6,haze,SMOKE,.26)
}
// The cases that fly and lie around: a red hull with a brass head.
export function drawShells(batch,pool,time,eye){
  for(const shell of pool.list){
    const k=presence(shell,time)
    if(!k||shell.p.distanceToSquared(eye)>NEAR*NEAR)continue
    axis.set(0,1,0).applyQuaternion(shell.q)
    batch.add('drum',at.copy(shell.p).addScaledVector(axis,LENGTH*.09*k),size.set(WIDTH,LENGTH*.83,WIDTH).multiplyScalar(k),shell.q,0x9c1f1a,MAT.PLAIN)
    batch.add('drum',at.copy(shell.p).addScaledVector(axis,-LENGTH*.41*k),size.set(WIDTH*1.09,LENGTH*.2,WIDTH*1.09).multiplyScalar(k),shell.q,0xc39a4c,MAT.METAL)
  }
}
