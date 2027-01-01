import {vec,rand,clamp,pick,TAU,UP} from './common.js'
import {SMOKE,FIRE,GLOW,CORE,ASH,SOOT,DOWN,signed,fireLimit} from './effects-kinds.js'
import {spawn} from './effects-sprites.js'
import {spray} from './effects-chips.js'
import {dust,shockRing} from './effects-dust.js'
import {SHARD} from './effects-shards.js'
import {groundAt,onLand} from './world.js'
import {quench} from './weather-fire.js'

const at=vec(),flow=vec(),temp=vec(),carried=vec(),still=vec(),lean=vec()

// Loose air, smoke and fragments are thrown outward by a blast.
export function pressure(fx,p,r){
  for(const group of [fx.sprites,fx.chips])for(const a of group){
    const offset=temp.subVectors(a.p,p),strength=1-offset.length()/(r*2.35)
    if(strength<=0)continue
    a.v.addScaledVector(offset.normalize(),strength*(a.heat<0?6:26))
    if(a.checked){
      a.sleeping=false
      a.checked.copy(a.p)
    }
  }
  const reach=r*1.7
  fx.shards.relaunch(p.x,p.y,p.z,reach,fx.time,fx.craters,(s,d)=>{
    const kick=(1-d/reach)*(9+r)/Math.max(d,.5)
    s.vx=(s.x-p.x)*kick;s.vz=(s.z-p.z)*kick
    s.vy=Math.abs(s.y-p.y)*kick*.5+(1-d/reach)*8
  })
}

// Burning gas: a cloud that starts white hot and cools into soot from the
// outside in. Expansion, drag and buoyancy all scale with the blast. The
// time to cool does not: nobody should stare into white for half a second.
export function lobe(fx,p,v,size,life,burn,heat,rise,color,delay=0){
  const s=spawn(fx,SMOKE,p,v)
  s.size=size;s.life=life;s.burn=burn;s.heat=heat;s.rise=rise;s.color=color
  s.age=-delay;s.swell=6.5;s.drag=4.2;s.opacity=.95
  s.angle=rand(0,TAU);s.spin=signed()*.9
  return s
}
function fireball(fx,p,r,out){
  const quality=fx.quality,floor=onLand(p.x,p.z)?fx.street(p):-1e3,low=p.y-floor<r*.6
  const count=Math.round(clamp(8+r*.75,10,21)*(.5+quality*.25)),phase=rand(0,TAU),burn=Math.min(.5,.22+.03*r)
  const smoke=fx.time<fx.sooty?SOOT:ASH
  // Even directions from a golden spiral, so the ball has no bald side.
  for(let i=0;i<count;i++){
    const y=1-2*(i+.5)/count,a=phase+i*2.39996,q=Math.sqrt(1-y*y)
    flow.set(q*Math.cos(a)+signed()*.25,low?Math.abs(y)*.85+.08:y+signed()*.2,q*Math.sin(a)+signed()*.25)
    if(out)flow.addScaledVector(out,.55)
    at.copy(p).addScaledVector(flow,r*rand(.05,.24))
    at.y=Math.max(floor+r*.12,at.y)
    flow.multiplyScalar(r*rand(1.7,2.9))
    lobe(fx,at,flow,r*rand(.6,.98),rand(3,5.4)+r*.09,burn*rand(.55,1.25),rand(.92,1.24),r*rand(.38,.66),pick(smoke))
  }
  // Small fast jets break up the round outline.
  const jets=Math.round(count*.7)
  for(let i=0;i<jets;i++){
    const a=rand(0,TAU),y=low?rand(.05,.95):rand(-.7,.95),q=Math.sqrt(1-y*y)
    flow.set(q*Math.cos(a),y,q*Math.sin(a))
    if(out)flow.addScaledVector(out,.7)
    at.copy(p).addScaledVector(flow,r*rand(.1,.3))
    at.y=Math.max(floor+.3,at.y)
    lobe(fx,at,flow.multiplyScalar(r*rand(2.6,3.9)),r*rand(.3,.55),rand(1.4,2.9),burn*rand(.55,1.1),rand(.95,1.2),r*.3,pick(smoke),rand(0,.05))
  }
}
export function explosion(fx,p,r,dir){
  pressure(fx,p,r)
  fx.flash(p,r*r*2.35,.56)
  const out=dir?lean.copy(dir).negate():null
  if(fx.software)fx.puff(p,still,r*3.46,.29,0xff9d46,GLOW,.76)
  fx.puff(p,still,r*(fx.software?1.67:1.05),fx.software?.17:.1,0xffdba8,CORE,.82)
  fireball(fx,p,r,out)
  const outward=out?.clone()
  spray(fx,'slag',p,Math.min(9,r*.55),r*.3,34,outward)
  spray(fx,'spark',p,Math.min(64,r*4.4),r*.3,46,outward)
  spray(fx,'stone',p,Math.min(42,r*3.1),r*.5,27,outward)
  if(p.y-groundAt(p.x,p.z)<r*.87&&onLand(p.x,p.z)){
    shockRing(fx,p,r)
    dust(fx,at.set(p.x,fx.street(p)+.44,p.z),r,null,.4)
  }
  if(r>7){
    const fuel=dir?at.copy(p).addScaledVector(dir,r*.36):p
    const fire=ignite(fx,fuel,clamp(r*.24,1.7,4.1),null,true)
    if(fire)fire.oil=fx.time<fx.sooty
  }
}

