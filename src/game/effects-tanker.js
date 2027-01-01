import {clamp,quat,rand,vec} from './common.js'
import {SMOKE,signed} from './effects-kinds.js'
import {SHARD} from './effects-shards.js'
import {WATER} from './world.js'

// What the flying boat does to water: the wake and the spray while it skims over the
// lake, the long curtain that it lets go, and the steam where that meets the fire.
const SEEN=2100
const WHITE=[0xf2f5f6,0xe3e9eb,0xd3dbde]
const VEIL=-1        // heat of a soft upright veil, see particles-cloud.js
const at=vec(),flow=vec(),size=vec(),state=quat(),side=vec(),delta=vec()

// Every gush is one fold of the curtain. They overlap so much that no single one is
// seen: thick and white below the hull, thinner and thinner on the way down, with a
// few heavier streaks that fall through it.
export function pour(fx,fire,view,camera){
  for(const a of fire.watch.air.all){
    const {gushes}=a
    for(let i=0;i<gushes.length;i++){
      const g=gushes[i],{age,seed}=g,wide=g.size*1.55,tall=wide*(1.05+.42*age)+2
      delta.subVectors(g.p,view.eye)
      const depth=delta.dot(camera.forward)
      if(depth<-wide||depth>SEEN||!fx.quality&&i%2)continue
      const near=clamp(delta.length()/wide-.3,0,1),fade=Math.min(1,age*5+.4)
      state.set(Math.min(.85,age*.17),seed,VEIL,1)
      fx.alpha.add('billboard',at.copy(g.p).setY(g.p.y+tall*.2),size.set(wide,tall,1),state,WHITE[i%3],SMOKE,0,.66*Math.exp(-age*.46)*near*fade)
      if(!g.heavy)continue
      state.set(Math.min(.6,age*.1),seed*.7,VEIL,1)
      fx.alpha.add('billboard',at.setY(g.p.y-1.5-age*1.2),size.set(1.5+.7*age,6+6.5*age,1),state,WHITE[0],SMOKE,0,.8*Math.exp(-age*.33)*near*fade)
    }
  }
}
export function trail(fx,dt,fire,wind){
  const {air,landings}=fire.watch
  for(const a of air.fleet)if(a.touching)wake(fx,dt,a)
  for(const l of landings){
    if(l.p.distanceToSquared(fx.eye)>SEEN*SEEN||!fx.quality&&Math.random()<.5)continue
    // Water on embers is a wall of white steam, on green grass only mist.
    const hot=l.hit>0
    for(let i=0;i<(hot?1+fx.quality:1);i++){
      at.set(l.p.x+signed()*5,l.p.y+rand(1,4),l.p.z+signed()*5)
      flow.set(wind.x*.7+signed()*2,hot?rand(3.5,7.5):rand(.5,1.5),wind.z*.7+signed()*2)
      fx.puff(at,flow,hot?rand(8,13):rand(8,12),hot?rand(5,10):rand(2.4,4),hot?0xf0f1f1:0xe4e9ea,SMOKE,hot?.66:.34,hot?0:VEIL,hot?1.9:.9)
    }
  }
  landings.length=0
}
// Two plumes from the step and one from each float.
function wake(fx,dt,a){
  const {p,q}=a.craft
  if(p.distanceToSquared(fx.eye)>SEEN*SEEN)return
  side.set(1,0,0).applyQuaternion(q).setY(0).normalize()
  for(const [x,back,big] of [[-1.3,2,1],[1.3,2,1],[-11.4,1.5,.5],[11.4,1.5,.5]]){
    if(Math.random()>dt*(14+9*fx.quality)*(.4+big*.6))continue
    at.set(p.x+side.x*x,WATER+.3,p.z+side.z*x)
    at.x-=side.z*-back
    at.z-=side.x*back
    flow.copy(side).multiplyScalar(Math.sign(x)*rand(2,6)*big).setY(rand(3.5,8)*big)
    const s=fx.puff(at,flow,rand(2.4,4.4)*big+.6,rand(1,2),0xe9f1f3,SMOKE,.66)
    if(s)s.spray=true
    if(!fx.software&&big===1)fx.shards.burst(SHARD.WATER,at,5+4*fx.quality,{spread:1.6,speed:9,up:.9,size:[.05,.16],life:[.6,1.5],colors:[0xeaf3f5,0xd2e2e6],time:fx.time})
  }
  if((a.wakeAt??0)<=fx.time||a.wakeAt>fx.time+1){a.wakeAt=fx.time+.22;fx.splash(at.set(p.x,WATER,p.z),2.6)}
}
