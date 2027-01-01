import {TAU,clamp,pick,quat,rand,vec} from '../common.js'
import {FIRE,SMOKE,SOOT,signed} from '../effects-kinds.js'
import {lobe} from '../effects-fire.js'
import {hue} from '../effects-lights.js'
import {SHARD} from '../effects-shards.js'
import {drawLamps} from './goldfield-lamps.js'

// What burns, pours and drifts in Goldfield. Forty burning members cost no more than
// four: they share one number of flames in a picture and of clouds a second.
const FLAMES=[18,60,120],CLOUDS=[1.6,3.4,5.6],LICKS=[4,14,26]   // by detail
const SIGHT=900,NEAR=260
const at=vec(),flow=vec(),size=vec(),state=quat()
const PALE=[0x6b645a,0x7d7467,0x746a5e,0x5a5249],CHAFF=[0xd9c48c,0xcdb67a,0xe2d3a4],WHITE=[0xdfe3e4,0xcfd5d8,0xe9ebeb]
const strength=(f,now)=>f.m?f.heat*clamp(f.left/6,.35,1):f.heat*clamp((f.until-now)/9,0,1)

export const farmEffects={
  step(fx,dt,arena){
    const farms=arena.farms
    if(!farms)return
    const {fire,grain,clock}=farms
    if(fire.active)burning(fx,dt,fire,clock,arena)
    for(let i=0;i<grain.streams.length;i++)pouring(fx,dt,grain.streams[i],clock)
    for(let i=0;i<farms.reels.length;i++)if(farms.reels[i].mowing)chaff(fx,dt,farms.reels[i],clock)
    for(let i=0;i<farms.rounds.list.length;i++){const {u}=farms.rounds.list[i];if(u.sprays&&u.speed>.5&&u.hp>0)mist(fx,dt,u,clock)}
    if(farms.rain)drizzle(fx,dt,farms,clock)
  },
  draw(fx,arena,view){
    const farms=arena.farms
    if(!farms)return
    if(farms.fire.active)standing(fx,farms.fire,arena.time)
    drawLamps(fx,farms.lamps,arena.power,view)
  }
}
// Flames that stand on what burns. The ones close to the eye come first, and a fire far
// away gets fewer and larger ones.
function standing(fx,fire,now){
  let left=FLAMES[fx.quality],lamps=3
  for(const list of [fire.alight,fire.pools])for(let i=0;i<list.length&&left>0;i++){
    const f=list[i],k=strength(f,now),d=f.p.distanceToSquared(fx.eye)
    if(k<.05||d>SIGHT*SIGHT)continue
    const hay=f.kind==='hay',n=Math.min(left,Math.ceil((d<NEAR*NEAR?hay?6:4:2)*(.3+.7*k)))
    for(let j=0;j<n;j++){
      const own=(f.seed*7+j*.618)%1,a=own*TAU+j*2.4,r=f.r*(j?.8:.25),foot=f.feet?f.feet[j]:at.set(f.p.x+Math.cos(a)*r,f.p.y,f.p.z+Math.sin(a)*r)
      const beat=1+.13*Math.sin(now*(5+own*3)+own*40)+.08*Math.sin(now*15+own*90)
      const high=clamp(f.r*(hay?2.5:1.9),1.6,9.5)*(.25+.75*k)*(.65+.6*own)*beat*(n===1?1.3:1),wide=high*(.55+.3*own)
      fx.alpha.add('billboard',at.set(foot.x,foot.y+high*.4,foot.z),size.set(wide,high,1),state.set((now*.13+own)%1,own,1.5,2),0xff872a,FIRE,0,.95)
    }
    left-=n
    if(lamps>0&&k>.4&&i%7===0){
      lamps--
      fx.lit.add(at.set(f.p.x,f.p.y+2,f.p.z),(70+60*f.r)*k*(1+.15*Math.sin(now*13+f.seed*20)),hue.FLAME,0)
    }
  }
}
const either=(a,b)=>!b||a.r*a.heat>b.r*b.heat?a:b
function burning(fx,dt,fire,clock,arena){
  const {alight,pools}=fire,now=arena.time,all=alight.length+pools.length,some=()=>{const i=Math.floor(Math.random()*all);return i<alight.length?alight[i]:pools[i-alight.length]}
  const busy=Math.min(1,all/9),wind=arena.weather?.wind
  for(clock.lick-=dt;clock.lick<=0;clock.lick+=1/(LICKS[fx.quality]*(.2+.8*busy))){
    const f=either(some(),some()),k=strength(f,now)
    if(k<.15||f.p.distanceToSquared(fx.eye)>NEAR*NEAR)continue
    if(f.feet)at.copy(pick(f.feet)).y+=rand(.3,1.4)
    else at.set(f.p.x+signed()*f.r*.7,f.p.y+rand(.2,f.r),f.p.z+signed()*f.r*.7)
    fx.puff(at,flow.set(signed()*1.1+(wind?.x??0)*.2,rand(4,8),signed()*1.1+(wind?.z??0)*.2),rand(1.1,2.3)*(.5+.6*k),rand(.45,.9),0xff872a,FIRE,.8,rand(1.5,1.9),rand(1.5,2.3))
    if(!fx.software&&Math.random()<.5)fx.shards.burst(SHARD.EMBER,at,1+Math.round(fx.quality*Math.random()*2),{spread:1.6,speed:3.6,up:3.4,size:[.012,.036],life:[2,6],colors:[0xffa137,0xff7a1c],time:fx.time})
  }
  for(clock.cloud-=dt;clock.cloud<=0;clock.cloud+=1/(CLOUDS[fx.quality]*(.25+.75*busy))){
    const f=either(some(),some()),k=strength(f,now)
    if(k<.1||f.p.distanceToSquared(fx.eye)>SIGHT*SIGHT)continue
    // Straw makes pale smoke, boards black. It rises slowly enough to close up into one
    // column that stands over the farm.
    const hay=f.kind!=='wood',heavy=busy*k
    at.set(f.p.x+signed()*f.r,f.p.y+(f.m?f.m.s.y*.5:0)+f.r*rand(1,2.4),f.p.z+signed()*f.r)
    const s=lobe(fx,at,flow.set((wind?.x??0)*.45+signed()*1.4,rand(5,9),(wind?.z??0)*.45+signed()*1.4),rand(4,7)+9*heavy,rand(12,20)+12*heavy,hay?.15:.3,hay?.12:rand(.1,.5),5+6*heavy,pick(hay?PALE:SOOT))
    s.swell=1.1
    s.opacity=.42+.36*heavy
  }
}
// Grain that runs from a torn bin: chaff where it lands, and a haze over the yard.
function pouring(fx,dt,g,clock){
  if(g.p.distanceToSquared(fx.eye)>NEAR*NEAR)return
  if((clock.chaff-=dt)>0)return
  clock.chaff=.075+.08*(2-fx.quality)
  const a=Math.random()*TAU,r=g.r*rand(.3,1)
  at.set(g.foot.x+Math.cos(a)*r,g.foot.y+g.h*.5+rand(0,.5),g.foot.z+Math.sin(a)*r)
  const s=fx.puff(at,flow.set(Math.cos(a)*1.4,rand(.5,1.7),Math.sin(a)*1.4),rand(1.1,2.2)*g.power,rand(2,4),pick(CHAFF),SMOKE,.34*g.power)
  if(s)s.swell=1.6
}
// Straw and dust behind a harvester at work, and some of it over the table.
function chaff(fx,dt,u,clock){
  if(u.p.distanceToSquared(fx.eye)>NEAR*NEAR||(clock.straw-=dt)>0)return
  clock.straw=.05+.05*(2-fx.quality)
  const back=Math.random()<.7
  at.set(signed()*(back?1.1:3),back?-.3:-1,back?4.2:-4.4).applyQuaternion(u.q).add(u.p)
  flow.set(signed()*1.6,rand(.6,2.2),back?rand(2,4.5):rand(-1,1)).applyQuaternion(u.q)
  const s=fx.puff(at,flow,rand(1.2,2.6),rand(1.6,3.4),pick(CHAFF),SMOKE,.42)
  if(s)s.swell=1.7
  if(!fx.software&&back)fx.shards.burst(SHARD.STONE,at,2+fx.quality*3,{spread:2.4,speed:2.6,up:1.6,size:[.02,.07],life:[2,5],colors:CHAFF})
}
// What a sprayer leaves behind it drifts off with the wind.
function mist(fx,dt,u,clock){
  if(u.p.distanceToSquared(fx.eye)>NEAR*NEAR||(clock.mist-=dt)>0)return
  clock.mist=.06+.06*(2-fx.quality)
  at.set(signed()*3.2,-.7,5.6).applyQuaternion(u.q).add(u.p)
  const s=fx.puff(at,flow.set(signed()*.6,rand(-.9,.1),rand(.6,1.6)).applyQuaternion(u.q),rand(.9,1.6),rand(1.3,2.4),pick(WHITE),SMOKE,.26)
  if(s)s.swell=1.5
}
// The arm over the field rains as long as there is current for its pump.
function drizzle(fx,dt,farms,clock){
  if((clock.drop-=dt)>0)return
  clock.drop=.05+.05*(2-fx.quality)
  const p=farms.rain(at)
  if(!p||p.distanceToSquared(fx.eye)>NEAR*NEAR)return
  const s=fx.puff(p,flow.set(signed()*.5,-3.2,signed()*.5),rand(1.1,1.7),.75,pick(WHITE),SMOKE,.16)
  if(s)s.swell=1.2
}

