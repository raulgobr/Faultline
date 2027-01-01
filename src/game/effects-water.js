import {vec,rand,clamp,TAU,UP} from './common.js'
import {WATER} from './world.js'
import {SMOKE,signed} from './effects-kinds.js'
import {spray} from './effects-chips.js'
import {SHARD} from './effects-shards.js'

const at=vec(),dir=vec(),temp=vec(),next=vec()

// Droplets shaken loose along the arc of a fire hose.
export function mist(fx,start,end,rise){
  const d=end.distanceTo(start)
  for(let i=0;i<5;i++){
    const t=rand(.08,.99)
    at.lerpVectors(start,end,t).y+=t*(1-t)*rise
    const before=fx.chips.length
    spray(fx,'water',at,1,.1,1.72)
    if(fx.chips.length>before){
      const v=fx.chips.at(-1).v
      v.addScaledVector(temp.subVectors(end,start),Math.min(1,21/Math.max(1,d)))
      v.y+=(1-2*t)*rise
    }
  }
  fx.puff(end,dir.set(signed(),1.72,signed()),2.64,.86,0xdbe3e4,SMOKE,.56)
}

export function splash(fx,p,size){
  const r=clamp(size,.42,12),distance=p.distanceToSquared(fx.eye)
  // Merge neighbouring entry points within a solver step. Otherwise a
  // shower of small debris can erase the wake from a falling deck.
  for(const f of fx.foam)if(f.age<.12&&f.p.distanceToSquared(p)<(f.size*.55+1)**2){
    f.size=Math.max(f.size,r)
    return
  }
  if(fx.foam.length>=8){
    let weak=0
    const strength=f=>f.size*(1-f.age/f.life)
    for(let i=1;i<8;i++)if(strength(fx.foam[i])<strength(fx.foam[weak]))weak=i
    if(strength(fx.foam[weak])>r*1.65)return
    fx.foam.splice(weak,1)
  }
  fx.foam.push({p:p.clone(),size:r,life:1.04+Math.sqrt(r)*.89,age:0})
  if(distance>280**2)return
  const start=fx.chips.length
  spray(fx,'water',p,9+4*r,.18*r,4+4.4*Math.sqrt(r),UP)
  for(let i=start;i<fx.chips.length;i++){
    const a=fx.chips[i]
    a.life=rand(.38,1.19)+.049*r
    a.s.x*=1+.25*r
    a.v.y=Math.abs(a.v.y)+1.2
  }
  const count=Math.ceil((2+r*.85)*(.51+fx.quality*.245))
  for(let i=0;i<count;i++){
    const angle=i*TAU/count+rand(-.4,.4)
    dir.set(Math.cos(angle),0,Math.sin(angle))
    at.copy(p).addScaledVector(dir,r*rand(.12,.48))
    dir.multiplyScalar(rand(1.7,3.8)*Math.sqrt(r)*.6).y=rand(3.5,7.3)*Math.sqrt(r)
    const s=fx.puff(at,dir,r*rand(.49,.93)+.71,rand(.71,1.31),0xd6e8ed,SMOKE,.68,0,rand(1.24,2.1))
    s.spray=true
    s.angle=rand(-.34,.34)
    s.spin*=.18
  }
  fx.trim()
}
// What the bow of a fast boat throws aside, and the plume behind its screws.
// Only the boat that the player steers does it. Most of it is droplets, which
// cost the processor nothing once they fly, with some soft white behind them.
const drops={spread:.3,speed:0,normal:vec(),up:0,size:[.007,.03],life:[.35,.95],colors:[0xe6f1f4,0xc9dde4],time:0,craters:null,drift:vec()}
let owed=0,veils=0
export function bowSpray(fx,boat,dt){
  if(!boat.helm||boat.under)return
  const {run,slip,chop}=boat.helm,l=boat.s.x,speed=Math.abs(run)
  const force=clamp((speed-3.5)/12,0,1)*clamp(1.4-l/75,.3,1)
  if(!force||boat.p.distanceToSquared(fx.eye)>190**2)return
  // It comes in gusts, as the hull slaps over the chop.
  const gust=force*(.55+.75*Math.max(0,Math.sin(chop)))
  drops.time=fx.time
  owed=Math.min(60,owed+(fx.software?0:dt*420*(1+fx.quality)*gust))
  veils=Math.min(4,veils+dt*(20+32*fx.quality)*gust)
  // Turning, the outer side throws more of it.
  const lean=clamp(slip*.14,-.6,.6)
  for(let side=-1;side<2;side+=2){
    const n=Math.floor(owed*.42*(1+lean*side))
    if(n>0)sheet(fx,boat,side,gust,n)
  }
  const plume=l<30?Math.floor(owed*.16):0
  if(plume)wash(fx,boat,gust,plume)
  if(owed>=4)owed=0
  for(;veils>=1;veils--)veil(fx,boat,rand(-1,1)+lean<0?-1:1,gust)
}
// From the space of the boat to the world: a place on the water, then a way.
function place(boat,x,z,out){
  const cos=Math.cos(boat.yaw),sin=Math.sin(boat.yaw)
  return out.set(boat.p.x+cos*x+sin*z,WATER+.1,boat.p.z-sin*x+cos*z)
}
function heading(boat,x,y,z,out){
  const cos=Math.cos(boat.yaw),sin=Math.sin(boat.yaw)
  return out.set(cos*x+sin*z,y,-sin*x+cos*z)
}
// Where the bow meets the water: well forward at first, further aft as the hull
// rises out of it.
const entry=(boat,gust)=>boat.s.x*(.34-.26*gust*rand(.5,1))
const flank=(boat,x)=>boat.s.z*.5*(1-.55*clamp(x/boat.s.x*2,0,1)**2)+.08
function sheet(fx,boat,side,gust,n){
  const x=entry(boat,gust)
  place(boat,x,side*flank(boat,x),at)
  heading(boat,-.25,.62,side,drops.normal)
  heading(boat,boat.helm.run*.42,.5,side*.8,drops.drift)
  drops.spread=.25+.03*boat.s.x
  drops.speed=(1.7+4.2*gust)*(1+boat.s.z*.05)
  drops.up=.1
  fx.shards.burst(SHARD.WATER,at,n,drops)
}
function wash(fx,boat,gust,n){
  place(boat,-boat.s.x*.5-.25,rand(-.28,.28)*boat.s.z,at)
  heading(boat,-.35,1.1,rand(-.4,.4),drops.normal)
  heading(boat,boat.helm.run*.3,.6,0,drops.drift)
  drops.spread=.3
  drops.speed=1.6+3.4*gust
  drops.up=.3
  fx.shards.burst(SHARD.WATER,at,n,drops)
}
function veil(fx,boat,side,gust){
  const aft=boat.s.x<30&&rand(0,1)<.3,x=aft?-boat.s.x*.5-.4:entry(boat,gust),{run}=boat.helm
  place(boat,x,aft?rand(-.35,.35)*boat.s.z:side*flank(boat,x),at)
  heading(boat,run*(aft?.22:.5),rand(1.1,2.3)*(.5+gust),aft?rand(-.7,.7):side*rand(1.6,3.2)*(.5+gust),dir)
  const s=fx.puff(at,dir,(.42+boat.s.z*.14)*rand(.65,1.35)*(.6+.6*gust),rand(.36,.68),0xe9f2f4,SMOKE,.2+.16*gust,0,aft?rand(.9,1.5):rand(.55,.95))
  s.spray=true
  s.angle=rand(-.5,.5)
  s.spin*=.3
}
// Age the wakes and hand the water shader their rings.
export function advanceFoam(fx,dt){
  if(!fx.foam.length)return
  fx.ripples.fill(0)
  let n=0
  for(const f of fx.foam){
    f.age+=dt
    if(f.age>=f.life)continue
    const k=n*4
    fx.ripples[k]=f.p.x
    fx.ripples[k+1]=f.p.z
    fx.ripples[k+2]=f.age/f.life
    fx.ripples[k+3]=f.size
    fx.foam[n++]=f
  }
  fx.foam.length=n
}

export function drawJet(fx,{nozzle,jet}){
  if(!jet)return
  const count=clamp(Math.ceil(nozzle.distanceTo(jet.end)*.65),6,16)
  temp.copy(nozzle)
  for(let i=1;i<=count;i++){
    const t=i/count
    next.lerpVectors(nozzle,jet.end,t).y+=jet.rise*t*(1-t)
    // The cannon of an airport tender throws a thicker, white one that opens up.
    const width=jet.foam?.13+t*.8:.062+t*.093
    fx.beam(fx.alpha,temp,next,width,jet.foam?0xf2f6f4:0xb6d8e5,.88-.29*t,32)
    if(fx.quality&&t>.25)fx.beam(fx.alpha,temp,next,width*(1.4+t),jet.foam?0xffffff:0xe6f4f7,.25,32)
    temp.copy(next)
  }
}
