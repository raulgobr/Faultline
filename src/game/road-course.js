import {clamp,EDGE,PITCH,SIDE,UP,vec} from './common.js'
import {northGrid} from './world.js'
import {end} from './harbor.js'
import {LiveGrid,SLACK,tileKey} from './crowd-grid.js'
import {isTruck} from './automotive-parts.js'
import {civilNet,crossings,deckAhead,isOpen,junctionAt,lineOf,nextNode,streetAt} from './street-net.js'
export {streetAt,streetCount,streetsTotal} from './street-net.js'

export const laneOffset=1.82
export const spanPace=.57
export const laneIndex=(street,sign)=>street*2+Number(sign>0)
const quay=-SIDE*PITCH,arrival=northGrid.bottom*PITCH
// The streets for a driver whom nobody has told more: the island, Northbank and
// the bridge between them.
const oldNet=civilNet({expanded:true,bridges:[{k:0}]})
// The middle of the lane of a car, and the way from there to its right.
export const laneCentre=car=>lineOf(car.street)*PITCH+(car.axis?1:-1)*car.sign*laneOffset

// Metres that a driver looks ahead at the most. The tiles that crossingRoom() and
// nearbyCutouts() go through grow with the square of it, and with that of the speed.
const SIGHT=240
// Share the circular road cutouts between approach planning and traffic.
// The street index uses bounds, the last braking probe uses the actual rim.
const records=new WeakMap(),empty=[]
export function roadCutouts(field){
  if(!field?.list?.length)return empty
  const cached=records.get(field)
  if(cached&&cached.revision===field.revision&&cached.list.length===field.list.length)return cached.list
  const list=[],bins=new Map()
  let max=0
  for(const p of field.list){
    const r=p.radius,key=Math.floor(p.x/PITCH)*64+Math.floor(p.z/PITCH)
    const h={p,a:{kind:'crater'},radius:r,rx:r,rz:r,x:r,z:r,bottom:0}
    max=Math.max(max,r)
    list.push(h)
    let bin=bins.get(key)
    if(!bin)bins.set(key,bin=[])
    bin.push(h)
  }
  records.set(field,{list,bins,max,revision:field.revision})
  return list
}

export function nearbyCutouts(field,p,reach,into){
  if(!roadCutouts(field).length)return
  const {bins,max}=records.get(field),r=Math.min(SIGHT,reach)+max
  const left=Math.floor((p.x-r)/PITCH),right=Math.floor((p.x+r)/PITCH)
  const top=Math.floor((p.z-r)/PITCH),bottom=Math.floor((p.z+r)/PITCH)
  for(let i=left;i<=right;i++)for(let j=top;j<=bottom;j++){
    const bin=bins.get(i*64+j)
    if(bin)for(const h of bin)if(Math.abs(h.p.x-p.x)<reach+h.x&&Math.abs(h.p.z-p.z)<reach+h.z)into.push(h)
  }
}

// Half the width and depth of a body on the road, including any tilt.
// Both moving drivers and new arrivals need the same clearance.
export function roadBounds(out,s,{x,y,z,w}){
  out.rx=Math.abs(.5-y*y-z*z)*s.x+Math.abs(x*y-z*w)*s.y+Math.abs(x*z+y*w)*s.z
  out.rz=Math.abs(x*z-y*w)*s.x+Math.abs(y*z+x*w)*s.y+Math.abs(.5-x*x-y*y)*s.z
}

// Center checks miss the leading axle of a bus or an engine parked
// across the lip. Match the wheelbase and sample both sides of the track.
export function axleLost(field,u){
  if(!field?.list?.length)return false
  const {p,q,s}=u
  const fx=-2*(q.x*q.z+q.y*q.w),fz=2*(q.x*q.x+q.y*q.y)-1
  const span=s.z*(isTruck(u)?.36:.31),track=s.x*.425
  const low=field.heightAt(p.x,p.z)
  if(low!=null&&Math.abs(low)>.16)return true
  for(let i=-1;i<=1;i+=2)for(let j=-1;j<=1;j+=2){
    const h=field.heightAt(p.x+i*span*fx-j*track*fz,p.z+i*span*fz+j*track*fx)
    if(h!=null&&Math.abs(h)>.16)return true
  }
  return false
}

