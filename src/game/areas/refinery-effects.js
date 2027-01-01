import {TAU,clamp,pick,quat,rand,vec} from '../common.js'
import {FIRE,GLOW,SMOKE,SOOT,signed} from '../effects-kinds.js'
import {lobe} from '../effects-fire.js'
import {hue} from '../effects-lights.js'
import {GONE} from './refinery-fire.js'

// What burns and steams at Cinder Point: the flare, the cooling units and
// chimneys, and the tanks that are on fire. Ten burning tanks cost no more than
// two: all pools share one number of flames and of clouds per second.
const FAR=1100,NEAR=420             // metres, for the flare, and for steam
const FLAMES=[10,30,56],CLOUDS=[1.8,4.2,7],STEAM=[2,5,8]   // a second, by quality
const FADE=16                       // seconds in which a pool dies down
const COLUMNS=2                     // columns of petrolBlast that may stand here at a time
const STAND=[9,20,36],SIGHT=900     // flames that stand in one picture, by quality, and how far away
const at=vec(),flow=vec(),still=vec(),size=vec(),state=quat()
const PALE=[0xdfe3e4,0xcfd5d8,0xe9ebeb],GREY=[0x8f8d8a,0xa19f9b]

// The refinery, and the fuel farm of the large airport (cargo-fire.js).
const PLACES=['refinery','fuelfarm']
export const refineryEffects={
  step(fx,dt,arena){for(const name of PLACES)if(arena[name])play(fx,dt,arena[name],arena)},
  draw(fx,arena){for(const name of PLACES)if(arena[name])show(fx,arena[name],arena)}
}
function play(fx,dt,works,arena){
  const clock=works.clock
  flare(fx,dt,works,arena)
  steam(fx,dt,works,arena)
  if(works.pools.length)pools(fx,dt,works,clock)
  for(const b of works.brands)brand(fx,dt,b,arena.time)
}
function show(fx,works,arena){
  if(works.flare.burning){
    const beat=1+.13*Math.sin(arena.time*17)+.08*Math.sin(arena.time*41)
    fx.lit.add(at.copy(works.flare.tip).setY(works.flare.tip.y+5),420*beat,hue.FLAME,0)
  }
  if(works.pools.length)standing(fx,works,arena.time)
  for(const pool of works.pools){
    const beat=1+.16*Math.sin(arena.time*13+pool.r*7)+.09*Math.sin(arena.time*37+pool.p.x)
    fx.lit.add(at.copy(pool.p).setY(pool.p.y+3+pool.r*.35),pool.r*26*strengthOf(pool,arena.time)*beat,hue.FLAME,0)
  }
}
const strengthOf=(pool,now)=>pool.power*clamp((pool.until-now)/FADE,0,1)*clamp((now-pool.since)*1.4+.25,0,1)

// Gas that nobody needs burns at the top of a tower, day and night. It burns
// higher when the works are in trouble.
function flare(fx,dt,works,arena){
  const {tip,burning}=works.flare,{clock}=works
  if(!burning||tip.distanceToSquared(fx.eye)>FAR*FAR)return
  if((clock.flare-=dt)<=0){
    const trouble=Math.min(1,works.alight.length/3)+(arena.power?.lit(tip.x,tip.z)===false?.5:0)
    clock.flare=.1-.02*fx.quality
    const size=rand(2.6,4.1)*(1+trouble*.5)
    at.set(tip.x+signed()*.4,tip.y+rand(.2,1.6),tip.z+signed()*.4)
    fx.puff(at,flow.set(rand(1,3),rand(9,14)*(1+trouble*.35),signed()*1.4),size,rand(.6,1.05),0xff8a2c,FIRE,.94,rand(1.55,1.95),rand(1.7,2.6))
  }
  if((clock.halo-=dt)<=0){
    clock.halo=.24
    fx.puff(at.set(tip.x+1.5,tip.y+6,tip.z),still,rand(19,25),.5,0xff7a2a,GLOW,.17)
  }
  if((clock.wisp-=dt)<=0){
    clock.wisp=.9-.2*fx.quality
    const s=fx.puff(at.set(tip.x+rand(2,5),tip.y+rand(12,15),tip.z),flow.set(3,4,signed()),rand(2.4,3.6),rand(4,6),pick(GREY),SMOKE,.3)
    if(s)s.swell=1.3
  }
}
// White clouds over the cooling units, thin smoke from the chimneys.
function steam(fx,dt,works){
  const {vents,clock}=works
  if(!vents.length||(clock.steam-=dt)>0)return
  clock.steam=1/STEAM[fx.quality]
  const v=vents[clock.vent++%vents.length]
  if(!v.m.standing||v.p.distanceToSquared(fx.eye)>NEAR*NEAR)return
  at.set(v.p.x+signed()*v.r,v.p.y,v.p.z+signed()*v.r)
  const s=fx.puff(at,flow.set(signed()*.5,rand(3.4,5.2),signed()*.5),v.r*rand(1.1,1.6),rand(5,8),pick(v.white?PALE:GREY),SMOKE,v.white?.42:.3)
  if(s)s.swell=1.8
}

