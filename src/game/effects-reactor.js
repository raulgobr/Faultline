import {vec,rand,clamp,TAU} from './common.js'
import {SMOKE,GLOW,signed} from './effects-kinds.js'
import {hue} from './effects-lights.js'
import {launch,fly,gust} from './effects-reactor-throw.js'
import {cloudAt,frontAt,flashAt,gainAt,hueAt,lightAt,DRIFT,FIREBALL,FRONT,LAST,REACH} from './effects-reactor-plan.js'

// What one sees of the reactor: steam and a blue glow while it runs out of
// control, then the blast. The renderer draws that from `fx.nuke`, see
// src/render/nuke.js, which is null as long as the station runs. `arena.reactor`
// says what happens, and everything here follows from the seconds since.
const NEAR=900                    // metres around the site in which ash falls
const at=vec(),v=vec(),still=vec()
const calm=()=>globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches??false

function create(p){
  return {on:false,site:vec(p.x,0,p.z),start:0,age:0,cloud:cloudAt(-1),drift:vec(),front:0,frontMass:0,beat:.2,
    lamp:{x:p.x,y:20,z:p.z,r:1},light:[0,0,0],warm:[0,0,0],spark:{x:0,y:0,z:0,power:0},gain:1,flash:0,damp:1,
    ash:0,fallen:vec(),burning:0,next:9,calm:calm(),steam:0,glow:0,pulse:0,gust:0,swept:false,thrown:null}
}
// Everything that the renderer reads, for a moment `age` seconds after the blast.
export function setAge(n,age){
  const c=cloudAt(age,n.cloud),power=lightAt(age),light=hueAt(age,n.light)
  n.age=age
  for(let k=0;k<3;k++)light[k]*=power
  const lean=clamp(c.high/600,0,1.35)**2
  n.lamp.x=n.site.x+n.drift.x*lean;n.lamp.z=n.site.z+n.drift.z*lean
  n.lamp.r=c.ring*.6+c.tube*.86
  n.lamp.y=n.site.y+Math.max(c.high,n.lamp.r*.45)
  n.gain=gainAt(age)
  n.flash=(n.calm?1.4:46)*flashAt(age)
  // Light of what burns on the ground, on the smoke above it.
  const fire=c.embers*(1+.10*Math.sin(age*7.3)+.07*Math.sin(age*17.1))
  n.warm[0]=1.15*fire;n.warm[1]=.40*fire;n.warm[2]=.09*fire
  n.burning=.16*Math.exp(-age/50)
}
function begin(fx,p){
  const n=fx.nuke??=create(p)
  if(n.on)return n
  n.on=true
  n.site.set(p.x,0,p.z)
  n.start=fx.time
  n.drift.set(0,0,0)
  // The ball swallows the steam and the smoke of the last minutes.
  for(const s of fx.sprites)if(s.p.distanceToSquared(p)<FIREBALL**2)s.life=Math.min(s.life,s.age+.05)
  n.glow=0
  n.thrown=null
  return n
}
// Straight to one moment and stay there, for pictures and tests.
export function jump(fx,p,age,wind={x:2.7,z:-.76}){
  const n=begin(fx,p)
  n.held=true
  n.drift.set(wind.x*DRIFT*age,0,wind.z*DRIFT*age)
  n.front=FRONT*age
  n.frontMass=n.front<REACH?frontAt(n.front)*Math.min(1,n.front/60):0
  n.beat=.2+(cloudAt(age).turn*.4+.1)*age
  setAge(n,age)
  return n
}
function flow(fx,n,dt,arena){
  const wind=arena.weather?.wind,{cloud}=n,r=arena.reactor
  const wx=wind?.x??2.7,wz=wind?.z??-.76
  n.drift.x+=wx*DRIFT*dt;n.drift.z+=wz*DRIFT*dt
  n.beat+=cloud.turn*dt
  // The simulation stops its front where it does no more harm. The wave runs on.
  n.front=Math.max(n.front+FRONT*dt,r?.state==='blast'?r.front??0:0)
  n.frontMass=n.front>0?frontAt(n.front)*Math.min(1,n.front/60):0
  // Damp air shows the wave as a white dome: over the bay a little on any day.
  n.damp=.55+.6*Math.max(arena.weather?.storm??0,arena.weather?.rain??0)
  if(n.front>REACH)n.frontMass=0
  lightning(n,dt)
  const eye=arena.viewer??fx.eye,d=Math.hypot(eye.x-n.site.x,eye.z-n.site.z)
  const goal=(1-clamp((d-NEAR*.7)/(NEAR*.45),0,1))*clamp((n.age-9)/14,0,1)*(1-clamp((n.age-190)/150,0,1))
  n.ash+=(goal-n.ash)*Math.min(1,dt*.7)
  // The first flash would show their trails as black lines.
  if(n.age>.9)fly(fx,n.thrown??=launch(fx,n),dt)
  gust(fx,n,eye,dt)
  n.fallen.x+=wx*.3*dt;n.fallen.z+=wz*.3*dt;n.fallen.y+=1.15*dt
}
// Friction of dust and ice charges the head. A few flashes inside it.
function lightning(n,dt){
  const {spark,cloud}=n
  spark.power*=Math.exp(-dt*17)
  if(n.age<7||n.age>95||(n.next-=dt)>0)return
  if(spark.power<.4){
    const turn=rand(0,TAU),r=cloud.ring+cloud.tube*rand(.2,.8),lean=(cloud.high/600)**2
    spark.x=n.site.x+n.drift.x*lean+Math.cos(turn)*r
    spark.z=n.site.z+n.drift.z*lean+Math.sin(turn)*r
    spark.y=cloud.high+cloud.tube*rand(-.5,.7)
  }
  spark.power=rand(7,20)
  n.next=Math.random()<.45?rand(.05,.13):rand(.8,4.5)*(1+n.age/50)
}