// Heavy rubble and abandoned cars shut a lane for good, a disaster area for
// a while. Drivers hear about both in time to choose another street.
function laneShut(grid,street,key,across,from,to,lane,margin){
  if(grid.alarm.closed(key==='x'?1:0,lane,from,to))return true
  const low=Math.min(from,to),high=Math.max(from,to)
  for(const h of grid.streets[street]){
    const along=h.p[key]
    if(h.radius||h.owner&&!h.owner.abandoned||h.bottom>1.6||Math.max(h.rx,h.rz)<.5||along<low||along>high)continue
    // Past a car that is stuck across the road there may be just enough room.
    if(h.resting!==false&&Math.abs(h.p[across]-lane)<margin-(h.owner?.3:0)+(key==='x'?h.rz:h.rx))return true
  }
  for(const other of grid.lanes[laneIndex(street,to<from?-1:1)]){
    if(other.abandoned&&other.p[key]>low&&other.p[key]<high)return true
  }
  return false
}

function laneCut(grid,street,key,across,from,to,lane,margin){
  if(grid?.alarm&&laneShut(grid,street,key,across,from,to,lane,margin))return true
  if(!grid?.cutouts?.length)return false
  for(const h of grid.streets[street]){
    if(!h.radius)continue
    const along=h.p[key]-clamp(h.p[key],Math.min(from,to),Math.max(from,to))
    const side=h.p[across]-lane
    if(along*along+side*side<(h.radius+margin)**2)return true
  }
  return false
}

export const yawOf=({axis,sign})=>axis?-sign*Math.PI/2:sign>0?Math.PI:0

// Where the next street crosses or this one ends, in the direction of travel.
export const nextJunction=(car,pos)=>car.sign*PITCH*nextNode(car.axis,lineOf(car.street),pos*car.sign,car.sign)

// --- on a bridge ----------------------------------------------------------------
//
// `d` is always the distance along the road from the middle of the island. The
// deck begins at EDGE and ends at `end`, on every side.
const probe=vec()
const outward=car=>crossings[car.bridge.k].dir
function surface(bridge,car,at){
  const d=at*crossings[bridge.k].dir
  if(d<EDGE||d>end)return 0
  return bridge.surfaceAt(car.axis?probe.set(at,0,car.p.z):probe.set(car.p.x,0,at),.77)
}
// Is this car on the road of its bridge, wherever along it?
export function onBridgeRoad(car){
  if(!car.bridge)return false
  const {axis,line}=crossings[car.bridge.k]
  return car.axis===axis&&Math.abs((axis?car.p.z:car.p.x)-line*PITCH)<=6.6
}

// On the approaches two lanes zip into one. Keep the longitudinal order
// of the stream, so a car always owns its space in the receiving lane.
// The tapers finish before either driver has to choose the next turn.
// The outer lanes of the span swing out behind its ends.
const flare=2.96,swing=32
const swingAt=d=>clamp(Math.min(d-EDGE,end-d)/swing,0,1)
const outsideLane=d=>{
  const t=swingAt(d)
  return laneOffset+flare*t*t*(3-2*t)
}
// Metres from the middle of the road to the outer lane, where this car is.
export const laneOutside=car=>outsideLane(Math.abs(car.axis?car.p.x:car.p.z))
export function bridgeLane(car){
  const {axis,sign}=car,at=axis?car.p.x:car.p.z,out=outward(car),d=at*out
  const onSpan=d>=EDGE&&d<=end
  if(onSpan||car.span){
    car.span=onSpan
    car.outside??=car.serial%2===0
    car.ramp=0
    if(car.outside){
      const t=swingAt(d),lane=outsideLane(d),aside=laneOffset+(car.sway||0),right=axis?1:-1
      // Someone who made room for a siren there stays out until the lane does.
      car.p[axis?'z':'x']=lineOf(car.street)*PITCH+right*sign*Math.max(lane,aside)
      if(lane>=aside)car.ramp=right*out*flare*6*t*(1-t)*(d<(EDGE+end)*.5?1:-1)/swing
      car.q.setFromAxisAngle(UP,axis?Math.atan2(-sign,-car.ramp):Math.atan2(-car.ramp,-sign))
    }
  }
  return onSpan
}

