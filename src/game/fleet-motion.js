import {Euler} from 'three'
import {TAU,UP,clamp,quat,vec} from './common.js'
import {WATER} from './world.js'
import {courseAt,courses,craftParts} from './boats.js'
import {advanceFlotsam} from './flotsam.js'
import {inView} from './spawn-sight.js'

// Boats that float, drift and go down. An intact boat only follows its clock.
// Once it is hit it takes blows, water and fire on board. A hull that founders
// joins arena.hulks, whole or in pieces, until the water has closed over it.
//   sinks  seconds from giving up to the last mast
//   deck   height above the water, tall  height of the mast
//   heel, dive  final list and final angle of the keel, in radians
export const crafts={
  ferry:{hp:100,points:3000,mass:640,size:[42.4,6,10.8],deck:2.6,tall:15,sinks:21,heel:.2,dive:.3,stop:6,roll:1.4},
  launch:{hp:34,points:900,mass:38,size:[18.2,3,4.9],deck:1.4,tall:7.2,sinks:11,heel:.42,dive:.75,stop:3,roll:2.4},
  tug:{hp:62,points:1600,mass:260,size:[20.3,5,7.4],deck:2.3,tall:11.4,sinks:14,heel:.34,dive:.5,stop:5,roll:1.7},
  lander:{hp:100,points:2400,mass:300,size:[30,6,9],deck:2.6,tall:9,sinks:15,heel:.34,dive:.42,stop:4,roll:1.6}
}
// The alpha channel of a part that the processor places itself, see skyline.js.
export const PLACED=-950
// Seconds for the foam over a sunken hull to die away.
const CLOSING=8
// Seconds until another boat takes over the course of a lost one, and the most
// metres it has to keep from the player when it does.
const RELIEF=150,OFFING=230
const angles=new Euler(0,0,0,'YZX'),at=new Float64Array(4)
export const ramp=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t)}

// Boxes that stop shots. Three of them, one inside the other, follow the
// pointed plan of a hull.
const plan=[[.4,.94],[.7,.75],[.9,.47]]
export function hullBoxes(parts){
  const out=[]
  for(const {p,s,q,solid,shape,hull} of parts){
    if(!solid)continue
    if(shape!=='drum'||!hull)out.push({p,q,s})
    else for(const [l,b] of plan)out.push({p,q,s:vec(s.x*l,s.y,s.z*b)})
  }
  return out
}
// Fields that every floating hull has, whole or broken.
export function afloat({craft,parts,size,beat}){
  const [l,h,b]=size
  return {kind:'boat',craft,make:crafts[craft],parts,hulls:hullBoxes(parts),beat,
    p:vec(0,WATER,0),q:quat(),v:vec(),s:vec(l,h,b),yaw:0,list:0,trim:0,draft:0,
    rock:vec(),spin:vec(),push:vec(),drift:vec(),fires:[],marks:0,age:0,under:false}
}
export function createBoat(i,clock=0){
  const c=courses[i],make=crafts[c.kind],tow=c.kind==='tug'
  const parts=craftParts(i).map(a=>({...a,coverage:PLACED}))
  return Object.assign(afloat({craft:c.kind,parts,size:make.size,beat:i*2.1}),{
    index:i,course:c,mass:make.mass,hp:make.hp,maxHp:make.hp,radius:tow?58:make.size[0]*.5+3,
    clock,way:1,pace:0,engine:true,afloat:true,loose:false,broken:false,gone:false,unpaid:false,scare:0,rush:1
  })
}

// A slow roll, pitch and heave in the swell, each boat at its own beat, and
// on top of it the list and trim of a damaged hull.
export function settle(o,time){
  const beat=time*.9+o.beat,calm=1-Math.min(1,o.draft/4)
  o.p.y=WATER+.09*Math.sin(beat*.61)-o.draft
  angles.set(-(.018*Math.sin(beat)*calm+o.list+o.rock.x),o.yaw,.010*Math.sin(beat*.83+1)*calm+o.trim+o.rock.z)
  o.q.setFromEuler(angles)
}
function moveBody(o){
  if(!o.body)return
  o.body.setNextKinematicTranslation(o.p)
  o.body.setNextKinematicRotation(o.q)
}