// The simple renderer has no such pictures. Some very large puffs stand in.
function simple(fx,n,dt){
  if((n.steam-=dt)>0||n.age>90)return
  n.steam=.15
  const {high,ring,tube,crust}=n.cloud,turn=rand(0,TAU),hot=crust<.55
  at.set(n.lamp.x+Math.cos(turn)*ring,high+signed()*tube*.4,n.lamp.z+Math.sin(turn)*ring)
  fx.puff(at,v.set(0,9,0),tube*1.15,hot?.9:3.4,hot?0xffc070:0x8d7f74,hot?GLOW:SMOKE,.8)
  if(n.age<3)return
  fx.puff(at.set(n.site.x,rand(0,high),n.site.z),v.set(0,14,0),46,2.6,0x8a7763,SMOKE,.7)
}

// The last minute. Steam shoots out of the domes, the air above the core glows
// blue in slow waves that come faster and faster, and the ground trembles.
function steam(fx,n,dt,arena){
  const r=arena.reactor,critical=r.state==='critical',hot=critical?.5+.5*clamp(r.heat??1,0,1):.2
  n.site.set(r.p.x,0,r.p.z)
  const haste=critical?clamp(1-(r.left??12)/25,0,1):0
  n.pulse+=dt*(3.5+9*haste)
  const flicker=.80+.20*Math.sin(n.pulse*7.1)*Math.sin(n.pulse*2.9+1)
  n.glow+=((critical?(.35+.65*haste)*hot*flicker:0)-n.glow)*Math.min(1,dt*9)
  if((n.steam-=dt)>0)return
  n.steam=(fx.quality?.085:.28)/hot
  const domes=n.domes??=(arena.structures?.list??[]).filter(s=>s.def.role==='dome')
  const dome=domes.length?domes[Math.floor(Math.random()*domes.length)]:null
  at.copy(dome?.p??r.p)
  at.x+=signed()*9;at.z+=signed()*9;at.y=Math.max(at.y*1.6,22)+rand(0,6)
  v.set(signed()*3,rand(15,30)*hot+4,signed()*3)
  fx.puff(at,v,rand(12,23)*(.5+hot*.6),rand(4.5,8),0xe9eeee,SMOKE,.5*hot+.22,0,1.7)
  if(!critical)return
  at.y+=rand(0,9)
  fx.puff(at,still,rand(12,26)*hot,rand(.12,.34),0x4a9dff,GLOW,.24*hot)
  const turn=rand(0,TAU),d=rand(20,105)
  at.set(r.p.x+Math.cos(turn)*d,.6,r.p.z+Math.sin(turn)*d)
  fx.puff(at,v.set(signed(),rand(1.4,3.4),signed()),rand(4,10),rand(2.4,4.6),0x9c8f7e,SMOKE,.34*hot,-1)
}

export const reactorEffects={
  cues:{
    reactorAlarm(fx,p){fx.nuke??=create(p)},
    reactorCritical(fx,p){fx.nuke??=create(p)},
    reactorBlast(fx,p){setAge(begin(fx,p),0)}
  },
  step(fx,dt,arena){
    const r=arena.reactor
    if(!r?.p||r.state==='running'){if(!fx.nuke?.on)fx.nuke=null}
    else if(r.state==='blast')begin(fx,r.p)
    else if(r.state!=='after')steam(fx,fx.nuke??=create(r.p),dt,arena)
    const n=fx.nuke
    if(!n?.on||n.held)return
    setAge(n,fx.time-n.start)
    flow(fx,n,dt,arena)
    if(fx.software)simple(fx,n,dt)
    if(n.age>LAST)fx.nuke=null
  },
  draw(fx,arena,view){
    const n=fx.nuke,r=arena.reactor
    if(!n)return
    if(n.on){
      // Between two steps the cloud has grown a little.
      if(!n.held)setAge(n,Math.max(0,fx.time-n.start+((view.alpha??1)-1)/60))
      const {warm,site,cloud}=n
      if(cloud.embers>.02)fx.lit.add(at.set(site.x,26,site.z),5200*cloud.embers,hue.FLAME)
      return
    }
    if(r?.state!=='critical')return
    fx.lit.add(at.set(r.p.x,46,r.p.z),4200*n.glow,hue.BLUE)
  }
}