// Drivers ease off on the last straight before merging into the slower
// bridge stream. Preserve their free-flow cruise speed on the far shore.
export function bridgeSpeed(car,cruise){
  if(car.span)return cruise*spanPace
  const out=outward(car),d=out*(car.axis?car.p.x:car.p.z),approach=car.sign===out?EDGE-d:d-end
  if(approach<0||approach>31)return cruise
  return Math.min(cruise,Math.sqrt((cruise*spanPace)**2+5.4*approach))
}

// A guide can follow gentle deflection, but cannot straddle a breaking
// joint. Hand the entire chassis to the solver before the two axles are
// carried down through a higher neighbouring panel. Include the overhang
// and the next step of travel, even when both axles are still supported.
export function breakingDeck(car,dt){
  const b=car.bridge
  if(!b?.moving?.size)return false
  const {x,z}=car.p,{axis,dir}=crossings[b.k]
  if(Math.abs(axis?z-b.origin.z:x-b.origin.x)>7.8)return false
  const d=dir*(axis?x:z)
  const reach=car.s.z*.5+.09+car.velocity*dt
  if(d<EDGE-reach||d>end+reach)return false
  for(const panel of b.moving){
    if(panel.failure&&d+reach>=panel.start&&d-reach<=panel.end)return true
  }
  return false
}

// Vehicles have real mass as soon as the ground under their wheels is
// lost. Otherwise they can brake for a washed-out panel ahead and queue.
export function bridgeClearance(car){
  const b=car.bridge
  if(!b||car.turn?.travel||!onBridgeRoad(car))return Infinity
  const z=car.axis?car.p.x:car.p.z,f=car.sign,d=z*outward(car)
  if(d<EDGE-36||d>end+36)return Infinity
  bridgeLane(car)
  const axle=car.s.z*.301
  const front=surface(b,car,z+f*axle),rear=surface(b,car,z-f*axle)
  if(front===null||rear===null||Math.abs(front-rear)>.78)return -1
  if(front||rear||car.deck){
    car.deck=!!(front||rear)
    car.p.y=car.s.y*.5+.035+.5*(front+rear)
    if(!car.ramp)car.q.setFromAxisAngle(UP,yawOf(car))
    const angle=Math.atan2(front-rear,axle*2)*.5
    // Apply pitch around the chassis X axis without changing lane yaw.
    car.q.x=car.q.w*Math.sin(angle);car.q.z=-car.q.y*Math.sin(angle)
    car.q.w*=Math.cos(angle);car.q.y*=Math.cos(angle)
    follow(car)
  }
  if(!b.revision)return Infinity
  const bumper=car.s.z*.5
  for(let d=bumper;d<=36;d+=2){
    const h=surface(b,car,z+f*d)
    if(h!==null)continue
    // Refine the first unsupported interval. Quantising a driver's
    // braking distance to two metres keeps reintroducing wheel speed
    // while the front bumper is approaching a stationary gap.
    let lo=Math.max(bumper,d-2),hi=d
    for(let i=0;i<6&&hi>lo;i++){
      const m=(lo+hi)*.5
      if(surface(b,car,z+f*m)===null)hi=m
      else lo=m
    }
    return lo-bumper
  }
  return Infinity
}

