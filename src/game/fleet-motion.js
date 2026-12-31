import {Euler} from 'three'
import {TAU,UP,clamp,quat,vec} from './common.js'
import {WATER} from './world.js'
import {berthAt,courseAt,craftParts,vessels} from './boats.js'
import {HULLS,hullBlocks} from './hull-mesh.js'
import {ferryTip} from './ferry-model.js'
import {advanceFlotsam} from './flotsam.js'
import {inView} from './spawn-sight.js'

// Boats that float, drift and go down. An intact boat only follows its clock.
// Once it is hit it takes blows, water and fire on board. A hull that founders
// joins arena.hulks, whole or in pieces, until the water has closed over it.
// A boat with `free` set has left its course: that function moves it, see
// boat-handling.js.
//   sinks  seconds from giving up to the last mast
//   deck   height above the water, tall  height of the mast
//   heel, dive  final list and final angle of the keel, in radians
//   closer  how much farther off than others it is drawn as a close-up: whoever
//           steers a ferry looks at it from fifty metres behind
export const crafts={
  ferry:{name:'Harbor ferry',hp:100,points:3000,mass:640,size:[42.4,6,10.8],deck:2.6,tall:15,sinks:21,heel:.2,dive:.3,stop:6,roll:1.4,closer:1.5},
  launch:{name:'Harbor launch',hp:34,points:900,mass:38,size:[18.2,3,4.9],deck:1.4,tall:7.2,sinks:11,heel:.42,dive:.75,stop:3,roll:2.4},
  tug:{name:'Tugboat',hp:62,points:1600,mass:260,size:[20.3,5,7.4],deck:2.3,tall:11.4,sinks:14,heel:.34,dive:.5,stop:5,roll:1.7},
  barge:{name:'Stone barge',hp:70,points:700,mass:520,size:[38,3.6,10.4],deck:2.3,tall:4,sinks:18,heel:.2,dive:.22,stop:9,roll:1.2},
  freighter:{name:'Container ship',hp:340,points:6000,mass:4200,size:[85,8.2,14],deck:3.5,tall:22,sinks:34,heel:.16,dive:.2,stop:14,roll:.9},
  cutter:{name:'Coast guard cutter',hp:120,points:2400,mass:190,size:[28,4.9,6.6],deck:2.3,tall:11,sinks:15,heel:.36,dive:.55,stop:5,roll:1.9},
  motorboat:{name:'Motor boat',hp:14,points:450,mass:2.6,size:[8.2,1.6,2.6],deck:.8,tall:2.3,sinks:7,heel:.5,dive:.9,stop:2.2,roll:3.2},
  lander:{name:'Landing craft',hp:100,points:2400,mass:300,size:[30,6,9],deck:2.6,tall:9,sinks:15,heel:.34,dive:.42,stop:4,roll:1.6}
}
// The alpha channel of a part that the processor places itself, see skyline.js.
export const PLACED=-950
// Seconds for the foam over a sunken hull to die away.
const CLOSING=8
// Seconds until another boat takes over the course of a lost one, and the most
// metres it has to keep from the player when it does.
const RELIEF=150,OFFING=230
// Steps between two poses of the body of a boat that lies at its berth.
const IDLE=8
const angles=new Euler(0,0,0,'YZX'),at=new Float64Array(6)
export const ramp=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t)}

