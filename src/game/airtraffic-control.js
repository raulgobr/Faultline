import {HOLD,RUNWAYS} from './airfield-plan.js'
import {TYPES} from './airliner-types.js'
import {ALLEYS,EXITS,TOUCH,paceOf,roundPath,awayPath} from './airtraffic-plan.js'

// The tower: who may go on, and who has to wait. Each runway belongs to one aeroplane
// at a time, or to those that cross it. Each lane between the piers belongs to the one
// that comes or goes there. On taxiway A everybody keeps his distance.
const GAP=14             // metres that stay free between two of them
const BEHIND=-690                       // metres along the runway
const DECIDE=520         // metres before the touchdown at which a pilot wants to see a free runway
const SETTLED=3.5        // seconds on the line before the engines are run up
const NEAR=62            // metres to a hole or a wreck that nobody crosses
const PATIENCE=45        // seconds that one waits for that
const WALK=14            // m/s, the speed of a taxiing aeroplane
const half=plane=>TYPES[plane.type].long*.5
const wide=plane=>Math.max(TYPES[plane.type].long,TYPES[plane.type].span)*.5

export function makeStrips(){
  return RUNWAYS.map(r=>({runway:r,id:r.id,z:r.z,blocks:[],across:new Set(),free:true}))
}
export const stripOf=(t,runway)=>t.strips.find(a=>a.runway===runway)
export const makeAlleys=()=>Object.fromEntries(Object.keys(ALLEYS).map(id=>[id,{id,plane:null}]))

// ---- taxiway A, as one line with metres that grow to the west ----
function along(plane){
  const {path,s}=plane
  return -(s<path.join?path.joins:s>path.leave?path.leaves:plane.p.x)
}
const braking=plane=>Math.min(plane.v*plane.v/1.5+plane.v*.8,Math.max(0,plane.stop-plane.s))
// May it turn into A at `x`? Nobody comes from behind, and it fits in before the next.
function mayJoin(t,plane,x){
  const a=-x
  for(const o of t.planes){
    if(o===plane||!o.on)continue
    const b=along(o)
    if(b<=a+1){
      if(a-wide(plane)-GAP-b-half(o)<braking(o))return false
    }else if(b-wide(o)-GAP<a+2*half(plane)+22)return false
  }
  return true
}
// How far it may roll until it reaches the tail of the one in front of it.
function behind(t,plane){
  const {path}=plane,a=along(plane)
  let stop=Infinity
  for(const o of t.planes){
    if(o===plane||!o.on)continue
    const b=along(o)
    if(b<a||b===a&&(o.joined>plane.joined||o.joined===plane.joined&&o.id>plane.id))continue
    stop=Math.min(stop,path.join+b-wide(o)-half(plane)-GAP+path.joins-path.turn)
  }
  return stop
}

// On a crossing: the tail of the one that left the runway before it.
const reached=({path,s,p})=>s>path.vacate+30?p.z:path.runway.z
function queued(t,plane){
  const {path}=plane,own=reached(plane)
  let stop=Infinity
  for(const o of t.planes){
    if(o===plane||o.state!=='taxi'||o.path.exit!==path.exit||o.s>o.path.join)continue
    const z=reached(o),first=o.path.runway===path.runway?o.path.vacate-o.s<=path.vacate-plane.s&&z<plane.p.z+1&&o.since>=plane.since:z<own
    if(first)stop=Math.min(stop,path.zero-z-half(o)-half(plane)-GAP)
  }
  return Math.max(stop,path.vacate-half(plane)-60)
}