// Most ticks have nothing to decide. Answer those without the closure below.
export function planTurn(car,pos,side,crossing,gridState){
  if(car.turn||crossing-pos>43||car.planned===crossing)return car.turn
  car.planned=crossing
  car.refused=0
  if(!gridState?.shut)return chooseTurn(car,pos,side,crossing,gridState)
  // Nobody drives into a fallen district, unless no other street is left.
  const at=Math.round(crossing*car.sign/PITCH),across=lineOf(car.street),free=sign=>turnsInto(1-car.axis,at,across,sign,car,gridState)
  gridState.shunned=true
  gridState.shunned=goesOn(car.axis,across,at,car.sign,car,gridState)||free(1)||free(-1)
  const turn=chooseTurn(car,pos,side,crossing,gridState)
  gridState.shunned=false
  return turn
}

// The stretch of a street that begins at lattice point `at`, seen with this sign.
const next=(at,sign)=>sign>0?at:at-1
const deckFrom=(axis,line,at,sign)=>deckAhead(axis,line,next(at,sign))
const stands=(k,car,grid)=>!!(grid?.bridges?grid.bridges[k]:car.bridge)?.roadOpen
// Does the street go on there? A bridge only counts for as long as it stands.
function goesOn(axis,line,at,sign,car,grid){
  if(!isOpen(grid?.net??oldNet,axis,line,next(at,sign))||grid?.shunned&&grid.shut(axis,line,next(at,sign)))return false
  const k=deckFrom(axis,line,at,sign)
  return k<0||stands(k,car,grid)
}
// The way onto a bridge that begins beside this junction, or 0. So many of the
// drivers on the waterfront take it: more leave the centre for the north, or
// Northbank would drain. With all the shores open it depends on where there is
// room, see traffic-balance.js.
function feeds(axis,at,across,code,car,grid){
  for(const sign of [-1,1]){
    const k=deckFrom(axis,at,across,sign)
    if(k<0||!goesOn(axis,at,across,sign,car,grid))continue
    const leaving=sign===crossings[k].dir
    if(grid?.balance)return (grid.balance.wants(k,leaving)?code%3>0:code%6===1)?sign:0
    return (k===0&&leaving?code%3>0:code%3===1)?sign:0
  }
  return 0
}

// Nobody else turns onto a bridge.
const turnsInto=(axis,line,at,sign,car,grid)=>deckFrom(axis,line,at,sign)<0&&goesOn(axis,line,at,sign,car,grid)

// Each lane is offset to the driver's right of the road centre. An arc
// tangent to both lanes starts just before their projected intersection.
function chooseTurn(car,pos,side,crossing,gridState){
  const across=lineOf(car.street),key=car.axis?'x':'z',joint=crossing*car.sign,at=Math.round(joint/PITCH)
  const on=goesOn(car.axis,across,at,car.sign,car,gridState),deck=on?deckFrom(car.axis,across,at,car.sign):-1
  const margin=car.s.x*.5+.52
  const ahead=laneCut(gridState,car.street,key,side,joint,joint+PITCH*car.sign,car.p[side],margin)
  const code=Math.abs((car.serial??0)*17+Math.round(crossing/PITCH)*7+across*13+car.axis*3)
  // Somebody who has come through a tunnel for a shore further on.
  if(car.errand>=0&&on&&!ahead)return
  // With too few cars on this side most of those in front of a bridge turn off.
  const through=deck>=0&&(!gridState?.balance||code%4===0||gridState.balance.wants(deck,car.sign===crossings[deck].dir))
  const avenue=!car.axis&&across===1&&stands(0,car,gridState)
  const entering=avenue&&joint===(car.sign>0?arrival-PITCH:quay+PITCH)
  const exiting=avenue&&joint===(car.sign>0?quay:arrival)
  // The waterfront streets can feed a bridge directly. A closed
  // span reverts to the ordinary perimeter turn toward the district.
  const feeder=feeds(1-car.axis,at,across,code,car,gridState)
  if(!ahead&&on&&!feeder&&(through||deck<0&&(entering||code%(exiting?3:5)!==0)))return
  const right=car.axis?car.sign:-car.sign,free=sign=>turnsInto(1-car.axis,at,across,sign,car,gridState)
  let sign=code%2?right:-right
  if(!free(sign))sign=-sign
  if(exiting)sign=right
  if(feeder)sign=feeder
  else if(!free(sign))return
  const street=streetAt(1-car.axis,at)
  if(gridState?.cutouts?.length||gridState?.alarm){
    const closed=dir=>laneCut(gridState,street,side,key,car.p[side],car.p[side]+PITCH*dir,
      (crossing+(dir===right?-laneOffset:laneOffset))*car.sign,margin)
    if(closed(sign)){
      if(free(-sign)&&!closed(-sign))sign=-sign
      else if(on)return
    }
  }
  car.turn=turnRecord(car,pos,side,crossing,street,sign)
  return car.turn
}

