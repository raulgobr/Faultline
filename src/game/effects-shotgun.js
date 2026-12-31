import {vec,rand,MAT} from './common.js'
import {SMOKE,CORE} from './effects-kinds.js'
import {SHARD} from './effects-shards.js'
import {LENGTH,WIDTH,presence} from './shotgun-shells.js'

const flow=vec(),axis=vec(),at=vec(),size=vec()
const powder=[0xff7725,0xffd69a,0xffa137],haze=0xb7b0a5,hot=[0xffd9a0,0xffb35c]
const grit=[0x8d877c,0x6d675e,0xa79f92],bricks=[0x8c4b35,0x6f4636,0xa06a55,0x9a938a],up=vec(0,1,0)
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
// What pellets knock out of a road or a wall: grit, crumbs and a little dust.
// Only metal gives sparks. `share` is how much of a full close load arrived.
export function buckshot(fx,p,r,dir,{pellets,share,metal,brick}){
  flow.copy(dir??up)
  if(metal){
    fx.flash(p,3+pellets,.05)
    fx.shards.burst(SHARD.SPARK,p,4+3*pellets,{spread:.14,speed:11,normal:flow.multiplyScalar(1.3),up:.1,
      size:[.003,.008],life:[.1,.4],colors:hot,time:fx.time,craters:fx.craters})
    fx.puff(p,flow.multiplyScalar(.5),.28,.4,0x8f8b86,SMOKE,.2)
    return
  }
  fx.shards.burst(SHARD.STONE,p,Math.round(pellets*(3+2*fx.quality)),{spread:.05+.03*pellets,speed:3.5+5*share,normal:flow.multiplyScalar(1.4),up:.3,
    size:[.006,.022+.05*share],life:[4,9],colors:brick?bricks:grit,time:fx.time,craters:fx.craters})
  for(let i=0;i<2;i++)fx.puff(p,flow.set(dir?.x??0,dir?.y??1,dir?.z??0).multiplyScalar(1.5-.6*i),.22+.32*share+.14*i,.7+.5*i,brick?0xa9826f:0xa8a196,SMOKE,.2+.16*share)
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
