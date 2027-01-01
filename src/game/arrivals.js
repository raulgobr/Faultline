import {EDGE,PITCH,UP,quat,vec} from './common.js'
import {end as DECK_END,span as DECK} from './harbor.js'
import {JOINT,LANE,approach,course,directions,driving,lastStreet,streetTarget,survey} from './corridor.js'
import {Way} from './route-legs.js'
import {blockMissing,blockShut,edgeAt,edges,entering,gates,lookAtStreets,nodes,reachedAt,resetSearch,shutBlock,spread,
  startFrom,wayInto,wayTo} from './street-graph.js'
import {crossings,shoreAt} from './street-net.js'
import {ferryOver} from './landing-craft.js'
import {goneOut,turnOut} from './stations.js'
import {swiftness} from './transit.js'

// Land vehicles come into the city where a road leads into it: over one of the
// harbour bridges or the causeway in the north. They begin inside a tunnel on
// the far shore, see outer-roads.js, and never appear in a street. With no road
// left they come on a landing craft. On the new shores the first ones may come from
// a station around the corner, see stations.js.
//
// Speed with the siren on in m/s, and the sideways grip in m/s² that sets how
// fast each kind takes a bend.
const CALM=13,HASTE={patrol:31,ambulance:29,engine:25,truck:25,apc:26,tank:21}
const GRIP={patrol:6.6,ambulance:5.6,tank:5}
// Metres between two vehicles that wait in the tunnel, and places for them. No
// car may be next to one.
const QUEUE=13,PLACES=5,ALONGSIDE=8.5
// Bends begin behind the stop lines, past the bumpers of whoever waits there.
// To the right that leaves less room, even less into a lane.
const RADIUS=10.6,RIGHT=9,INTO_LANE=7.6
// Seconds and metres that it takes to turn round in a street.
const TURN=9,ABOUT=5
// Metres for a change from one line to another.
const EASE=26

// Land vehicles come from outside the city. They set off this many seconds
// before their star is due, and before a lost one would have been replaced. Out
// at the end of the world the last way in metres tells that it takes longer.
const HEADSTART=16,USUAL=1000,PACE=30,EARLIEST=40
export const headstart=({lastWay=0})=>Math.min(EARLIEST,HEADSTART+Math.max(0,lastWay-USUAL)/PACE)

const dirOf=(fx,fz)=>Math.abs(fx)>.5?fx>0?1:3:fz>0?0:2
const haste=u=>HASTE[u.kind]??24

// Where the next vehicle starts on this road, behind any that wait there.
function queueAt(arena,gate,u,places=PLACES){
  const {x:fx,z:fz}=directions[gate.dir]
  for(let back=0;back<places;back++){
    const x=gate.x-fx*back*QUEUE,z=gate.z-fz*back*QUEUE
    const close=(a,reach)=>Math.hypot(a.p.x-x,a.p.z-z)<reach
    if(!arena.response?.units.some(a=>a!==u&&!a.aboard&&close(a,QUEUE-1))&&
      !arena.cars.some(c=>close(c,ALONGSIDE)))return {x,z,fx,fz}
  }
  return null
}

// Straight on to a point. Whoever is beside its line changes over on the way,
// early to the middle of a street, late into the last lane.
function straight(way,x,z,short,late=false){
  const run=way.metresTo(x,z)-short,aside=way.asideOf(x,z)
  if(run<=.01)return run>-.6&&Math.abs(aside)<.3
  if(Math.abs(aside)<.02){
    way.ahead(run)
    return true
  }
  const ease=Math.min(run,EASE)
  if(ease<Math.abs(aside)*3.4)return false
  if(late)way.ahead(run-ease)
  way.ahead(ease,aside)
  if(!late)way.ahead(run-ease)
  return true
}