// Boxes that stop shots. Three of them, one inside the other, follow the
// pointed plan of a hull.
const plan=[[.4,.94],[.7,.75],[.9,.47]]
export function hullBoxes(parts){
  const out=[]
  for(const {p,s,q,solid,shape,hull,oval} of parts){
    if(!solid)continue
    if(hull&&HULLS[shape])out.push(...hullBlocks({p,q,s,shape}))
    else if(shape==='ferryEnd')out.push(...ferryTip({p,q,s}))
    else if(!oval&&(shape!=='drum'||!hull))out.push({p,q,s})
    else for(const [l,b] of plan)out.push({p,q,s:vec(s.x*l,s.y,s.z*b)})
  }
  return out
}
// Fields that every floating hull has, whole or broken.
export function afloat({craft,parts,size,beat}){
  const [l,h,b]=size
  return {kind:'boat',craft,make:crafts[craft],parts,hulls:hullBoxes(parts),beat,
    p:vec(0,WATER,0),q:quat(),v:vec(),s:vec(l,h,b),yaw:0,list:0,trim:0,draft:0,lean:0,pitch:0,lift:0,raise:0,
    rock:vec(),spin:vec(),push:vec(),drift:vec(),fires:[],marks:0,age:0,under:false}
}
export function createBoat(i,clock=0){
  const c=vessels[i],make=crafts[c.kind],tow=c.kind==='tug'
  const parts=craftParts(i).map(a=>({...a,coverage:PLACED}))
  return Object.assign(afloat({craft:c.kind,parts,size:make.size,beat:i*2.1}),{
    index:i,course:c,mass:make.mass,hp:make.hp,maxHp:make.hp,radius:tow?58:make.size[0]*.5+3,
    clock,way:1,pace:0,engine:true,afloat:true,loose:false,broken:false,gone:false,unpaid:false,scare:0,rush:1,
    free:null,moored:false,lookout:0,giveWay:false
  })
}

// A slow roll, pitch and heave in the swell, each boat at its own beat, and
// on top of it the list and trim of a damaged hull, and how one leans into a
// turn, lifts its bow and rises when the player drives it.
export function settle(o,time){
  const beat=time*.9+o.beat,calm=1-Math.min(1,o.draft/4)
  // `raise` is what a flood adds to the level of the harbour, see flood-boats.js.
  o.p.y=WATER+o.raise+.09*Math.sin(beat*.61)-o.draft+o.lift
  angles.set(-(.018*Math.sin(beat)*calm+o.list+o.lean+o.rock.x),o.yaw,.010*Math.sin(beat*.83+1)*calm+o.trim+o.pitch+o.rock.z)
  o.q.setFromEuler(angles)
}
export function moveBody(o){
  if(!o.body)return
  o.body.setNextKinematicTranslation(o.p)
  o.body.setNextKinematicRotation(o.q)
}

export function launchFleet(arena){
  arena.boats=vessels.map((c,i)=>{
    const boat=createBoat(i,c.time??0)
    follow(boat)
    boat.pace=boat.v.length()
    settle(boat,arena.time)
    return boat
  })
  arena.hulks=[]
  arena.flotsam=[]
}
export function mountFleet(arena){
  for(const boat of arena.boats??[]){
    arena.physics.attach(boat,true)
    if(!boat.course.rate)enlist(arena,boat)
  }
}
// Boats that wait for somebody are on the list that the map shows.
export function enlist(arena,boat){
  arena.garage??=[]
  delist(arena,boat)
  arena.garage.push({kind:'boat',name:crafts[boat.craft].name,p:boat.p,obj:boat})
}
export function delist({garage},boat){
  const i=garage?.findIndex(a=>a.obj===boat)??-1
  if(i>=0)garage.splice(i,1)
}