// ---- the runways ----
const low=plane=>plane.h<30
function mayCross(t,strip,plane,x){
  if(strip.blocks.some(b=>Math.abs(b-x)<NEAR))return false
  for(const o of t.planes){
    if(o===plane||o.path?.runway!==strip.runway)continue
    const {state}=o
    if(state==='approach'||state==='around'){if(o.path.touch-o.s<1900)return false}
    // One that has given up its run comes slowly, or stands in front of what lies there.
    else if(o.aborted&&state==='landed'&&o.v<16){if(o.p.x<x+70&&o.p.x>x-320)return false}
    else if(state==='landed'||state==='halt'||state==='takeoff'){if(o.p.x<x+70)return false}
    else if(state==='climb'&&low(o)&&o.p.x<x+70)return false
    // Somebody may stand at the beginning of the runway while others cross at its end.
    else if(x<-700&&(state==='lineup'||state==='taxiout'&&o!==plane&&o.next>=o.path.gates.length))return false
    // It is still on the runway, or waits on the same crossing on the other side of it.
    else if(state==='taxi'&&o.s<(o.path.exit===x?o.path.join:o.path.free))return false
  }
  return true
}
function mayLine(t,strip,plane){
  if(strip.blocks.length||t.closed&&t.closed!=='reactor')return false
  for(const o of t.planes){
    if(o===plane||o.path?.runway!==strip.runway)continue
    const {state}=o
    if(state==='taxiout'&&o.next>=o.path.gates.length)return false
    // The next one lines up as soon as the one in front has begun its run.
    if(state==='lineup'||state==='landed'||state==='halt'||state==='takeoff'&&o.p.x<BEHIND)return false
    if((state==='approach'||state==='around')&&o.path.touch-o.s<5200)return false
    if(state==='taxi'&&o.s<o.path.free)return false
  }
  return true
}
// Nobody is on the strip on which it is about to land.
export function isFree(t,strip,plane){
  if(strip.blocks.length||strip.across.size)return false
  for(const o of t.planes){
    if(o===plane||o.path?.runway!==strip.runway)continue
    if(o.state==='landed'||o.state==='lineup'||o.state==='takeoff'||o.state==='halt'||o.state==='taxi'&&o.s<o.path.free||o.state==='taxiout'&&o.next>=o.path.gates.length)return false
    if(o.state==='approach'&&o.s-o.path.touch>plane.s-plane.path.touch)return false
  }
  return true
}

// Seconds until somebody has left the lane that he has taken.
function takes(o){
  const {path,state}=o
  // A wreck has no way. It lies there until the lorries come.
  if(!path)return Infinity
  if(state==='pushback')return (path.push-o.pushed)/2+15+path.join/5
  if(state==='starting')return 12-o.since+path.join/5
  return Math.max(0,(state==='taxiout'?path.join:path.long)-o.s)/6
}
// It is better to wait on the crossing than on taxiway A in front of a lane that is
// taken, unless somebody wants to leave the runway behind it.
function tooEarly(t,plane){
  if(plane.aborted)return false
  const {plane:other}=t.alleys[plane.stand.lane]
  if(!other||other===plane||plane.waits&&t.time-plane.waits>PATIENCE&&!other.lost)return false
  return takes(other)>(plane.path.leave-plane.s)/11
}

function open(t,plane,gate){
  const {path}=plane
  if(gate.kind==='alley'){
    const alley=t.alleys[plane.stand.lane]
    if(alley.plane&&alley.plane!==plane)return false
    alley.plane=plane
    return true
  }
  if(gate.kind==='merge'){
    if(!mayJoin(t,plane,path.joins))return false
    join(t,plane)
    return true
  }
  if(gate.kind==='cross'){
    const north=t.strips[0],arriving=plane.state!=='taxiout',x=arriving?path.joins:path.leaves
    plane.across=north
    if(!mayCross(t,north,plane,x)||arriving&&(!mayJoin(t,plane,x)||tooEarly(t,plane)))return false
    north.across.add(plane)
    if(arriving)join(t,plane)
    return true
  }
  const strip=stripOf(t,path.runway)
  return mayLine(t,strip,plane)
}
function join(t,plane){
  plane.on=true
  plane.joined=t.time
}