// Flames that stand on burning oil. They are drawn once per picture and need no
// sprite, so a ruin burns on while the next explosion takes all of those. The fires
// that began last come first.
function standing(fx,works,now){
  let left=STAND[fx.quality]
  for(let i=works.pools.length-1;i>=0&&left>0;i--){
    const pool=works.pools[i],{p,r}=pool,k=Math.min(1,strengthOf(pool,now))
    if(k<.06||p.distanceToSquared(fx.eye)>SIGHT*SIGHT)continue
    const n=Math.min(left,Math.ceil(r*.28)),foot=pool.vessel.state===GONE?fx.street(p)+.3:p.y-.2
    for(let j=0;j<n;j++){
      const a=j*2.39996+pool.since,d=Math.sqrt((j+.4)/n)*r*.7,own=(j*.618+r*.37)%1
      const beat=1+.13*Math.sin(now*(5+own*3)+own*40)+.08*Math.sin(now*15+own*90)
      const high=clamp(r*.95,2.4,15)*(.3+.7*k)*(.7+.6*own)*beat,wide=high*(.62+.3*own)
      fx.alpha.add('billboard',at.set(p.x+Math.cos(a)*d,foot+high*.46,p.z+Math.sin(a)*d),size.set(wide,high,1),
        state.set((now*.13+own)%1,own,1.5,2),0xff872a,FIRE,0,.95)
    }
    left-=n
  }
}
// Of two fires the larger one gets the flame, or the small ones would take them all.
function either(list){
  const a=pick(list),b=pick(list)
  return b.r>a.r?b:a
}
function pools(fx,dt,works,clock){
  const list=works.pools,now=works.arena.time
  trimColumns(fx,works)
  for(clock.flame-=dt;clock.flame<=0;clock.flame+=1/FLAMES[fx.quality])tongue(fx,either(list),now)
  for(clock.cloud-=dt;clock.cloud<=0;clock.cloud+=1/CLOUDS[fx.quality]){
    const pool=works.columns[clock.puff++%works.columns.length]
    if(pool)cloud(fx,pool,now)
  }
}
function spot(fx,{p,r,vessel}){
  const a=rand(0,TAU),d=Math.sqrt(Math.random())*r*.82,open=vessel.state===GONE
  return at.set(p.x+Math.cos(a)*d,open?fx.street(p)+rand(.6,1.5+r*.16):p.y+rand(.2,.8),p.z+Math.sin(a)*d)
}
function tongue(fx,pool,now){
  const k=strengthOf(pool,now),boils=pool.power>1.1
  if(k<.04)return
  // Few and large: every explosion of the chain wants a hundred sprites of its own.
  const size=clamp(pool.r*.86,2.2,14.5)*(.45+.6*k)*rand(.65,1.2),speed=boils?rand(17,29):rand(4,8)+pool.r*.38
  fx.puff(spot(fx,pool),flow.set(signed()*2,speed,signed()*2),size,rand(.6,1.15),0xff8a2c,FIRE,.93,rand(1.5,1.92),rand(1.3,2.3))
}
function cloud(fx,pool,now){
  const k=strengthOf(pool,now),{r}=pool
  if(k<.03)return
  spot(fx,pool).y+=r*rand(.35,.8)
  at.lerp(pool.p,.45)
  const s=lobe(fx,at,flow.set(signed()*1.6,rand(6,10),signed()*1.6),clamp(r*rand(.55,.85),2,13)*(.5+.5*k),rand(9,13),rand(.2,.5),rand(.3,.6),rand(11,17)*(.5+.5*k),pick(SOOT))
  s.swell=1.7
}
// A petrol station leaves one black column. Twenty tanks would leave twenty.
function trimColumns(fx,works){
  let count=0
  for(let i=fx.torches.length-1;i>=0;i--){
    const t=fx.torches[i]
    if(t.column&&works.holds(t.p)&&++count>COLUMNS)fx.torches.splice(i,1)
  }
}
// A burning scrap on its way to the next victim.
function brand(fx,dt,b,now){
  const t=clamp((now-b.since)/(b.due-b.since),0,1),high=b.from.distanceTo(b.to.p)*.34
  at.lerpVectors(b.from,b.to.p,t).y+=4*high*t*(1-t)
  fx.puff(at,still,rand(1.3,2),rand(.25,.45),0xff8a2c,FIRE,.95,rand(1.1,1.3))
  if((b.smoke=(b.smoke??0)-dt)<=0){
    b.smoke=.07
    lobe(fx,at,flow.set(signed(),1,signed()),rand(.9,1.5),rand(2,3.4),.22,1,1.5,pick(SOOT))
  }
}
