import {UP,clamp,damp,quat,vec} from './common.js'
import {FLOOR} from './areas/airport-parts.js'
import {TYPES} from './airliner-types.js'
import {glide,paceOf} from './airtraffic-plan.js'
import {follow,paceAt} from './airtraffic-path.js'

// How an aeroplane moves: along its way, with the speed, the height and the attitude
// that belong to the phase it is in. Nothing here asks the solver, so it goes on in the
// same manner while the player is on the other side of the city.
const TAXI=15,LANE=7.5,EASE=.95,GAIN=.75     // m/s on taxiway A and between the piers, m/s² to brake and to gain speed
const RUSH=1.45                            // times as fast while the reactor melts
const TUG=2.3,PUSH=.45                       // the same behind a tug
const CIRCUIT=230,CLIMB=.155,HEAVE=2.4       // metres, slope of a climb, seconds until it has it
const ROTATE=.062,NOSE=.21                   // radians a second, radians in the climb
const X=vec(1),Z=vec(0,0,1),lean=quat(),tip=quat(),spot={k:0}

export const AIR=new Set(['approach','around','climb','leaving','falling'])
export const MOVING=new Set(['approach','around','landed','taxi','pushback','starting','taxiout','lineup','takeoff','climb','leaving','halt'])

// Its middle on the ground, from the metres along the way, height and attitude.
export function seat(plane,o,yaw=o.yaw){
  const {p,q}=plane,gear=TYPES[plane.type].gear.main[0][1]
  p.set(o.x,FLOOR+plane.h+Math.max(0,gear)*Math.sin(plane.pitch),o.z)
  q.setFromAxisAngle(UP,yaw).multiply(tip.setFromAxisAngle(X,plane.pitch)).multiply(lean.setFromAxisAngle(Z,plane.bank))
}
const ease=(from,to,most)=>from+clamp(to-from,-most,most)
// Speed towards `want`, with these limits for more and for less of it.
const drive=(plane,want,gain,loss,dt)=>{plane.v=clamp(want,plane.v-loss*dt,plane.v+gain*dt)}

function fly(plane,dt){
  const {path,state}=plane,pace=paceOf(plane.type),left=path.touch===undefined?Infinity:path.touch-plane.s,was=plane.h
  if(state==='approach'||state==='around'){
    drive(plane,left<2600?pace.land:pace.climb,1.2,1,dt)
    // It climbs away first, and comes down with the slope that leads to the runway.
    const down=glide(left)
    if(plane.climbing||down>Math.max(plane.h+1,CIRCUIT)){
      climb(plane,Math.min(CIRCUIT,down),dt)
      if(plane.h>CIRCUIT-4||down<plane.h+1)plane.climbing=false
    }else{
      plane.h=down>CIRCUIT?ease(plane.h,CIRCUIT,4*dt):down
      plane.vy=(plane.h-was)/dt
    }
  }else{
    drive(plane,pace.climb,1.5,1,dt)
    climb(plane,700,dt)
  }
  plane.s+=plane.v*dt
}
function climb(plane,most,dt){
  const want=Math.min(plane.v*CLIMB,(most-plane.h)*.4)
  plane.vy+=(want-plane.vy)*Math.min(1,dt/HEAVE)
  plane.h=Math.max(0,plane.h+plane.vy*dt)
}
// Down the runway until the wings carry it.
function run(plane,dt){
  const pace=paceOf(plane.type)
  drive(plane,pace.climb,pace.run,3,dt)
  plane.s+=plane.v*dt
  if(plane.v<pace.lift)return
  plane.pitch=Math.min(NOSE*.62,plane.pitch+ROTATE*dt)
  if(plane.pitch>=NOSE*.6){plane.state='climb';plane.vy=.6;plane.born=true}
}
// On the wheels. `stop` is how far along the way it may go at the moment.
function roll(plane,stop,dt){
  const {path,state}=plane,pace=paceOf(plane.type),landing=state==='landed'||state==='halt'
  const b=landing&&plane.v>16?pace.stop:EASE,room=Math.max(0,stop-plane.s)
  let most=landing?plane.aborted?TAXI:90:plane.on&&plane.s>path.join-1&&plane.s<path.leave+1?TAXI:LANE
  if(state==='taxi'&&plane.s<path.join-60)most=TAXI*.8
  if(plane.rush&&!landing)most*=RUSH
  // The last metres to the bridge are taken at a walk.
  const end=path.dock?path.long-plane.s:Infinity
  if(end<70)most=Math.min(most,.7+Math.sqrt(2*.3*Math.max(0,end)))
  most=Math.min(most,paceAt(path,plane.s,landing?pace.stop*.96:EASE,most),Math.sqrt(2*(b>EASE?b*.9:EASE)*room))
  if(state==='halt')most=0
  drive(plane,state==='landed'&&plane.since<1.2?plane.v:most,GAIN,landing?pace.stop:1.5,dt)
  plane.s=Math.min(plane.s+plane.v*dt,Math.max(stop,plane.s))
}

