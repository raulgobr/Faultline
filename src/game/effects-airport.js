import {vec} from './common.js'
import {TYPES} from './airliner-types.js'
import {AIR} from './airtraffic-motion.js'
import {billboard} from './effects-draw.js'
import {CORE,FIRE,GLOW,SMOKE} from './effects-kinds.js'
import {hue} from './effects-lights.js'
import {lighting} from './looks.js'

// What is seen of the aeroplanes beside their bodies: smoke of the tyres when they
// touch down, spray and dust behind the reversers, their lights, and the trail of one
// that burns. Far away the lights are all that is left of a plane at night.
const WHITE=[0xd9dadb,0xc8cacc,0xe4e4e2],SOOTY=[0x26221f,0x2f2a27,0x3a3430]
const SEEN=900**2,TRAIL=3200**2
const DUE=.05
const spot=vec(),flow=vec(),back=vec(),way=vec()
const rand=(a,b)=>a+Math.random()*(b-a),pick=list=>list[Math.floor(Math.random()*list.length)]

// Two clouds, one on each side, that the wheels leave behind them.
function touchdown(fx,p,size,dir,plane){
  if(!plane?.gear||fx.eye&&p.distanceToSquared(fx.eye)>SEEN)return
  const [x,z]=TYPES[plane.type].gear.main[0]
  for(const side of [-1,1])for(let i=0;i<9;i++){
    spot.set(side*x+rand(-.6,.6),.3,z+i*1.7).applyQuaternion(plane.q).add(p)
    flow.set(side*rand(.4,2.4),rand(.8,2.6),rand(-6,-16)).applyQuaternion(plane.q)
    const s=fx.puff(spot,flow,rand(1.4,2.6)*(.6+size*.2),rand(1.3,2.8),pick(WHITE),SMOKE,.5,.4)
    if(s)s.swell=1.6
  }
}
const cues={
  touchdown,
  planeHit(fx,p,size){
    fx.flash(p,9,.3)
    fx.spray('spark',p,40,size,16)
    for(let i=0;i<6;i++)fx.puff(spot.copy(p),flow.set(rand(-6,6),rand(-2,8),rand(-6,6)),rand(2,4),rand(.5,.9),0xff8a2c,FIRE,.95,rand(1.5,2),2)
  },
  planeCrash(fx,p,size,v){
    if(!v)return
    // Earth and dust go on in the direction of the flight.
    way.copy(v).setY(0).normalize()
    for(let i=0;i<16;i++){
      flow.copy(way).multiplyScalar(rand(4,26)).add(spot.set(rand(-7,7),rand(3,13),rand(-7,7)))
      const s=fx.puff(spot.copy(p).addScaledVector(way,rand(-6,12)),flow,rand(3,6)*(.6+size*.05),rand(2.4,5),pick([0x6b5a45,0x574a3b,0x7a6c5a]),SMOKE,.7,.8)
      if(s)s.swell=1.5
    }
    fx.flash(spot.copy(p).setY(p.y+3),30,.5)
  }
}

function trail(fx,p,size){
  if(fx.eye&&p.distanceToSquared(fx.eye)>TRAIL)return
  const far=fx.eye?p.distanceTo(fx.eye):0,big=Math.max(size,far*.006)
  const s=fx.puff(p,flow.set(rand(-1,1),rand(.6,2.4),rand(-1,1)),big*rand(1.2,1.9),rand(5,8.5),pick(SOOTY),SMOKE,.78,.5)
  if(s)s.swell=1.5
  fx.puff(p,flow.set(rand(-3,3),rand(-1,2),rand(-3,3)),big*rand(.7,1.1),rand(.25,.5),0xff8a2c,FIRE,.95,rand(1.4,1.9),2)
}
// Behind the reversers, and behind the engines at full power on a wet or dusty runway.
function wash(fx,plane){
  const {pose,engines,v}=plane
  if(!pose||plane.h>1||pose.reverse<.5&&!(plane.state==='takeoff'&&v<35))return
  const e=engines[Math.floor(Math.random()*engines.length)],turned=pose.reverse>.5
  spot.set(e.x*rand(.9,1.2),.35,e.z+(turned?-2:e.r*9)).applyQuaternion(plane.q).add(plane.p)
  back.set(rand(-3,3),rand(.4,2),turned?-v*.4-9:16).applyQuaternion(plane.q)
  const s=fx.puff(spot,back,rand(1.6,3),rand(.8,1.6),0xbfc2c3,SMOKE,.16,.3)
  if(s)s.swell=1.8
}
let due=0
function step(fx,dt,arena){
  const t=arena.airtraffic
  if(!t||(due-=dt)>0)return
  due=DUE
  for(const plane of t.damage.burning)if(AIR.has(plane.state)&&plane.jet)trail(fx,plane.jet.p,TYPES[plane.type].r)
  for(const f of t.damage.falls)if(f.jet)trail(fx,f.jet.p,TYPES[f.type].r*1.3)
  for(const plane of t.planes)if(plane.v>8&&fx.eye&&plane.p.distanceToSquared(fx.eye)<SEEN)wash(fx,plane)
}