// The last street is planned in its own lane, where everybody else queues. So
// stay in the middle until there is just enough road left to pull in and stop.
const PULL_IN=17
function trim(tail){
  const {first,start,enter,exit,length,merge}=tail
  const cut=Math.max(0,exit?enter-1:length-merge-PULL_IN)
  return {...tail,start:{x:start.x+first.x*cut,z:start.z+first.z*cut},
    enter:exit?enter-cut:0,exit:exit?exit-cut:0,length:length-cut}
}
// The legs along a list of streets, each with a heading and the junction at
// its end. Sirens go down the middle, where the others make room. Without a
// tail the way leads out of the city, with no siren and in the lane all the way.
function pave(way,steps,tail){
  const track=tail?0:LANE
  for(let i=0;i+1<steps.length;i++){
    const f=directions[steps[i].dir],g=directions[steps[i+1].dir]
    if(f===g)continue
    const {x,z}=nodes[steps[i].to]
    // Too close behind the bend to change over: turn into the lane right away.
    const near=tail&&i+2===steps.length&&(tail.start.x-x)*g.x+(tail.start.z-z)*g.z<RADIUS+8
    const lane=near?LANE:track
    const cx=x-g.z*lane,cz=z+g.x*lane,side=Math.sign(g.z*f.x-g.x*f.z)
    const radius=Math.min(side<0?RADIUS:lane?INTO_LANE:RIGHT,way.metresTo(cx,cz)-.02)
    if(radius<5||!straight(way,f.x?cx:x-f.z*track,f.z?cz:z+f.x*track,radius))return false
    way.bend(side,radius)
  }
  if(tail)return straight(way,tail.start.x,tail.start.z,0,true)
  const {to,dir}=steps.at(-1),{x,z}=nodes[to],f=directions[dir]
  return straight(way,x-f.z*track,z+f.x*track,0)
}
const steps=list=>list.map(e=>edges[e])

// Stretches of the way that run over a deck, for the look at gaps ahead.
function decksOn(arena,legs){
  const list=[]
  for(const leg of legs)for(const bridge of arena.bridges??[]){
    const {axis,dir}=crossings[bridge.k]
    if(leg.radius||!axis!==(leg.fx===0))continue
    if(Math.abs(axis?leg.z-bridge.origin.z:leg.x-bridge.origin.x)>8)continue
    const at=axis?leg.x:leg.z,sign=axis?leg.fx:leg.fz
    const low=dir>0?EDGE:-DECK_END,start=((sign>0?low:low+DECK)-at)*sign
    const from=Math.max(0,start),to=Math.min(leg.length,start+DECK)
    if(to>from)list.push({bridge,from:leg.from+from,to:leg.from+to,seen:0,gap:Infinity})
  }
  return list
}

// The end of a way that leads out of the city.
function exit(way,u){
  const {x,z,fx,fz}=way.at,f={x:fx,z:fz},end={x:x+fx,z:z+fz}
  return {start:{x,z},end,goal:end,first:f,last:f,enter:0,exit:0,radius:0,merge:0,length:1,
    half:u.s.z*.5,width:u.s.x*.5}
}
function setOff(arena,u,{way,tail},target){
  const lead=way.length,[cruise,accel,brake]=driving[u.kind],out=!tail
  tail??=exit(way,u)
  const {first,start}=tail
  u.route={...tail,legs:way.legs,leg:0,lead,length:tail.length+lead,
    enter:tail.exit?tail.enter+lead:0,exit:tail.exit?tail.exit+lead:0,
    start:{x:start.x-first.x*lead,z:start.z-first.z*lead},
    target:{x:target.x,z:target.z},travel:0,cruise,accel,brake,cooldown:0,waiting:0,
    haste:out?CALM:haste(u),grip:GRIP[u.kind]??4.6,decks:decksOn(arena,way.legs),out}
  u.stopped=u.reversing=false
}