// One step. `stop` comes from the tower, see airtraffic-control.js.
export function advance(plane,stop,dt){
  const {state,path,pose}=plane,{type}=plane,t=TYPES[type]
  plane.since+=dt
  if(state==='pushback'){
    const left=path.push-plane.pushed
    plane.v=Math.min(plane.v+PUSH*dt,TUG,.12+Math.sqrt(2*PUSH*Math.max(0,left)))
    plane.pushed=Math.min(path.push,plane.pushed+plane.v*dt)
    spot.k=0
    follow(path,0,spot)
    const back=path.push-plane.pushed
    spot.x-=Math.sin(spot.yaw)*back
    spot.z-=Math.cos(spot.yaw)*back
    spot.bend=0
    pose.roll-=plane.v*dt/t.gear.tyre[1]
    seat(plane,spot)
    plane.speed=-plane.v
    return
  }
  if(AIR.has(state))fly(plane,dt)
  else if(state==='takeoff')run(plane,dt)
  else if(state==='landed'||state==='taxi'||state==='taxiout'||state==='halt')roll(plane,stop,dt)
  else plane.v=0
  spot.k=plane.k
  follow(path,plane.s,spot)
  plane.k=spot.k
  attitude(plane,spot,dt)
  seat(plane,spot)
  plane.speed=plane.v
  if(!AIR.has(state))pose.roll+=plane.v*dt/t.gear.tyre[1]
  pose.steer=damp(pose.steer,AIR.has(state)?0:clamp(Math.atan(spot.bend*(t.gear.main[0][1]-t.gear.nose)),-1.1,1.1),4,dt)
}
function attitude(plane,o,dt){
  const {state}=plane,low=plane.h<=0
  let nose=0,bank=0
  if(AIR.has(state)){
    const slope=plane.vy/Math.max(30,plane.v)
    nose=state==='approach'&&!plane.climbing?.047+slope*.35+.045*clamp(1-plane.h/11,0,1):Math.min(NOSE,.05+slope*1.05)
    bank=clamp(Math.atan(plane.v*plane.v*o.bend/9.81),-.48,.48)+Math.sin(plane.clock*.7+plane.id)*.006
  }else if(state==='takeoff')nose=plane.pitch
  else if(state==='landed')nose=Math.max(0,.085-Math.max(0,plane.since-1)*.034)
  // It nods a little when it brakes.
  else nose=-clamp((plane.last-plane.v)/dt,-1.5,1.5)*.0028
  if(state!=='takeoff')plane.pitch=damp(plane.pitch,nose,low?5:1.5,dt)
  plane.bank=damp(plane.bank,low?0:bank,1.1,dt)
  plane.last=plane.v
}

// What moves on the plane itself: wheels, flaps, spoilers, reversers and fans.
const shift=(pose,key,to,seconds,dt)=>{pose[key]=ease(pose[key],to,dt/seconds)}
export function dress(plane,dt){
  const {pose,state,since,path}=plane,air=AIR.has(state),left=path?.touch===undefined?Infinity:path.touch-plane.s
  const final=state==='approach'||state==='around'
  shift(pose,'gear',air&&(final?left>2900||plane.climbing:plane.h>14)?0:1,7,dt)
  const flaps=final?left<2100?1:left<3400?.55:plane.climbing?.4:.15:state==='landed'?1:state==='takeoff'||state==='taxiout'||state==='lineup'?.4:air&&plane.h<130?.4:0
  shift(pose,'flaps',flaps,16,dt)
  shift(pose,'slats',flaps>0?1:0,9,dt)
  const braking=(state==='landed'||state==='halt')&&plane.v>18
  shift(pose,'spoilers',braking&&since>.25?1:0,.7,dt)
  shift(pose,'reverse',braking&&since>1.3&&plane.v>27?1:0,1.4,dt)
  const power=state==='takeoff'||state==='climb'||plane.climbing?1:pose.reverse>.5?.8:air?.55:state==='docked'||state==='pushback'?0:state==='starting'?clamp(since/9,0,.28):plane.v<.3?.26:.32
  shift(pose,'spool',plane.dead?0:power,power>pose.spool?3.5:9,dt)
  pose.fan=(pose.fan+pose.spool*46*dt)%(Math.PI*2)
  pose.rudder=damp(pose.rudder,air?clamp(-plane.bank*.5,-.4,.4):0,2,dt)
  pose.elevator=damp(pose.elevator,state==='takeoff'&&plane.pitch>0?.6:0,3,dt)
  pose.aileron=damp(pose.aileron,air?Math.sin(plane.clock*1.9+plane.id*2)*.12:0,3,dt)
}
