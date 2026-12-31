import {vec,rand,clamp,pick,TAU} from './common.js'
import {FIRE,CORE,SMOKE,SOOT,signed} from './effects-kinds.js'
import {spray} from './effects-chips.js'
import {shockRing} from './effects-dust.js'
import {ignite,lobe} from './effects-fire.js'
import {hue} from './effects-lights.js'
import {onLand} from './world.js'

// Burning petrol: the jet over a sheared pump, the ball of fire when the tanks
// go up, and the black column that stands over the place for a minute. It is
// slower, deeper in colour and far sootier than the charge of a shell.
const SMOKY=[0x2a2624,0x35302c,0x3d3733]
const COLUMN=62                         // seconds of thick smoke
const at=vec(),flow=vec(),still=vec()

// `jet` is the record of the simulation. It says when the jet is over.
export function petrolBurn(fx,p,r,dir,jet){
  if(!jet)return
  if(onLand(p.x,p.z))fx.history.scorch(p,4.4,.9,fx.time)
  fx.torches.push({jet,p:p.clone(),r,age:0,next:0,smoke:.2,roof:coverOf(jet),seed:Math.random()})
  if(fx.torches.length>16)fx.torches.shift()
  fx.flash(at.copy(p).setY(p.y+1.6),260,.42)
  for(let i=0;i<9;i++){
    const a=TAU*i/9+rand(0,.5)
    lobe(fx,at.set(p.x+Math.cos(a)*.4,p.y+.5,p.z+Math.sin(a)*.4),flow.set(Math.cos(a)*rand(2,6),rand(3,9),Math.sin(a)*rand(2,6)),
      rand(1.7,2.9),rand(1,1.9),rand(.3,.55),rand(1,1.2),rand(3,5),pick(SMOKY),rand(0,.08))
  }
  spray(fx,'slag',p,5,.4,11,dir)
  spray(fx,'spark',p,24,.3,15,dir)
}
// The tray of the canopy over a pump. The flame runs along under it for as
// long as it hangs there.
function coverOf({p,station}){
  return station?.pieces.find(o=>o.role==='canopy'&&!o.active&&o.collider&&Math.hypot(o.p.x-p.x,o.p.z-p.z)<3.5)
}