// Seconds until a vehicle can be at the start of a last street. `begun` lets
// the last street be the first one as well.
const arrival=(pace,begun)=>(p,first)=>{
  const edge=edgeAt(p.x,p.z,dirOf(first.x,first.z))
  return edge<0||blockMissing(edges[edge].block)?Infinity:entering(edge,pace,begun)+JOINT/pace
}
const lastEdge=tail=>edgeAt(tail.start.x,tail.start.z,dirOf(tail.first.x,tail.first.z))

// Does any road lead from outside to the shore of this target?
function connected(target,areas){
  const {left,right,top,bottom}=shoreAt(target.x,target.z,areas??[])
  return edges.some((edge,i)=>{
    const {x,z}=nodes[edge.from]
    return reachedAt(i)<Infinity&&x>=left*PITCH&&x<=right*PITCH&&z>=top*PITCH&&z<=bottom*PITCH
  })
}

// Put a unit on its way from outside the city. False when there is none now.
export function arrive(arena,u,target,sequence,fire=null,patient=false){
  if(!arena.bridges?.length)return approach(arena,u,target,sequence,fire,patient)
  target=streetTarget(target,arena.areas)
  lookAtStreets(arena,survey(arena).list,u)
  resetSearch()
  const pace=haste(u),starts=new Map()
  let held=false
  gates.forEach((gate,i)=>{
    if(blockShut(edges[gate.edge].block))return
    const at=queueAt(arena,gate,u)
    if(!at){held=true;return}
    starts.set(gate.edge,at)
    // Spread a wave over the roads that take about the same time.
    startFrom(gate.edge,(sequence+i)%3*1.3)
  })
  turnOut(arena,u,target,(place,seconds)=>{
    const at=!blockShut(edges[place.edge].block)&&queueAt(arena,place,u,1)
    if(!at)return
    starts.set(place.edge,{...at,station:place.station})
    startFrom(place.edge,seconds-place.driven/pace)
  })
  spread(pace)
  const street=starts.size?lastStreet(arena,u,target,sequence,fire,arrival(pace)):null
  if(street){
    const list=wayInto(lastEdge(street),pace),tail=trim(street)
    const at=starts.get(list[0]),way=new Way(at.x,at.z,at.fx,at.fz)
    if(pave(way,steps(list),tail)){
      setOff(arena,u,{way,tail},target)
      if(at.station)goneOut(arena,at.station,u.kind)
      else arena.lastWay=way.length
      u.p=vec(at.x,u.s.y*.5+.077,at.z)
      u.q=quat().setFromAxisAngle(UP,Math.atan2(-at.fx,-at.fz))
      // Far from the player it has gathered speed in the dark.
      u.speed=pace*(.8+1.2*(swiftness(arena,u)-1))
      u.v=vec(at.fx*u.speed,0,at.fz*u.speed)
      return true
    }
  }
  // No landing craft for a repair van: where no road leads, nobody mends anything.
  return held||u.kind==='works'||connected(target,arena.areas)?false:ferryOver(arena,u,target)
}

// A way for a unit that is in the streets already, on along its own street or
// back after a turn in three moves. Without a target it leads out of the city.
// `stuck` says that something right in front of it is in the way.
function wayFrom(arena,u,target,onward,stuck){
  const {x:qx,y:qy,z:qz,w:qw}=u.q,fx=-2*(qx*qz+qw*qy),fz=2*(qx*qx+qy*qy)-1
  const {x,z}=u.p,dir=dirOf(fx,fz),f=directions[dir],ahead=edgeAt(x,z,dir)
  if(ahead<0||fx*f.x+fz*f.z<.97)return null
  const {twin,to,length}=edges[ahead],left=(nodes[to].x-x)*f.x+(nodes[to].z-z)*f.z,pace=haste(u)
  // Too close to a corner to turn there, a vehicle goes straight on.
  const begin=(edge,left,seconds,brake,force)=>{
    const {length,to,dir}=edges[edge]
    if(left>RADIUS+3+brake)startFrom(edge,seconds+(left-length)/pace,force)
    else startFrom(nodes[to].out[dir],seconds+left/pace)
  }
  resetSearch()
  if(onward)begin(ahead,left,0,u.speed**2/(2*driving[u.kind][2]),false)
  begin(twin,length-left,TURN,0,true)
  spread(pace)
  let tail=null,list
  if(target){
    const street=lastStreet(arena,u,target,u.order??0,null,arrival(pace))
    if(!street)return null
    list=wayInto(lastEdge(street),pace)
    tail=trim(street)
  }else{
    const out=gates.map(g=>edges[g.edge].twin).reduce((a,b)=>reachedAt(b)<reachedAt(a)?b:a)
    if(reachedAt(out)===Infinity)return null
    list=wayTo(out)
  }
  const way=new Way(x,z,f.x,f.z)
  if(!list.length)return null
  if(edges[list[0]].dir!==dir)way.turnRound(way.asideOf(nodes[to].x,nodes[to].z)<0?-1:1,ABOUT,stuck)
  return pave(way,steps(list),tail)?{way,tail}:null
}