// Too many fires cost frames. A short street flame makes room before a wreck
// or a ruin does, and the one furthest from the viewer before a near one.
function leastWanted(fires,eye){
  let best=null,most=-1
  for(const f of fires){
    const d=f.p.distanceToSquared(eye)+(f.obj||f.fed?0:1e8)
    if(d>most){most=d;best=f}
  }
  return best
}
const drop=fx=>fx.fires.splice(fx.fires.indexOf(leastWanted(fx.fires,fx.eye)),1)
// Runs after flames without support are gone, so a spark in mid-air never
// costs a real fire its fuel. The surplus burns down one by one. It only
// vanishes at once under a pile-up.
function trim(fx){
  const limit=fireLimit[fx.quality]
  if(fx.fires.length<=limit)return
  const fuelled=fx.fires.filter(f=>f.fuel>0)
  if(fuelled.length>limit)leastWanted(fuelled,fx.eye).fuel=0
  while(fx.fires.length>limit+4)drop(fx)
}
const between=(fx,a,b)=>a+(b-a)*fx.rng()
// `life` is the strength of a fire and what hoses reduce. `fuel` is how
// many seconds it can hold that strength before it starts to die down. `unpaid` as in
// blame() of score.js: what it lights later is the doing of whoever lit this one.
export function ignite(fx,p,r,obj=null,check=false,fuel=obj?between(fx,70,150):check?between(fx,16,42):0){
  if(fx.fires.some(f=>obj?f.obj===obj:!f.obj&&f.p.distanceToSquared(p)<r*r))return null
  const life=check?between(fx,4,8):between(fx,8,15)
  const fire={p:p.clone(),obj,attached:obj?.body??null,r,life,duration:life,fuel,next:0,smoke:0,steam:0,
    seen:life,check,support:0,seed:Math.random(),unpaid:!!fx.unpaid}
  fx.fires.push(fire)
  if(fx.fires.length>2*fireLimit[fx.quality])drop(fx)
  return fire
}
// Broken gas lines and wiring set some of the settled ruins alight. That is long after the
// collapse, and on the account of whoever has caused it.
export function kindleRuins(fx,arena){
  for(const ruin of arena.ruins||[]){
    if(fx.kindled.has(ruin)||arena.settling?.has(ruin)||!(ruin.volume>22))continue
    fx.kindled.add(ruin)
    if(fx.silt()>.46)continue
    const {p,s}=ruin
    at.set(p.x+(fx.silt()-.5)*s.x*.5,p.y+s.y+.6,p.z+(fx.silt()-.5)*s.z*.5)
    const fire=ignite(fx,at,clamp(Math.cbrt(ruin.volume)*.36,1.2,3),null,true,60+80*fx.silt())
    if(fire)Object.assign(fire,{fed:true,unpaid:!!(ruin.latest?.chain?.unpaid??arena.disasters?.upsets)})
    return
  }
}