function follow(boat){
  const {way,course}=boat,{x,z}=boat.drift
  if(course.rate)courseAt(course,boat.clock,at)
  else boat.moored=berthAt(course,boat.clock,at)
  boat.p.x=at[0]+x
  boat.p.z=at[1]+z
  boat.v.set(at[2]*way,0,at[3]*way)
  boat.yaw=boat.moored?course.yaw:course.rate?Math.atan2(-at[3],at[2]):Math.atan2(-at[5],at[4])
}
// Whether somebody who left their course will be in the way soon. Only asked
// when there is such a hull, and four times a second.
function blocked(arena,boat){
  if(arena.time<boat.lookout)return boat.giveWay
  boat.lookout=arena.time+.25
  boat.giveWay=false
  for(const other of arena.strays)for(let k=0;k<4&&!boat.giveWay;k++){
    if(other===boat||!other.body)continue
    const ahead=k*3.2
    if(boat.course.rate)courseAt(boat.course,boat.clock+ahead,at)
    else berthAt(boat.course,boat.clock+ahead,at)
    boat.giveWay=Math.hypot(at[0]-other.p.x-other.v.x*ahead,at[1]-other.p.z-other.v.z*ahead)<other.s.x*.5+boat.s.x*.5+9
  }
  return boat.giveWay
}
// Ropes hold a boat at its berth, and the wall is behind it.
function tied(boat,dt){
  const {push,drift}=boat
  push.addScaledVector(drift,-dt*.5)
  if(boat.course.alongZ)drift.x=Math.max(-.2,drift.x)
  else drift.z=Math.max(-.2,drift.z)
}
function sail(arena,boat,dt){
  if(boat.moored){
    if(!boat.loose)return
    tied(boat,dt)
    follow(boat)
    return labour(boat,dt)
  }
  const goal=!boat.engine||arena.strays?.length&&blocked(arena,boat)?0:boat.scare>arena.time?boat.rush:1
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
  if(boat.moored)tieUp(boat)
}
// The end of the way to a berth. The ropes are made fast, and the card draws the
// boat again if nothing has happened to it.
function tieUp(boat){
  boat.v.set(0,0,0)
  boat.pace=0
  if(boat.hp<boat.maxHp)return
  boat.loose=false
  boat.parts=boat.ashore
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
    if(boat.free)boat.free(arena,boat,dt)
    else sail(arena,boat,dt)
    if(boat.afloat){
      settle(boat,arena.time)
      if(!boat.moored||boat.loose||(arena.physics.steps+i)%IDLE===0)moveBody(boat)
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
  // Only what stood on the list from the start comes back.
  if(!course)return arena.boats.splice(i,1)
  if(!course.rate)return berthAgain(arena,i,eye)
  // The course of a launch is only some 200 metres across.
  const offing=Math.min(OFFING,1.5*Math.max(course.ax,course.az))
  for(let k=1;k<6;k++){
    const boat=createBoat(i,clock+k*TAU/course.rate/6)
    follow(boat)
    if(eye&&boat.p.distanceToSquared(eye)<offing**2||inView(arena,boat.p,3))continue
    boat.pace=boat.v.length()
    enter(arena,i,boat)
    return
  }
  arena.boats[i].sunkAt+=2
}
function enter(arena,i,boat){
  settle(boat,arena.time)
  arena.boats[i]=boat
  arena.physics.attach(boat,true)
  if(!boat.course.rate)enlist(arena,boat)
}
// A vessel for a berth comes along the quay by itself. Its ropes stay ashore
// until it is there.
function berthAgain(arena,i,eye){
  const boat=createBoat(i,0),{course}=boat,wide=boat.s.x
  follow(boat)
  const taken=arena.boats.concat(arena.hulks).some(o=>o.p&&!o.gone&&!o.under&&
    (Math.hypot(o.p.x-course.x,o.p.z-course.z)<(o.s.x+wide)*.5||Math.hypot(o.p.x-boat.p.x,o.p.z-boat.p.z)<(o.s.x+wide)*.5+15))
  if(taken||eye&&boat.p.distanceToSquared(eye)<OFFING**2||inView(arena,boat.p,3)){
    arena.boats[i].sunkAt+=2
    return
  }
  boat.ashore=boat.parts
  boat.parts=boat.parts.filter(a=>!a.rope)
  boat.loose=true
  boat.pace=boat.v.length()
  enter(arena,i,boat)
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
  for(const boat of boats??none)if(!boat.broken&&!boat.under){
    visit(boat,a,b,c)
    if(boat.fittings)for(const o of boat.fittings)visit(o,a,b,c)
  }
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