export function launchFleet(arena){
  arena.boats=courses.map((_,i)=>{
    const boat=createBoat(i)
    follow(boat)
    boat.pace=boat.v.length()
    settle(boat,arena.time)
    return boat
  })
  arena.hulks=[]
  arena.flotsam=[]
}
export function mountFleet(arena){
  for(const boat of arena.boats??[])arena.physics.attach(boat,true)
}

function follow(boat){
  courseAt(boat.course,boat.clock,at)
  const {way}=boat,{x,z}=boat.drift
  boat.p.x=at[0]+x
  boat.p.z=at[1]+z
  boat.v.set(at[2]*way,0,at[3]*way)
  boat.yaw=Math.atan2(-at[3],at[2])
}
function sail(arena,boat,dt){
  const goal=!boat.engine?0:boat.scare>arena.time?boat.rush:1
  // A dead hull runs on for a while, a live one answers the engine.
  if(!boat.engine)boat.way*=Math.exp(-dt/boat.make.stop)
  else if(boat.way!==goal)boat.way+=clamp(goal-boat.way,-dt*.16,dt*.2)
  boat.clock+=dt*boat.way
  follow(boat)
  // Length of the waves behind it. They were made at the speed of a while
  // ago, so they die with the wake and do not shrink with the speed.
  const speed=boat.v.length()
  boat.pace=speed>boat.pace?Math.min(speed,boat.pace+dt*.8):Math.max(speed,boat.pace-dt*.25)
  if(boat.loose)labour(boat,dt)
}
// What a hull does after a blow: it rolls, it is pushed aside, it burns.
export function labour(o,dt){
  const {rock,spin,push,drift,make}=o,stiff=make.roll**2
  spin.x-=(stiff*rock.x+.55*spin.x)*dt
  spin.z-=(stiff*1.6*rock.z+.8*spin.z)*dt
  rock.addScaledVector(spin,dt)
  drift.addScaledVector(push,dt)
  push.multiplyScalar(1-Math.min(1,dt*.6))
}
// Fires on deck go where the hull goes, and drown with it.
export function carryFires(o){
  for(const f of o.fires){
    f.p.copy(f.at).applyQuaternion(o.q).add(o.p)
    f.v.copy(o.v)
    f.submerged=o.under||f.p.y<WATER+.1
  }
}

// The way down: a heavy list and one end awash, then the hull stands on it
// and slides under. `side` is where the list goes, `end` which end goes first.
export function founder(o,{side,end,sinks=o.make.sinks,dive=o.make.dive,tall=o.make.tall}){
  const {list,trim,draft}=o,reach=tall+o.s.x*.5*Math.sin(dive)+1.5
  o.fall={side,end,sinks,dive,reach,list,trim,draft}
  o.age=0
}
function goDown(arena,o,dt){
  const {side,end,sinks,dive,reach,list,trim,draft}=o.fall,{heel,deck}=o.make
  o.age+=dt
  const u=o.age/sinks,plunge=Math.max(0,(u-.52)/.48)
  o.list=list+side*(heel*ramp(0,.5,u)+heel*.7*ramp(.55,1,u))
  o.trim=trim-end*(dive*.22*ramp(.04,.55,u)+dive*.78*ramp(.45,.95,u))
  o.draft=draft+deck*.8*ramp(0,.6,u)+reach*plunge*plunge
  if(o.under)return
  if(u>.5)gulp(arena,o,u,dt)
  if(u<1)return
  o.under=true
  arena.physics.remove(o)
}
// Steel groans as the hull rears up, then air breaks out along the water line.
function gulp(arena,o,u,dt){
  if(!o.gulps)arena.emit('creak',o.p.clone(),clamp(o.s.x*.2,4,9),UP,o)
  o.breath=(o.breath??0)-dt
  if(o.breath>0)return
  o.breath=.5
  const along=(o.gulps=(o.gulps??0)+1)*.618%1-.5,length=o.s.x*.7*along
  arena.emit('splash',vec(o.p.x+Math.cos(o.yaw)*length,WATER,o.p.z-Math.sin(o.yaw)*length),(1.6+3*u)*Math.sqrt(o.s.x/42))
}
// Pieces of a hull are no longer on any course.
function drift(o,dt){
  const slow=Math.exp(-dt/3)
  o.v.x*=slow;o.v.z*=slow
  o.p.x+=(o.v.x+o.push.x)*dt
  o.p.z+=(o.v.z+o.push.z)*dt
  labour(o,dt)
}

