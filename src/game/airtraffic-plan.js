import {HOLD,RUNWAYS,SIZES,STANDS} from './airfield-plan.js'
import {FLEETS,TYPES} from './airliner-types.js'
import {follow,makePath} from './airtraffic-path.js'

// Who may stand where, and the ways of the aeroplanes over the field, drawn from the
// plan of the airport. Everybody lands and starts to the east. The taxiway in front of
// the piers is a one-way street to the west, so nobody ever meets another one head-on:
// from the runway up one of the eastern crossings, along taxiway A, into the lane of
// the stand, and later on along A to the western end of the runway.
const [NORTH,SOUTH]=RUNWAYS
export const A=952
export const START=-920,EXITS=[200,560,920]
// Lanes that end between the buildings. One aeroplane at a time may move in each.
// `into` is where one leaves taxiway A for it, `out` where one comes back.
export const ALLEYS={
  P1:{id:'P1',x:362,into:362,out:362},P2:{id:'P2',x:610,into:610,out:610},P3:{id:'P3',x:870,into:870,out:870},
  N:{id:'N',z:740,into:290,out:-200},F:{id:'F',z:826,into:-340,out:-700}
}
export const standOf=id=>STANDS.find(a=>a.id===id)
const LARGE=40           // metres of span from which on wide curves are needed

// Metres that the plan leaves a little more for than the types need.
export function fits(type,stand){
  const t=TYPES[type],[long,span]=SIZES[stand.size]
  if(t.long>long+1||t.span>span+1)return false
  if(!!t.cargo!==!!stand.cargo)return stand.size==='heavy'&&type==='heavy'
  // A business jet at the bridge of a large pier would look lost.
  return !stand.pier||type!=='bizjet'&&(t.long>22||stand.size==='narrow')
}
// How likely each type is on a stand of that size.
const LIKELY={wide:{wide:6,narrow:3,freighter:9},narrow:{narrow:6,regional:3},regional:{regional:3,bizjet:4},heavy:{heavy:8,freighter:1}}
export function typesFor(stand){
  const list=[]
  for(const [type,n] of Object.entries(LIKELY[stand.size]))if(fits(type,stand))for(let i=0;i<n;i++)list.push(type)
  return list
}
export const airlinesOf=type=>Object.keys(FLEETS).filter(id=>FLEETS[id].includes(type))

// How each type moves. Speeds in m/s: `land` over the threshold, `lift` where the nose
// goes up, `climb` in the first minutes. `run` and `stop` are how it gains and loses
// speed on the runway, `exit` the first crossing that it can take after landing.
const PACE={
  bizjet:{land:60,lift:58,climb:88,run:3.3,stop:2.3,exit:200,turns:14},
  regional:{land:55,lift:54,climb:76,run:2.5,stop:2.2,exit:200,turns:15},
  narrow:{land:69,lift:71,climb:88,run:2.5,stop:2.25,exit:560,turns:24},
  wide:{land:72,lift:76,climb:92,run:2.3,stop:2.05,exit:920,turns:34},
  heavy:{land:74,lift:78,climb:92,run:2.15,stop:2,exit:920,turns:36},
  freighter:{land:72,lift:77,climb:92,run:2.2,stop:2,exit:920,turns:34}
}
export const paceOf=type=>PACE[type]

// ---- landing ----
export const GLIDE=Math.tan(3*Math.PI/180),TOUCH=-600,FAR=3300
const FLARE=430,SINK=.008
// Height of the wheels, `d` metres before they touch the runway.
export function glide(d){
  if(d<=0)return 0
  return d<FLARE?SINK*d+(GLIDE-SINK)*d*d/(2*FLARE):SINK*FLARE+(GLIDE-SINK)*FLARE*.5+GLIDE*(d-FLARE)
}
// What is still to come on the ground of the way to a stand, after the crossing `exit`.
function toStand(stand,alley,exit,t,turn){
  const list=[{x:exit,z:A,t:turn}]
  if(alley.x!==undefined)list.push({x:alley.x,z:A,t:turn},{x:alley.x,z:stand.z,t:Math.min(turn,Math.abs(stand.x-alley.x)-t.long*.25)})
  // The last stand of the old terminal lies right beside the way in.
  else if(alley.id==='N'&&stand.x>200)list.push({x:alley.into,z:A,t:turn},{x:alley.into,z:812,t:40},{x:stand.x,z:716,t:40})
  else list.push({x:alley.into,z:A,t:turn},{x:alley.into,z:alley.z,t:turn},{x:stand.x,z:alley.z,t:turn})
  list.push({x:stand.x,z:stand.z})
  return list
}
// Metres from the middle of a taxiway at which noses wait: the widest wings pass there.
const CLEAR=42
const bend=t=>t.span>LARGE?38:t.span>25?30:22
// The whole way of an arrival, out of the haze to its stand, as metres along one path:
//   touch        the wheels meet the runway
//   free, clear  its tail has left the runway, and the strip around it
//   zero         on the crossing, metres along the way plus z
//   gates        where it has to wait until it may go on: {s,kind}
//   join, leave  the stretch on taxiway A, off is where nothing of it is left there
// `from` is where it is at the moment, for one that goes round.
export function arrivalPath(type,stand,exit,runway=SOUTH,from=null){
  const t=TYPES[type],alley=ALLEYS[stand.lane],turn=bend(t),half=t.long*.5
  const first=from??[{x:START-FAR,z:runway.z}],k=first.length
  const path=makePath([...first,{x:exit,z:runway.z,t:turn+6},...toStand(stand,alley,exit,t,turn)])
  const out=path.marks[k],onto=path.marks[k+1],off=path.marks[k+2],straight=runway.z-out.t
  // Metres along the way where its middle is at `z` on the crossing.
  const at=z=>out.to+straight-z
  path.runway=runway
  path.zero=out.to+straight
  path.touch=out.from-(exit-out.t-TOUCH)
  path.vacate=out.from
  path.clear=at(runway.z-HOLD-half)
  path.free=at(runway.z-32-half)
  path.join=onto.to
  path.joins=exit
  path.turn=onto.t
  path.exit=exit
  path.dock=true
  path.leave=off.from
  path.leaves=alley.into
  path.off=off.to+half+t.span*.3
  const wait=path.leave-half-40,across=runway===SOUTH?at(NORTH.z+HOLD+3+half):at(A+CLEAR+half)
  path.gates=[{s:wait<path.join?across:wait,kind:'alley'},{s:across,kind:runway===SOUTH?'cross':'merge'}].sort((a,b)=>a.s-b.s)
  return path
}

