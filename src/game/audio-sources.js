import {limit,finite,nearest,detour,muffle,indoors,shutOut,carry} from './audio-space.js'

// Pick what the continuous sounds follow. Every function reads the state of
// the simulation and never changes it. `ear` holds the listener's position,
// view direction and velocity.

// Nobody has to make way on a landing craft, and whoever drives home is in no
// hurry any more.
const calling=o=>o.hp>0&&!o.aboard&&!o.leaving
const engine=o=>(o.kind==='patrol'||o.kind==='engine')&&calling(o)
const SIREN=110
// Follow one siren. A near tie keeps the current vehicle, and a change of
// vehicle glides instead of jumping from ear to ear.
export function siren(ear,units,t){
  const previous=ear.alarm
  let alarm=nearest(ear,units,engine,SIREN)
  if(previous?.best&&alarm.best!==previous.best&&units?.includes(previous.best)&&engine(previous.best)){
    const kept=nearest(ear,[previous.best],engine,SIREN)
    if(kept.best&&alarm.level<kept.level*1.14+.024)alarm=kept
  }
  alarm.rate*=alarm.best?.kind==='engine'?.83:1
  if(alarm.best?.stopped)alarm.level*=.45
  if(!alarm.best){ear.alarm=null;return alarm}
  if(previous&&t>=previous.time&&t-previous.time<.5){
    const k=1-Math.exp(-(t-previous.time)*11)
    for(const key of ['rate','pan','level'])alarm[key]=previous[key]+(alarm[key]-previous[key])*k
  }
  // Keep an unoccluded copy. Filtering modifies the per-frame mix.
  ear.alarm={...alarm,time:t}
  return alarm
}

// Paramedics switch the horn off once they are there. Whoever is hurt has
// enough noise around already.
const hurrying=o=>o.kind==='ambulance'&&!o.stopped&&calling(o)
export const ambulance=(ear,units)=>nearest(ear,units,hurrying,SIREN)

const SLIDE=45
export function scrape(ear,chips,glass){
  let best=null,amplitude=0,weight=0
  for(const a of chips||[]){
    if(!a.slide||a.sleeping||!!a.glass!==glass)continue
    const d=(a.p.x-ear.eye.x)**2+(a.p.y-ear.eye.y)**2+(a.p.z-ear.eye.z)**2
    if(d>SLIDE*SLIDE)continue
    const loud=limit(a.slide.speed/7,0,1)*limit(a.s.x/.38,.21,1),gain=loud/(1+d/324)
    if(gain>weight){weight=gain;amplitude=loud;best=a}
  }
  const sound=nearest(ear,best?[best]:[],()=>true,18)
  sound.level*=amplitude
  sound.rate*=.68+amplitude*.54
  return sound
}

// Everything heavy that is moving. `best` is the loudest single piece and
// `power` adds the kinetic energy of all of them, in kilojoules. `reach` is
// the share of that level which survives the distance, and `focus` is where
// most of the audible part comes from.
export function rumble(ear,arena){
  let best=null,amplitude=0,score=0,power=0,heard=0,x=0,y=0,z=0
  const hear=(o,mass,v,share=1)=>{
    if(!o.p||!v)return
    const speed=Math.hypot(finite(v.x),finite(v.y),finite(v.z),finite(o.spin)*finite(o.s?.y)*.38)
    if(speed<.25)return
    const d2=(o.p.x-ear.eye.x)**2+(o.p.y-ear.eye.y)**2+(o.p.z-ear.eye.z)**2
    const gain=limit((speed-.25)/12,0,1)*share,weight=gain/(1+d2/(66*66))
    if(weight>score){best=o;score=weight;amplitude=gain}
    const energy=.5*mass*speed*speed,near=energy*carry(Math.sqrt(d2))**2
    power+=energy;heard+=near
    x+=o.p.x*near;y+=o.p.y*near;z+=o.p.z*near
  }
  // Floors that a block flattens on its way down travel with it as load.
  for(const o of arena?.falling||[])hear(o,finite(o.materialMass,finite(o.liveVolume,60))+finite(o.load),o.velocity)
  for(const o of arena?.rubble||[]){
    if(o.kind!=='section')continue
    // The solver stores no velocity for a piece that has gone to sleep.
    const v=o.velocity??o.v??(o.beforeV===undefined?o.body?.linvel?.():o.beforeV)
    hear(o,finite(o.mass,4),v,.58+.26*limit(finite(o.mass,4)/12,0,1))
  }
  for(const bridge of arena?.bridges||[]){
    for(const o of bridge.drops||[])hear(o,finite(o.mass,40),o.beforeV)
  }
  const sound=nearest(ear,best?[best]:[],()=>true,66)
  sound.level*=amplitude
  return {...sound,power,reach:heard?Math.sqrt(heard/power):0,focus:heard?{x:x/heard,y:y/heard,z:z/heard}:null}
}

// How far sound must bend around whatever stands between the ear and a
// source, in metres. Buildings come from the city plan. A ray finds what the
// plan cannot know, such as rubble and fallen sections. Rays cost more than
// the rest of a mixer tick, so each answer is kept for a moment.
const RUBBLE=.6
export function hidden(ear,source,time){
  const previous=ear.obstacles.get(source)
  if(previous&&time<previous.until)return previous.extra
  let extra=detour(ear.towers,ear.eye,source.p)
  if(!extra&&ear.physics?.ray&&ear.eye.clone){
    if(ear.queries<=0)return previous?.extra??0
    const d=ear.eye.clone().subVectors(source.p,ear.eye),length=d.length()
    if(length<2.1)return 0
    ear.queries--
    const hit=ear.physics.ray(ear.eye,d.multiplyScalar(1/length),length-.32,source.obj||source)?.obj
    if(hit&&hit!==source&&hit!==source.obj&&['tower','falling','ruin','section','ground'].includes(hit.kind))extra=RUBBLE
  }
  ear.obstacles.set(source,{until:time+.126,extra})
  return extra
}
// The loudest sources get the rays first.
export function screen(ear,time,sources){
  sources.sort((a,b)=>b.level-a.level)
  for(const s of sources){
    if(!s.best||s.level<.023)continue
    const extra=hidden(ear,s.best,time)
    if(!extra&&!shutOut(ear.home,s.best.p))continue
    const wall=indoors(ear.home,s.best.p,muffle(extra))
    s.level*=Math.min(.68,wall.gain)
    s.cut=wall.cut
    s.covered=true
  }
}