// The metres along its way up to which each of them may roll. The first gate that is
// shut counts, and the tail of the next one.
export function clearance(t,plane){
  const {path,state}=plane
  let stop=Infinity
  while(plane.next<path.gates.length){
    const gate=path.gates[plane.next],way=gate.s-plane.s
    // A gate is asked in time to roll through it without braking, not before.
    if(way>Math.max(30,Math.min(plane.v,WALK)**2/1.5+12)){stop=gate.s;break}
    if(!open(t,plane,gate)){
      stop=gate.s
      plane.gate=gate.kind
      if(plane.v<.2&&!plane.waits)plane.waits=t.time
      break
    }
    plane.next++
    plane.waits=0
    plane.gate=null
  }
  if(plane.on&&state!=='takeoff'&&state!=='climb'){
    stop=Math.min(stop,behind(t,plane))
    if(plane.s>path.off)plane.on=false
  }
  if(plane.path.zero!==undefined&&plane.s<path.join&&plane.s>path.vacate-400)stop=Math.min(stop,queued(t,plane))
  const {lookout}=t
  if(lookout)stop=Math.min(stop,lookout(plane))
  plane.stop=stop
  return stop
}
// Gives back what lies behind it.
export function release(t,plane){
  const {path,state}=plane
  for(const strip of t.strips)if(strip.across.has(plane)){
    const beyond=state==='taxiout'?plane.p.z>strip.z+HOLD+half(plane):plane.p.z<strip.z-HOLD+half(plane)*.4
    if(beyond||plane.gone)strip.across.delete(plane)
  }
  if(!plane.stand)return
  const alley=t.alleys[plane.stand.lane]
  if(alley.plane!==plane||state!=='taxiout')return
  // The lane of the old terminal goes on to the west: whoever has passed its stands is
  // out of the way.
  if(plane.s>path.join+half(plane)+8||alley.id==='N'&&plane.p.x<-45-half(plane)*.3)alley.plane=null
}

// ---- which way, and what if it does not go ----
export function exitFor(t,type,stand,past=TOUCH){
  const least=paceOf(type).exit,{into}=ALLEYS[stand.lane],crowd=x=>t.planes.filter(o=>o.path?.exit===x&&(o.state==='approach'||o.state==='landed'||o.state==='taxi'&&o.s<o.path.join)).length
  const list=EXITS.filter(x=>x>=least&&x>into&&x>past+60&&!t.shut.has(x))
  return list.sort((a,b)=>crowd(a)-crowd(b)||a-b)[0]??EXITS.at(-1)
}
export function readyToLand(t,plane){
  const {path}=plane
  if(plane.cleared||path.touch-plane.s>DECIDE)return true
  if((!t.closed||t.closed==='airspace'||t.closed==='reactor')&&isFree(t,stripOf(t,path.runway),plane)){plane.cleared=true;return true}
  return false
}
export function mayStart(t,plane){
  const strip=stripOf(t,plane.path.runway)
  if(plane.since<SETTLED||strip.blocks.length||strip.across.size||t.closed&&t.closed!=='reactor')return false
  return !t.planes.some(o=>o!==plane&&o.path?.runway===strip.runway&&(o.state==='takeoff'||o.state==='climb'&&o.p.x<900&&o.h<60||o.state==='landed'||o.state==='halt'))
}
export function goRound(t,plane){
  const {type,stand}=plane,exit=exitFor(t,type,stand)
  plane.path=roundPath(type,stand,exit,t.lands(),plane.p.x,plane.p.z)
  Object.assign(plane,{state:'around',s:0,k:0,next:0,since:0,cleared:false,climbing:true,tries:(plane.tries??0)+1})
}
export function leave(t,plane){
  const free=plane.stand&&t.stands.get(plane.stand.id)
  if(free?.plane===plane)Object.assign(free,{plane:null,state:'free',since:t.time})
  const {x,y,z,w}=plane.q
  plane.path=awayPath(plane.p.x,plane.p.z,Math.atan2(2*(y*w+x*z),1-2*(x*x+y*y)))
  Object.assign(plane,{state:'leaving',stand:null,s:0,k:0,next:0,since:0,climbing:true})
}