// ---- lights ----
const on={
  nav:()=>1,
  beacon:(o,time)=>o.state!=='docked'&&(time*.9+o.id*.37)%1<.16?1:0,
  strobe:(o,time)=>(AIR.has(o.state)||o.state==='takeoff'||o.state==='lineup'||o.state==='landed')&&((time*.85+o.id*.61)%1<.05||(time*.85+o.id*.61+.12)%1<.05)?1:0,
  landing:o=>o.state==='landed'||o.state==='takeoff'||o.state==='lineup'||AIR.has(o.state)&&o.h<420?1:0,
  taxi:o=>o.v>.4&&o.h<=0||o.state==='approach'&&o.pose.gear>.8?1:0,
  logo:()=>1
}
const SIZE={nav:.42,beacon:.9,strobe:1.5,landing:1.25,taxi:.7}
// Smaller than that nobody could see them from the city.
const FINE={nav:.0016,beacon:.0026,strobe:.0042,landing:.0042,taxi:.0016}
function draw(fx,arena,view,camera){
  const t=arena.airtraffic
  if(!t)return
  const {eye}=view,dark=lighting(view.look).night,{time}=t
  for(const plane of t.planes){
    const far=plane.p.distanceTo(eye)
    // By day only what is meant to be seen by day.
    if(far>4600||plane.dead)continue
    way.set(0,0,-1).applyQuaternion(plane.q)
    back.subVectors(eye,plane.p).normalize()
    const facing=way.dot(back)
    let beamed=false
    for(const l of plane.lights){
      const {kind}=l
      if(!(on[kind](plane,time)>0))continue
      const lamp=kind==='landing'||kind==='taxi'
      // What a lamp does to its surroundings: the emblem on the fin, the flash on the ground.
      if(kind==='logo'||kind==='strobe'&&dark>.3&&far<170){
        if(dark>.3&&far<220)fx.lit.add(spot.copy(l.p).applyQuaternion(plane.q).add(plane.p),kind==='logo'?9:26,kind==='logo'?hue.LAMP:hue.WHITE)
        if(kind==='logo')continue
      }
      if(dark<.3&&(kind==='nav'||kind==='taxi'&&far>400))continue
      if(lamp&&facing<.05)continue
      spot.copy(l.p).applyQuaternion(plane.q).add(plane.p)
      const strength=lamp?Math.min(1,.25+facing**6):1,size=Math.max(SIZE[kind]*(lamp?.4+facing**8*1.6:1),far*FINE[kind]*(lamp?.5+facing:1))
      billboard(fx.glow,spot,size*(1+dark),l.color,GLOW,(dark>.3?.9:.55)*strength)
      billboard(fx.glow,spot,size*.3,0xffffff,CORE,.95*strength)
      if(dark>.3&&kind==='landing'&&!beamed&&far<420){
        beamed=true
        // From in front of the nose: at the root of the wing it would light its own hull.
        spot.addScaledVector(way,TYPES[plane.type].long*.5+l.p.z+1)
        fx.lit.beam(spot,flow.copy(way).setY(way.y-.09).normalize(),1100,hue.LAMP,.962,150,0)
      }
    }
  }
}
export const airportEffects={cues,step,draw}