function turnRecord(car,pos,side,crossing,street,sign){
  const left=sign!==(car.axis?car.sign:-car.sign)
  const corner=crossing+(left?laneOffset:-laneOffset)
  const radius=Math.min(corner-pos,(left?8.73:6.42)+(isTruck(car)?1.69:0))
  if(radius<3)return null
  const line=lineOf(car.street),other=lineOf(street)
  const junction=car.axis?junctionAt(other,line):junctionAt(line,other)
  // The outer bridge lane still tapers toward the centre when it plans the
  // turn off the span. Start the arc from the lane it will have reached.
  const origin=car.span&&car.outside?laneCentre(car):car.p[side]
  return {street,sign,junction,left,radius,enter:corner-radius,travel:0,
    length:radius*Math.PI*.5,origin,crossing,corner,committed:false}
}

// Every way out of the next junction that is open to this driver.
export function turnOptions(car,pos,side,crossing,gridState){
  const across=lineOf(car.street),key=car.axis?'x':'z',joint=crossing*car.sign,at=Math.round(joint/PITCH)
  const margin=car.s.x*.5+.52,street=streetAt(1-car.axis,at),right=car.axis?car.sign:-car.sign
  const turns=[]
  for(const sign of [right,-right]){
    if(!turnsInto(1-car.axis,at,across,sign,car,gridState))continue
    if(laneCut(gridState,street,side,key,car.p[side],car.p[side]+PITCH*sign,
      (crossing+(sign===right?-laneOffset:laneOffset))*car.sign,margin))continue
    const turn=turnRecord(car,pos,side,crossing,street,sign)
    if(turn)turns.push(turn)
  }
  return {turns,through:goesOn(car.axis,across,at,car.sign,car,gridState)&&
    !laneCut(gridState,car.street,key,side,joint,joint+PITCH*car.sign,car.p[side],margin)}
}

// The stop line at the far end of the block that begins at this junction.
export const blockEnd=(axis,street,sign,crossing)=>
  sign*PITCH*nextNode(axis,lineOf(street),(crossing+1)*sign,sign)-11.35

// A left turn yields to the opposing flow. Reserve neither a blocked
// junction nor a lane without enough space to clear the crossing.
export function clearTurn(car,turn,key,side,grid){
  if(!grid)return true
  const claimed=grid.claims[turn.junction]
  if(claimed&&claimed!==car)return false
  if(grid.inBox?.[turn.junction]&(2-car.axis))return false
  const lane=grid.lanes[laneIndex(turn.street,turn.sign)]
  const exit=turn.origin*turn.sign+turn.radius,half=car.s.z*.5
  for(const other of lane){
    if(other===car||other.active)continue
    const gap=other.p[side]*turn.sign-exit
    if(gap> -half-other.s.z*.5-12&&gap<half+other.s.z*.5+6)return false
  }
  for(const h of grid.streets[turn.street]){
    if(h.bottom>car.s.y)continue
    const width=car.axis?h.rx:h.rz
    if(Math.abs(h.p[key]-car.sign*turn.corner)>width+car.s.x*.5+.32)continue
    const gap=h.p[side]*turn.sign-exit,length=car.axis?h.rz:h.rx
    if(gap> -half-length-8&&gap<half+length+7)return false
  }
  if(turn.left)for(const other of grid.lanes[laneIndex(car.street,-car.sign)]){
    if(other.active)continue
    const gap=other.p[key]*car.sign-turn.crossing
    // Include a driver who has passed the stop line even if briefly
    // stationary. A fast approach also needs room for a long left turn.
    if(gap< -6-other.s.z*.5||gap>11.12+other.s.z*.5+other.velocity*3.5)continue
    if(other.turn?.left&&other.serial>car.serial&&!other.turn.committed)continue
    return false
  }
  return true
}