export function advanceFleet(arena,dt){
  const {boats,hulks}=arena
  if(!boats?.length)return
  for(let i=0;i<boats.length;i++){
    const boat=boats[i]
    if(boat.gone&&arena.time>boat.sunkAt+RELIEF)relieve(arena,i)
    if(boat.gone||boat.broken)continue
    sail(arena,boat,dt)
    if(boat.afloat){
      settle(boat,arena.time)
      moveBody(boat)
      if(boat.loose)carryFires(boat)
    }
  }
  if(hulks.length)advanceHulks(arena,hulks,dt)
  if(arena.flotsam?.length)advanceFlotsam(arena,dt)
}
// The harbour does not stay empty for ever. A new boat enters far away and
// where the player is not looking, or waits until there is such a place.
function relieve(arena,i){
  const {course,clock}=arena.boats[i],eye=(arena.response?.player??arena.trafficGrid?.player)?.eye
  // The course of a launch is only some 200 metres across.
  const offing=Math.min(OFFING,1.5*Math.max(course.ax,course.az))
  for(let k=1;k<6;k++){
    const boat=createBoat(i,clock+k*TAU/course.rate/6)
    follow(boat)
    if(eye&&boat.p.distanceToSquared(eye)<offing**2||inView(arena,boat.p,3))continue
    boat.pace=boat.v.length()
    settle(boat,arena.time)
    arena.boats[i]=boat
    arena.physics.attach(boat,true)
    return
  }
  arena.boats[i].sunkAt+=2
}
function advanceHulks(arena,hulks,dt){
  for(let i=hulks.length-1;i>=0;i--){
    const o=hulks[i],{boat}=o
    if(o!==boat)drift(o,dt)
    goDown(arena,o,dt)
    settle(o,arena.time)
    moveBody(o)
    carryFires(o)
    if(o.age<o.fall.sinks+CLOSING)continue
    hulks.splice(i,1)
  }
  for(const boat of arena.boats)if(!boat.afloat&&!boat.gone&&!hulks.some(o=>o.boat===boat&&!o.under)){
    boat.gone=true
    boat.sunkAt=arena.time
  }
}

// Everything that floats and can be seen: boats, then broken hulls, then what
// is left of them.
const none=[]
export function eachAfloat({boats,landings,hulks,flotsam},visit,a,b,c){
  for(const boat of boats??none)if(!boat.broken&&!boat.under)visit(boat,a,b,c)
  for(const boat of landings??none){
    if(!boat.broken&&!boat.under)visit(boat,a,b,c)
    if(boat.gate)visit(boat.gate,a,b,c)
  }
  for(const o of hulks??none)if(o!==o.boat&&!o.under)visit(o,a,b,c)
  for(const o of flotsam??none)if(!o.waiting)visit(o,a,b,c)
}

// How much a foundering hull churns the water: more and more until it is
// gone, then the last air comes up and the foam closes.
export function churn(o){
  const {sinks}=o.fall,u=o.age/sinks
  return u<1?.3*ramp(0,.2,u)+.7*ramp(.35,.85,u):1-ramp(0,CLOSING,o.age-sinks)
}
