import {pick,quat,rand,vec} from '../common.js'
import {ASH,FIRE,SMOKE,SOOT,signed} from '../effects-kinds.js'
import {lobe} from '../effects-fire.js'
import {hue} from '../effects-lights.js'
import {SHARD} from '../effects-shards.js'

// What rises over Highmoor: smoke from its chimneys on a quiet day, and on the other one
// flames that stand on its roofs, sparks and black clouds. The licks of a burning beam
// come from pinewood-effects.js. However many members burn, they share one number of
// flames in a picture and of sparks and clouds a second.
const FLAMES=[18,54,96],SPARKS=[0,7,15],CLOUDS=[.8,1.9,3.2]   // by detail
const FLUES=[2,5,9],SMOKES=340,EVERY=.95                     // chimneys that smoke, metres, seconds
const SIGHT=950,NEAR=280,EACH=4                              // metres, flames on a member
const LAMPS=4,LAMP=170
const at=vec(),flow=vec(),size=vec(),state=quat(),foot=vec(),clock={spark:0,cloud:0}
const PALE=[0xc4c8cc,0xb7bcc2,0xd0d3d6]
const part=x=>x-Math.floor(x),seedOf=f=>f.seed??=Math.random()

export const highmoorEffects={
  step(fx,dt,arena){
    const town=arena.highmoor
    if(!town)return
    if(town.alight.length)burning(fx,dt,town.alight,arena)
    chimneys(fx,town,arena)
  },
  draw(fx,arena){
    const town=arena.highmoor
    if(town?.alight.length)flames(fx,town.alight,arena.time)
  }
}
// Place number j of the flames on a member, spread over its box.
function spot(f,j,out){
  const seed=seedOf(f),{s,p,q}=f.m.box,a=part(seed*7.3+j*.618),b=part(seed*3.1+j*.414)
  return out.set((a-.5)*s.x*.9,(b-.35)*s.y*.7,(part(a*5+b)-.5)*s.z*.9).applyQuaternion(q).add(p).applyQuaternion(f.m.structure.q).add(f.m.structure.p)
}
function flames(fx,list,now){
  let left=FLAMES[fx.quality],lamps=LAMPS
  for(let i=0;i<list.length&&left>0;i++){
    const f=list[i],k=f.heat,d=f.p.distanceToSquared(fx.eye)
    if(!f.m.standing||k<.08||d>SIGHT*SIGHT)continue
    const n=Math.min(left,d<NEAR*NEAR?EACH:1),seed=seedOf(f)
    for(let j=0;j<n;j++){
      const own=part(seed*5+j*.618),beat=1+.14*Math.sin(now*(5+own*3)+own*40)+.08*Math.sin(now*15+own*90)
      const high=5.4*(.2+.8*k)*(.6+.6*own)*beat*(n===1?1.5:1),wide=high*(.5+.28*own)
      spot(f,j,at).y+=high*.34
      fx.alpha.add('billboard',at,size.set(wide,high,1),state.set(part(now*.13+own),own,1.5,2),0xff872a,FIRE,0,.95)
    }
    left-=n
    if(lamps>0&&k>.35&&i%4===0){
      lamps--
      fx.lit.add(at.set(f.p.x,f.p.y+2,f.p.z),LAMP*k*(1+.15*Math.sin(now*13+seed*20)),hue.FLAME,0)
    }
  }
}
function burning(fx,dt,list,arena){
  const wind=arena.weather?.wind,busy=Math.min(1,list.length/10),wx=wind?.x??0,wz=wind?.z??0,some=()=>list[Math.floor(Math.random()*list.length)]
  if(SPARKS[fx.quality]&&!fx.software)for(clock.spark-=dt;clock.spark<=0;clock.spark+=1/(SPARKS[fx.quality]*(.2+.8*busy))){
    const f=some()
    if(f.heat<.2||f.p.distanceToSquared(fx.eye)>NEAR*NEAR)continue
    fx.shards.burst(SHARD.EMBER,spot(f,Math.floor(Math.random()*9),at),1+Math.round(fx.quality*Math.random()*2.4),
      {spread:1.8,speed:3.8,up:4.4,size:[.012,.038],life:[2,7],colors:[0xffa137,0xff7a1c],time:fx.time})
  }
  for(clock.cloud-=dt;clock.cloud<=0;clock.cloud+=1/(CLOUDS[fx.quality]*(.25+.75*busy))){
    const f=some()
    if(f.heat<.15||f.p.distanceToSquared(fx.eye)>SIGHT*SIGHT)continue
    spot(f,Math.floor(Math.random()*9),at).y+=rand(1,3)
    const heavy=busy*f.heat,s=lobe(fx,at,flow.set(wx*.5+signed()*1.4,rand(5,9),wz*.5+signed()*1.4),rand(4,7)+8*heavy,rand(12,20)+12*heavy,.28,rand(.1,.5),9+16*heavy,pick(Math.random()<.55?SOOT:ASH))
    s.swell=1.1
    s.opacity=.42+.36*heavy
  }
}
// The nearest chimneys, one breath after the other. Nobody heats a house that burns.
function chimneys(fx,{flues,lit},arena){
  let left=FLUES[fx.quality]
  const now=arena.time,wind=arena.weather?.wind
  for(let i=0;i<flues.length&&left>0;i++){
    const flue=flues[i],{p,s}=flue
    if(p.distanceToSquared(fx.eye)>SMOKES*SMOKES)continue
    left--
    if(now<flue.next)continue
    flue.next=now+EVERY*rand(.8,1.25)
    if(!flue.stands()||lit.has(s))continue
    foot.set(p.x+signed()*.08,p.y,p.z+signed()*.08)
    const a=fx.puff(foot,flow.set((wind?.x??.4)*.28+signed()*.1,rand(1.1,1.6),(wind?.z??.2)*.28+signed()*.1),rand(.55,.8),rand(6,9),pick(PALE),SMOKE,rand(.2,.3))
    if(a){a.swell=3.4;a.rise=.5;a.drag=.25}
  }
}