// Free road up to a car that is turning, for someone who drives straight at
// it or past it. Halfway round, its corners reach far beyond its width.
export function turnerRoom(car,other,fx,fz){
  const {p,q,s}=other,dx=p.x-car.p.x,dz=p.z-car.p.z,along=dx*fx+dz*fz
  if(along<=0)return Infinity
  const ox=-2*q.y*q.w,oz=2*q.y*q.y-1
  const facing=Math.abs(ox*fx+oz*fz),across=Math.abs(ox*fz-oz*fx)
  if(Math.abs(dz*fx-dx*fz)>(across*s.z+facing*s.x+car.s.x)*.5+.2)return Infinity
  return along-(facing*s.z+across*s.x+car.s.z)*.5
}

// Hand the new pose to the solver, unless this body is switched off.
export function follow(car){
  if(car.parked)return
  car.body.setNextKinematicTranslation(car.p)
  car.body.setNextKinematicRotation(car.q)
}

// Position and heading after t metres of a turn. Before the arc t is negative.
const pose={x:0,z:0,fx:0,fz:0}
export function arcPose(car,turn,t){
  const a=Math.max(0,Math.min(Math.PI*.5,t/turn.radius)),sin=Math.sin(a),cos=Math.cos(a)
  const along=car.sign*(turn.enter+turn.radius*sin+Math.min(0,t))
  const across=turn.origin+turn.sign*(turn.radius*(1-cos)+Math.max(0,t-turn.length))
  pose.x=car.axis?along:across
  pose.z=car.axis?across:along
  pose.fx=car.axis?car.sign*cos:turn.sign*sin
  pose.fz=car.axis?turn.sign*sin:car.sign*cos
  return pose
}
export function placeOnArc(car){
  const {x,z,fx,fz}=arcPose(car,car.turn,car.turn.travel)
  car.p.x=x
  car.p.z=z
  car.q.setFromAxisAngle(UP,Math.atan2(-fx,-fz))
  car.v??=vec()
  car.v.set(fx*car.velocity,0,fz*car.velocity)
}
export function travelLane(car,key,side,pos,travel){
  const turn=car.turn
  if(!turn||!turn.committed||pos+travel<=turn.enter){
    car.p[key]=car.sign*(pos+travel)
    return
  }
  turn.travel+=turn.travel?travel:pos+travel-turn.enter
  placeOnArc(car)
  if(turn.travel>=turn.length){
    car.axis=1-car.axis
    car.sign=turn.sign
    car.street=turn.street
    car.turn=car.planned=car.v=null
  }
}

// Where a walker is along the curved centreline of a committed turn, how far
// beside it and how fast they cross it. That includes a walker at the far
// crosswalk who lies outside the current tangent of the car.
const seen={along:0,side:0,lateral:0}
function alongTurn(car,turn,a){
  const key=car.axis?'x':'z', across=car.axis?'z':'x'
  const ahead=a.p[key]*car.sign-turn.enter
  const out=(a.p[across]-turn.origin)*turn.sign
  const offset=turn.travel||car.p[key]*car.sign-turn.enter
  if(ahead<0){
    seen.along=ahead-offset
    seen.side=out
    seen.lateral=(a.v?.[across]||0)*turn.sign
  }else if(out>=turn.radius){
    seen.along=turn.length+out-turn.radius-offset
    seen.side=ahead-turn.radius
    seen.lateral=(a.v?.[key]||0)*car.sign
  }else{
    const acrossRadius=turn.radius-out
    const radius=Math.hypot(ahead,acrossRadius)
    seen.along=turn.radius*Math.atan2(ahead,acrossRadius)-offset
    seen.side=radius-turn.radius
    seen.lateral=a.v?(a.v[key]*car.sign*ahead-a.v[across]*turn.sign*acrossRadius)/Math.max(radius,.01):0
  }
}