// ---- departure ----
// How far the tug leaves it beside the middle of the lane, so that its tail stays away
// from whoever is parked on the other side.
function aside(t,stand,alley){
  if(t.span<=LARGE)return 0
  return alley.id==='P2'?9:alley.id==='P3'?18:0
}
const AWAY=[[[2250,-900,950],[2500,-3400]],[[2500,900,900],[3300,3900]],[[4600,0]]]
// From the place where the tug lets go, along A and down the runway into the haze.
//   push   metres that the tug pushes it back
//   line   it stands on the runway, ready to go
export function departurePath(type,stand,runway=NORTH,way=0){
  const t=TYPES[type],alley=ALLEYS[stand.lane],half=t.long*.5,turn=bend(t),tight=t.span>LARGE?18:t.span>25?16:12,list=[]
  let push=0,out=alley.out
  if(alley.x!==undefined){
    const side=Math.sign(stand.x-alley.x),shift=aside(t,stand,alley),x=alley.x+side*shift
    push=Math.abs(stand.x-x)+tight
    list.push({x:x-side*tight,z:stand.z},{x,z:stand.z,t:tight})
    if(shift)list.push({x:alley.x,z:Math.min(stand.z+85,A-45),t:40})
  }else{
    if(alley.id==='N'&&stand.x>200)out=60
    push=alley.z+tight-stand.z
    list.push({x:stand.x,z:alley.z+tight},{x:stand.x,z:alley.z,t:tight},{x:out,z:alley.z,t:Math.min(turn,Math.abs(stand.x-out)-tight)})
  }
  const k=list.length
  list.push({x:out,z:A,t:turn},{x:START,z:A,t:turn},{x:START,z:runway.z,t:44},...AWAY[way%AWAY.length].map(([x,dz,r])=>({x,z:runway.z+(r?0:dz),t:r??0,air:true})))
  if(AWAY[way%AWAY.length].length>1){
    const [[x,dz,r],[x2,dz2]]=AWAY[way%AWAY.length]
    list.splice(-2,2,{x,z:runway.z,t:r,air:true},{x:x2,z:runway.z+dz2,air:true})
  }
  const path=makePath(list),onto=path.marks[k],last=path.marks[k+1],line=path.marks[k+2]
  const at=z=>last.to+z-A-last.t
  path.runway=runway
  path.push=push
  path.join=onto.to
  path.joins=out
  path.turn=onto.t
  path.leave=last.from
  path.leaves=START
  path.off=at(runway.z-HOLD)+half
  path.line=line.to+4
  path.gates=[{s:onto.from-half-Math.max(14,CLEAR-turn),kind:'merge'},{s:at(NORTH.z-HOLD-3-half),kind:runway===NORTH?'line':'cross'}]
  if(runway===SOUTH)path.gates.push({s:at(SOUTH.z-HOLD-3-half),kind:'line'})
  return path
}
// Once round over the water and back onto the final approach.
export function roundPath(type,stand,exit,runway,x,z=runway.z){
  return arrivalPath(type,stand,exit,runway,[{x,z},{x:Math.max(x+900,2100),z,t:560,air:true},{x:Math.max(x+900,2100),z:2560,t:560,air:true},
    {x:-3500,z:2560,t:560,air:true},{x:-3500,z:runway.z,t:560,air:true}])
}
// Away from here, to another airport.
export function awayPath(x,z,yaw){
  const dx=-Math.sin(yaw),dz=-Math.cos(yaw)
  const path=makePath([{x,z},{x:x+dx*1300,z:z+dz*1300,t:800,air:true},{x:x+dx*1500,z:z+dz*1300+5200,air:true}])
  path.gates=[]
  return path
}
// Metres along the way of a departure or an arrival where it is on taxiway A, `x` metres
// from the middle of the field.
const spot={k:0}
export function onTaxiway(path,x){
  spot.k=0
  return path.leave-(x-follow(path,path.leave,spot).x)
}
// Whoever gives up his run goes round over A to the line again. He needs no stand for it,
// only the ways of these two.
export const BACK=STANDS.find(a=>a.lane==='F'),AGAIN=STANDS.find(a=>a.lane==='P3')