// The street ahead counts as shut from here to the obstacle. False when that
// is the street in which the vehicle stands: then it can only turn round.
function shutAhead(u){
  const r=u.route,here=edgeAt(u.p.x,u.p.z,dirOf(-2*u.q.y*u.q.w,2*u.q.y*u.q.y-1))
  const p=course(r,Math.min(r.length,r.travel+r.half+9)),there=edgeAt(p.x,p.z,dirOf(p.fx,p.fz))
  if(there<0)return false
  shutBlock(edges[there].block)
  return here>=0&&edges[there].block!==edges[here].block
}

// Blocked, cut off, or the target has moved on.
export function seekAnotherWay(arena,u,target=u.route.target,stuck=true){
  const r=u.route
  target=streetTarget(target,arena.areas)
  lookAtStreets(arena,survey(arena).list,u)
  const found=wayFrom(arena,u,target,!stuck||shutAhead(u),stuck)
  if(!found)return false
  const {travel}=r
  setOff(arena,u,found,target)
  u.route.detours=(r.detours||0)+(stuck?1:0)
  u.route.covered=(r.covered||0)+travel
  return true
}

// Out of the city over a bridge, with the crew aboard.
export function homeward(arena,u,stuck=false){
  // Whatever lies loose in the street drives nowhere any more, see driveUnit().
  if(u.dislodged||!arena.bridges?.length)return false
  lookAtStreets(arena,survey(arena).list,u)
  const found=wayFrom(arena,u,null,!stuck||shutAhead(u),stuck)
  if(!found)return false
  setOff(arena,u,found,u.p)
  return true
}

// The ramp of a landing craft is down: from there up to the street and on to
// the target. The craft sets the height until all wheels are on the street.
const ONTO_STREET=6
export function ashore(arena,u,slip,target){
  const {x,z,dx,dz}=slip,dir=dirOf(dx,dz),pace=haste(u)
  const to=nodes.findIndex(n=>Math.abs((n.x-x)*dz-(n.z-z)*dx)<4&&(n.x-x)*dx+(n.z-z)*dz>0&&Math.hypot(n.x-x,n.z-z)<PITCH*.6)
  if(to<0)return false
  target=streetTarget(target,arena.areas)
  lookAtStreets(arena,survey(arena).list,u)
  resetSearch()
  nodes[to].out.forEach((edge,d)=>{
    if(d!==(dir+2)%4)startFrom(edge,d===dir?0:2)
  })
  spread(pace)
  const street=lastStreet(arena,u,target,u.order??0,null,arrival(pace,true))
  if(!street)return false
  const way=new Way(u.p.x,u.p.z,dx,dz),ramp=way.metresTo(x,z)+ONTO_STREET+u.s.z*.5,tail=trim(street)
  if(!pave(way,[{dir,to},...steps(wayInto(lastEdge(street),pace,true))],tail))return false
  setOff(arena,u,{way,tail},target)
  u.route.ramp=ramp
  return true
}