// Free road up to one walker, or Infinity if they stay clear of this car.
function walkerRoom(car,a,fx,fz,look,front,turn){
  if(a.dead)return Infinity
  const {p,s,velocity:v}=car,q=a.p,dx=q.x-p.x,dz=q.z-p.z,half=s.z*.5
  let along=dx*fx+dz*fz,side=dz*fx-dx*fz
  if(Math.abs(side)<s.x*.5+1.2&&along<front&&along>-half-1.2)car.bystander=true
  if(a.indoor||a.airborne||q.y>p.y+s.y*.5||q.y+2<p.y-s.y*.5)return Infinity
  let lateral=a.v?a.v.z*fx-a.v.x*fz:0
  if(turn){
    alongTurn(car,turn,a)
    ;({along,side,lateral}=seen)
  }
  if(along<0||along>look)return Infinity
  const gap=along-half-.36,width=s.x*.5+.54
  const predicted=side+lateral*clamp(gap/Math.max(2,v),0,1.6)
  if(Math.abs(side)>width&&Math.abs(predicted)>width&&side*predicted>0)return Infinity
  return Math.max(0,gap-1.52)
}

// Crowd.hitBins is already padded for actors straddling a cell edge.
// Check both current occupation and a walker's projected path toward
// our lane. No all-pairs traffic-versus-pedestrian pass is needed.
export function crossingRoom(car,bins,fx,fz,brake,time=0){
  // Remember whether anyone is within arm's reach until the next look. The
  // contact test between cars and people skips every car without company.
  car.bystander=false
  if(!bins?.size)return Infinity
  const {p,velocity:v}=car,px=p.x,pz=p.z,half=car.s.z*.5
  const look=Math.min(SIGHT,v*v/(2*brake)+.6*v+half+4),front=half+1.2+Math.min(SIGHT,v*time)
  const turn=car.turn?.committed?car.turn:null
  const x=px+look*fx,z=pz+look*fz
  const pad=turn?look+3:Math.max(4,half+1.3)
  const x0=Math.floor(((turn?px:Math.min(x,px))-pad)/12),x1=Math.floor(((turn?px:Math.max(x,px))+pad)/12)
  const z0=Math.floor(((turn?pz:Math.min(z,pz))-pad)/12),z1=Math.floor(((turn?pz:Math.max(z,pz))+pad)/12)
  let room=Infinity
  if(!bins.chains){
    for(let i=x0;i<=x1;i++)for(let j=z0;j<=z1;j++)
      for(const a of bins.get(tileKey(i,j))??empty)room=Math.min(room,walkerRoom(car,a,fx,fz,look,front,turn))
    return room
  }
  // The live grid knows roughly where everyone is. On a straight road nobody
  // behind the car or beyond its sight has to be looked up at all.
  const {places,people}=bins,{heads,next,owner}=bins.chains
  const first=turn?-Infinity:-half-1.2-SLACK,last=turn?Infinity:Math.max(look,front)+SLACK
  for(let i=x0;i<=x1;i++)for(let j=z0;j<=z1;j++){
    for(let e=heads[LiveGrid.at(tileKey(i,j))];e>0;e=next[e]){
      const id=owner[e],about=(places[2*id]-px)*fx+(places[2*id+1]-pz)*fz
      if(about>=first&&about<=last)room=Math.min(room,walkerRoom(car,people[id],fx,fz,look,front,turn))
    }
  }
  return room
}