export function burnTorches(fx,dt,arena){
  let n=0
  for(let i=0;i<fx.torches.length;i++){
    const t=fx.torches[i]
    t.age+=dt
    if(t.column?column(fx,t,dt):jetting(fx,t,dt,arena))fx.torches[n++]=t
  }
  fx.torches.length=n
}
function jetting(fx,t,dt,arena){
  if(t.jet.out)return false
  const {p,roof}=t,far=p.distanceToSquared(fx.eye)>210**2
  if(far)return true
  const under=roof&&!roof.active?roof.p.y-roof.s.y*.5-.3:0,pace=2.6-fx.quality*.8
  const beat=1+.16*Math.sin(t.age*23+t.seed*9)
  if((t.next-=dt)<=0){
    t.next=.034*pace
    const dir=t.jet.dir,speed=rand(12,17)*beat
    flow.copy(dir).multiplyScalar(speed)
    flow.x+=signed()*1.3;flow.z+=signed()*1.3
    fx.puff(at.copy(p).addScaledVector(dir,rand(.1,.7)),flow,rand(.8,1.5),under?rand(.27,.36):rand(.45,.72),0xff8a2c,FIRE,.92,rand(1.62,1.95),rand(1.5,2.4))
    if(under)for(let k=0;k<2;k++)spread(fx,at.set(p.x+signed()*.6,under,p.z+signed()*.6),under,arena)
  }
  if((t.smoke-=dt)<=0){
    t.smoke=rand(.16,.26)*pace
    // Smoke finds its way around the edge of the roof.
    const a=rand(0,TAU),reach=under?rand(3.4,5.6):0
    at.set(p.x+Math.cos(a)*reach,under?under+.6:p.y+rand(5,7),p.z+Math.sin(a)*reach)
    const s=fx.puff(at,flow.set(Math.cos(a)*1.4,rand(4.5,7.5),Math.sin(a)*1.4),rand(3.4,5.4),rand(5,8),pick(SMOKY),SMOKE,.82,.6)
    if(s)s.swell=1.3
  }
  return true
}
// Flames that hit a ceiling flow off sideways, thin and fast.
function spread(fx,p,limit,arena){
  const a=rand(0,TAU),v=rand(5,10.5)
  const s=fx.puff(p,flow.set(Math.cos(a)*v,rand(-.6,.1),Math.sin(a)*v),rand(1.3,2.2),rand(.42,.8),0xff7a22,FIRE,.8,rand(1,1.28),1)
  if(!s)return
  s.blockedUntil=fx.time+s.life
  s.wallRevision=arena.revision
  s.flowNormal.set(0,-1,0)
  s.flowLimit=-limit
}
// What burns on in the crater feeds a column that is seen across the city.
function column(fx,t,dt){
  if(t.age>COLUMN)return false
  const fade=clamp((COLUMN-t.age)/16,.25,1),{p,r}=t
  if((t.next-=dt)<=0){
    const distance=Math.sqrt(p.distanceToSquared(fx.eye))
    t.next=rand(.17,.25)*(2-fx.quality*.5)*(1+Math.max(0,distance-120)/200)
    const a=rand(0,TAU),d=Math.sqrt(Math.random())*r*.2
    at.set(p.x+Math.cos(a)*d,fx.street(p)+rand(3.5,6),p.z+Math.sin(a)*d)
    lobe(fx,at,flow.set(signed()*1.6,rand(8,11),signed()*1.6),r*rand(.36,.52)*fade,rand(11,15),.5,rand(.3,.5),rand(15,20)*fade,pick(SOOT)).swell=1.5
  }
  return true
}
export function lightTorches(fx){
  for(const t of fx.torches){
    if(t.column)continue
    const beat=1+.17*Math.sin(t.age*31+t.seed*20)+.1*Math.sin(t.age*67+t.seed*50)
    fx.lit.add(at.copy(t.p).setY(t.p.y+2.7),88*beat*Math.min(1,t.age*6),hue.FLAME,11*beat)
  }
}