// A detached spill needs a surface directly below it. A distant street
// several storeys down cannot support fire at the old pose.
function support(fx,f,physics){
  let floor
  for(let i=0;i<(f.settled?f.fed?2:1:5);i++){
    const start=temp.copy(f.p).addScaledVector(UP,.68)
    // A pile that grows over its fire carries the flames to the top.
    if(i&&f.settled)start.y+=2.4
    else if(i){
      const angle=i*Math.PI*.5
      start.x+=Math.cos(angle)*f.r*1.52
      start.z+=Math.sin(angle)*f.r*1.52
    }
    const hit=physics?.ray?.(start,DOWN,f.settled?2.75+i*2.4:f.r*5.7)
    if(hit&&hit.dist>.01&&hit.normal.y>.3){floor=hit;break}
  }
  if(!floor)return false
  f.p.copy(floor.p).addScaledVector(UP,.18)
  if(floor.obj?.vehicle&&floor.obj.body){
    f.obj=floor.obj
    f.attached=f.obj.body
  }
  // Timber, furniture and gas in a pile feed a flame far longer than a bare
  // street does. Grant that once, so a hosed fire still dies down.
  if(floor.obj?.kind==='ruin'&&!f.fed){
    f.fed=true
    f.fuel=Math.max(f.fuel,between(fx,60,90))
  }
  f.settled=true
  f.support=.56
  return true
}
export function burn(fx,f,dt,physics){
  if(f.obj&&(f.attached&&f.attached!==f.obj.body||f.obj.body===null||f.obj.body?.isValid?.()===false)){
    f.obj=f.attached=null
    f.check=f.settled=true
    f.support=0
  }
  if(f.obj?.p){
    if(f.obj.submerged)return false
    f.p.copy(f.obj.p)
    f.p.y+=Math.min(.83,(f.obj.s?.y??1)*.32)
    if(onLand(f.p.x,f.p.z))f.p.y=Math.max(fx.street(f.p)+.31,f.p.y)
  }else if(f.check&&(f.support-=dt)<=0&&!support(fx,f,physics))return false
  if(f.blaze)return hosed(fx,f,dt) // effects-blaze.js draws the rest
  const r=f.r*Math.min(1,f.life*.84),distance=Math.sqrt(f.p.distanceToSquared(fx.eye))
  if(distance>170+fx.quality*110)return true
  const interval=(1.61-fx.quality*.305)*(1+Math.max(0,distance-55)/95)
  if((f.next-=dt)<=0){
    lick(fx,f,r)
    f.next=rand(.16,.3)*interval
  }
  if((f.smoke-=dt)<=0){
    // Tyres and plastic burn black. Timber and dust in a ruin burn grey.
    at.copy(f.p).y+=r*1.5
    const s=fx.puff(at,flow.set(rand(.4,1.9),rand(4.2,6.4),signed()),r*rand(2.3,3.5),rand(8,12.5),
      f.obj?.vehicle||f.oil?0x34302d:pick(ASH),SMOKE,.78,.62)
    // A dying fire is too small to smoke.
    if(s)s.swell=1.1
    // Many fires share the budget: their columns get fewer, longer steps.
    f.smoke=rand(.19,.29)*interval*(1+fx.fires.length/14)
  }
  return hosed(fx,f,dt,r)
}
// Water on hot fuel turns to steam.
function hosed(fx,f,dt,r=f.r){
  if(f.life<f.seen-dt*2&&(f.steam-=dt)<=0){
    f.steam=.13
    fx.puff(at.copy(f.p),flow.set(signed()*1.6,rand(2.4,4.6),signed()*1.6),r*rand(1.1,1.9),rand(1.2,2.3),0xdfe5e6,SMOKE,.5)
  }
  f.seen=f.life
  return true
}
// Tongues that tear off the flame, and embers carried up by the heat.
function lick(fx,f,r){
  at.copy(f.p)
  at.x+=signed()*r*.39;at.y+=r*.5;at.z+=signed()*r*.39
  flow.set(rand(.22,1.31),rand(3.2,5.4)+r*.45,signed())
  const source=f.obj?.body?.linvel?.()??f.obj?.v??f.obj?.velocity
  if(Number.isFinite(source?.x+source?.y+source?.z)){
    carried.copy(source).multiplyScalar(.62).clampLength(0,14)
    flow.add(carried)
  }
  fx.puff(at,flow,r*rand(1,1.7),rand(.42,.8),0xff872a,FIRE,.8,rand(1.58,1.93),rand(1.18,1.72))
  if(!fx.software)fx.shards.burst(SHARD.EMBER,at,1+Math.round(r*fx.quality*.45*Math.random()),
    {spread:r*.7,speed:2.4+r*.4,up:1.6,size:[.007,.02],life:[1.5,4.2],colors:[0xffa137],time:fx.time})
  else if(Math.random()<.42)spray(fx,'ember',at,2,.56,6.8)
}
export function advanceFires(fx,dt,arena){
  let n=0
  for(let i=0;i<fx.fires.length;i++){
    const f=fx.fires[i]
    const pace=arena.weather?.rain?quench(f,arena):1
    if(f.fuel>0)f.fuel-=dt*pace
    else f.life-=dt*pace
    if(f.life>0&&burn(fx,f,dt,arena.physics))fx.fires[n++]=f
  }
  fx.fires.length=n
  trim(fx)
}

// Meteors and shells leave a trail at even spacing along their real path.
export function trajectory(fx,shot,dt){
  const meteor=shot.kind==='meteor'
  if(!meteor&&shot.kind!=='impulse')return
  const {p,v}=shot
  let from=fx.trails.get(shot)
  if(!from){
    from=p.clone().addScaledVector(v,-dt)
    fx.trails.set(shot,from)
  }
  const step=meteor?1.7:2.1,travel=temp.subVectors(p,from),steps=Math.min(meteor?10:8,Math.floor(travel.length()/step))
  travel.setLength(step)
  carried.copy(travel)
  for(let i=0;i<steps;i++){
    from.add(carried)
    if(!meteor){fx.puff(from,still,fx.software?1.24:.5,.111,0xffac47,GLOW,.39);continue}
    flow.copy(v).multiplyScalar(.05).add(at.set(signed(),signed(),signed()))
    const s=lobe(fx,at.copy(from).addScaledVector(flow,.05),flow,rand(4,6.4),rand(1.9,3.1),rand(.09,.2),1.15,1.4,0x5a504b)
    s.drag=1.5
    s.swell=16
    s.opacity=.62
    if(Math.random()<.38)spray(fx,'spark',from,2,1.2,10)
  }
}