// The tanks. A flash and a flat ring of fire along the ground, the ball that
// swells for a second and then rolls upwards on its own heat, and the stem that
// it draws after it. Lobes that start later keep the middle burning.
export function petrolBlast(fx,p,r){
  const quality=.4+fx.quality*.3,ground=fx.street(p),low=Math.max(p.y,ground+.6)
  const many=n=>Math.max(4,Math.round(n*quality))
  const burst=(count,make)=>{for(let i=0,n=many(count);i<n;i++)make(i,n,TAU*(i+rand(0,.7))/n)}
  // The charges that go off in the same moment burn the same petrol.
  fx.sooty=fx.time+.05
  fx.flash(at.set(p.x,low+r*.3,p.z),r*r*3.1,1.15)
  fx.puff(at,still,r*1.5,.12,0xfff0d0,CORE,.95)
  // The ball.
  burst(30,(i,n)=>{
    const y=.04+.96*(i+.5)/n,a=i*2.39996,q=Math.sqrt(1-y*y)
    flow.set(q*Math.cos(a)+signed()*.2,y*.95+.12,q*Math.sin(a)+signed()*.2)
    at.set(p.x,low,p.z).addScaledVector(flow,r*rand(.03,.2))
    lobe(fx,at,flow.multiplyScalar(r*rand(.95,1.7)),r*rand(.42,.64),rand(6,9),rand(.85,1.7),rand(1.05,1.3),r*rand(.56,.78),pick(SOOT),rand(0,.06))
  })
  // The rolling cap: a ring that turns over itself while it climbs.
  burst(28,(i,n,a)=>{
    const c=Math.cos(a),s=Math.sin(a),delay=rand(.05,.55),out=i%3?rand(.2,.44):rand(0,.14)
    at.set(p.x+c*r*rand(.05,.2),low+r*rand(.18,.42),p.z+s*r*rand(.05,.2))
    const l=lobe(fx,at,flow.set(c*r*out,r*rand(.66,.95),s*r*out),r*rand(.5,.72),rand(9,13),rand(1.1,2.1),rand(.95,1.2),r*rand(.74,.86),pick(SOOT),delay)
    l.drag=1.6;l.swell=2.4
  })
  // The stem.
  burst(34,(i,n,a)=>{
    at.set(p.x+Math.cos(a)*r*rand(0,.12),ground+rand(.6,2.5),p.z+Math.sin(a)*r*rand(0,.12))
    const l=lobe(fx,at,flow.set(signed()*1.4,r*rand(.5,.7),signed()*1.4),r*rand(.36,.54),rand(7,10),rand(.45,.9),rand(.72,1.02),r*rand(.6,.74),pick(SOOT),.25+3*i/n*rand(.8,1.1))
    l.drag=1.5;l.swell=2.2
  })
  // Petrol that burns as it is thrown along the ground.
  burst(22,(i,n,a)=>{
    const c=Math.cos(a),s=Math.sin(a)
    at.set(p.x+c*r*.14,ground+rand(.5,1.2),p.z+s*r*.14)
    lobe(fx,at,flow.set(c*r*rand(1.5,2.7),rand(.4,2.6),s*r*rand(1.5,2.7)),r*rand(.15,.27),rand(1.5,2.8),rand(.4,.85),rand(1,1.2),rand(2,4.5),pick(SMOKY),rand(0,.07))
  })
  // Burning drops on high arcs, and glowing scraps of the tanks. The drops are
  // gone when they have burnt out: their smoke would draw dotted lines.
  for(let i=0,n=many(9);i<n;i++){
    const a=TAU*(i+rand(0,.8))/n,up=rand(.7,1.5),v=rand(13,22)
    for(let k=0;k<5;k++){
      const burn=rand(.6,1.05)
      lobe(fx,at.set(p.x,low+1,p.z),flow.set(Math.cos(a)*v*(1-k*.09),v*up*(1-k*.05),Math.sin(a)*v*(1-k*.09)),
        r*(.12-.012*k),burn*1.12,burn,1.25,1.4,pick(SMOKY),k*.028).drag=.35
    }
  }
  spray(fx,'slag',at.set(p.x,low+1,p.z),26,r*.16,34)
  spray(fx,'spark',at,64,r*.2,44)
  spray(fx,'stone',at,42,r*.25,30)
  shockRing(fx,at.set(p.x,ground+.8,p.z),r*.9)
  if(onLand(p.x,p.z))blacken(fx,p,r)
  afterburn(fx,p,r,ground)
}
// What the crater leaves of the forecourt is black, with tongues where the
// petrol ran on over the street before it burnt.
function blacken(fx,p,r){
  const phase=rand(0,TAU),tongues=11
  fx.history.scorch(p,r*1.2,1,fx.time)
  for(let i=0;i<tongues;i++){
    const a=phase+TAU*(i+rand(0,.7))/tongues,d=r*rand(.7,1.3)
    fx.history.scorch(at.set(p.x+Math.cos(a)*d,p.y,p.z+Math.sin(a)*d),r*rand(.22,.48),rand(.75,1),fx.time)
  }
}
// The crater burns for a minute, the puddles around it for half of that.
function afterburn(fx,p,r,ground){
  const pool=(x,z,size,seconds)=>{
    const fire=ignite(fx,at.set(x,ground+.4,z),size,null,true,seconds)
    if(fire)fire.oil=true
  }
  pool(p.x,p.z,r*.2,COLUMN-6)
  const phase=rand(0,TAU)
  for(let i=0;i<4;i++){
    const a=phase+TAU*i/4+signed()*.4,d=r*rand(.34,.6)
    pool(p.x+Math.cos(a)*d,p.z+Math.sin(a)*d,rand(1.7,2.7),rand(24,44))
  }
  fx.torches.push({column:true,p:p.clone(),r,age:-.9,next:0,smoke:0,seed:0})
}
