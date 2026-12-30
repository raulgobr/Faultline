import {vec,rot,MAT as M,PITCH,SIDE,clamp,UP} from './common.js'
import {streetCount,streetsTotal,streetAt,laneOffset,laneIndex,planTurn,clearTurn,travelLane,
  crossingRoom,nextJunction,bridgeClearance,bridgeSpeed,roadCutouts,axleLost,breakingDeck} from './road-course.js'
import {sideDriving} from './quay-traffic.js'
import {northGrid} from './world.js'
import {playerRoom} from './player-traffic.js'

// Tyres and rims lie across the chassis. A steered wheel starts from it.
export const cross=rot(0,0,Math.PI*.5)
const clearance=.18
// Include both lane centres and the widest truck, plus a small rounding margin.
const laneReach=laneOffset+1.2+clearance+.02
const colors=[0xff3f18,0xffbc22,0x3cee89]

export function signalPhase(time,axis,x=0,z=0) {
  // One clock per junction, shared by both approaches, every signal head
  // and pedestrians. The green wave advances one block at avenue speed.
  const col=Math.round(x/PITCH),row=Math.round(z/PITCH)
  // Give the southern bridge approach the offset of its incoming wave.
  // A second queue arrives here from the waterfront turn lanes.
  const offset=col*5.25-row*4.91+(col===1&&row===-SIDE?6.1:0)
  return ((time+offset+axis*11)%22+22)%22
}

export function light(time,axis,x,z) {
  const phase=signalPhase(time,axis,x,z)
  return phase<8 ? 2 : phase<9.5 ? 1 : 0
}

export function updateSignals(lamps,time) {
  for(const lamp of lamps) {
    const axis=Math.abs(1-2*lamp.q.y*lamp.q.y)>.5 ? 1:0
    const state=lamp.active?-1:light(time,axis,lamp.p.x,lamp.p.z)
    if(lamp.state===state)continue
    lamp.state=state
    for(const disc of lamp.parts)if(disc.signal||disc.shape==='rod'&&disc.s.x===.26) {
      disc.color=disc.param===state?colors[state]:0x202327
      disc.mat=disc.param===state?M.GLOW:M.PLAIN
    }
  }
}

export function updateCar(car,eye,dt,physics) {
  // Keep the contours on both meshes, switching trim and tessellation
  // only after the viewer has crossed the whole hysteresis band.
  const radius=car.detailed===false?38:42
  const distance=car.p.distanceToSquared(eye)
  const close=distance<radius*radius
  const changed=close!==car.detailed
  if(changed){
    for(const entry of car.upgrades)entry.item.shape=close?entry.near:entry.far
    car.detailed=close
  }
  car.parts=close?car.full:car.bodyParts
  if(car.trimParts&&distance>95*95&&!car.damage&&!car.active&&!car.wrecked)car.releaseTrim()
  if(car.wrecked || !car.body || car.resting)return
  if(car.active) {
    // A car that was picked up or hit keeps its spinning wheels. Tire scrub
    // bleeds sideways motion only while upright and in contact with the road.
    const v=car.body.linvel()
    const tire=!car.body.isSleeping()&&physics?.wheelSupport(car)
    if(tire&&tire.normal.dot(v)<.95){
      const forward=vec(0,0,-1).applyQuaternion(car.q)
      const side=vec().crossVectors(forward,tire.normal).normalize()
      forward.crossVectors(tire.normal,side)
      car.velocity=forward.dot(v)
      // Contact impulses cover the last solver substep. Scale scrub
      // down when the chassis unloads over the crest of a terrace.
      const grip=dt*5.2*clamp(tire.load/(car.mass*dt*1.65),0,1)
      const slip=clamp(side.dot(v),-grip,grip)
      const drag=clamp(car.velocity,-grip*.047,grip*.047)
      if(Math.abs(slip)+Math.abs(drag)>.002){
        car.body.applyImpulse(side.multiplyScalar(-slip*car.mass).addScaledVector(forward,-drag*car.mass),true)
      }
    }else car.velocity*=Math.exp(-dt*.75)
  }
  if(car.speed) {
    const braking=car.active || car.accel<-.3 || car.velocity<.28
    if(braking!==car.braking){
      for(const light of car.lights)if(light.mat===M.GLOW)light.color=braking?0xff4924:0xcb2812
      car.braking=braking
    }
  }
  if(Math.abs(car.velocity)>=.02){
    car.angle=(car.angle-dt*car.velocity/(car.kind==='tanker'?.51:.385))%(Math.PI*2)
  }else if(!changed)return
  // Only pose visible spokes, but keep their phase across detail changes.
  if(!close){
    if(car.turn||car.steering.some(w=>w.angle))steerWheels(car,dt)
    return
  }
  for(const spoke of car.spokes){
    const t=(car.angle+spoke.angle)*.5
    spoke.q.set(Math.sin(t),0,0,Math.cos(t))
  }
  steerWheels(car,dt)
}

// Keep the rim, tyre and rotating spokes together on a curved street.
// The inner wheel runs the tighter circle. Allocate joint offsets lazily
// for cars that actually turn in a close view.
const steer=rot()
export function steerWheels(car,dt){
  const bend=car.turn
  for(const wheel of car.steering){
    let target=0
    if(bend?.travel){
      const sign=bend.left?1:-1
      const radius=bend.radius+sign*wheel.x
      target=sign*Math.atan2(car.kind==='tanker'?6.61:2.85,radius)
    }
    if(!target&&!wheel.angle)continue
    // A car released from a turn retains its steering lock. Keep applying
    // that angle to the rotating spokes without resetting a bent axle.
    if(!car.active)wheel.angle+=clamp(target-wheel.angle,-1.84*dt,1.84*dt)
    if(!wheel.joints)wheel.joints=wheel.parts.map(a=>{
      if(a.q===cross)a.q=cross.clone()
      return {a,offset:a.p.x-wheel.x}
    })
    steer.setFromAxisAngle(UP,wheel.angle)
    const cos=Math.cos(wheel.angle),sin=Math.sin(wheel.angle)
    for(const {a,offset} of wheel.joints){
      if(!car.active){
        a.p.x=wheel.x+offset*cos
        a.p.z=wheel.z-offset*sin
      }
      if(a.shape==='box'){
        if(car.detailed)a.q.premultiply(steer)
      }
      else a.q.multiplyQuaternions(steer,cross)
    }
  }
}

// Straights have fixed centres, so each driver only considers obstacles on
// its own road. Index a wide wreck in every street its rotated bounds touch.
export class TrafficGrid {
  constructor(release){
    this.release=release
    this.streets=Array.from({length:streetsTotal},()=>[])
    this.fixedCount=new Uint16Array(streetsTotal)
    this.lanes=Array.from({length:streetsTotal*2},()=>[])
    this.inBox=new Uint8Array(streetsTotal*streetCount)
    this.claims=new Map()
  }
  update(active,held,units,ruins,cars,hitBins,craters) {
    const cuts=roadCutouts(craters)
    const changed=this.cutouts!==cuts
    for(let i=0;i<streetsTotal;i++)this.streets[i].length=changed?0:this.fixedCount[i]
    if(changed){
      for(const cut of cuts)this.push(cut)
      for(let i=0;i<streetsTotal;i++)this.fixedCount[i]=this.streets[i].length
    }
    for(const lane of this.lanes)lane.length=0
    this.claims.clear()
    this.inBox.fill(0)
    this.hitBins=hitBins
    this.cutouts=cuts
    this.craters=craters
    if(cars)for(const car of cars){
      if(car.active)continue
      if(changed&&cuts.length){
        // Check parked cars too. They never enter drive(), and a crater
        // can take out one axle while the body center remains supported.
        if(this.release&&car.body&&axleLost(craters,car)){
          this.release(car)
          continue
        }
        // A new detour is safe only while there is still room to stop
        // before the junction. Leave passing and committed traffic alone.
        const along=car.axis?car.p.x:car.p.z
        if(!car.turn?.committed&&car.planned!=null&&car.planned-along*car.sign>11.35+car.s.z*.5){
          car.turn=null
          car.planned=null
        }
      }
      if(!car.speed||car.quay)continue
      car.peers=this.lanes[laneIndex(car.street,car.sign)]
      car.peers.push(car)
      if(car.turn?.committed)this.claims.set(car.turn.junction,car)
      else{
        // A tanker or a stopped queue may still occupy the junction
        // after the signal changes. Cross traffic waits for the tail.
        const along=car.axis?car.p.x:car.p.z
        const i=Math.round(along/PITCH)
        const d=(along-i*PITCH)*car.sign
        const half=car.s.z*.5
        if(d> -11.08-half&&d<4+half&&(car.axis||Math.abs(i)<=SIDE||i<=northGrid.bottom)){
          const other=streetAt(1-car.axis,i)
          const junction=car.axis?car.street*streetCount+other:other*streetCount+car.street
          this.inBox[junction]|=1<<car.axis
        }
      }
    }
    roadHazards(active,held,this)
    if(units)roadHazards(units,held,this)
    // The base footprint stays fixed while rubble settles higher. Include
    // it in the same lane and stopping distance queries as other wrecks.
    if(ruins)for(const pile of ruins){
      if(pile.elevated)continue
      const {p,s}=pile
      this.push(pile.roadFootprint??={p,rx:s.x*.5,rz:s.z*.5,bottom:p.y})
    }
  }
  push(hazard) {
    const {p,rx,rz}=hazard
    // drive() still checks the exact width and height of each car.
    const across=p.z< -230&&p.z> -472?6.6:laneReach
    const left=Math.max(-SIDE,Math.ceil((p.x-rx-across)/PITCH))
    const right=Math.min(SIDE,Math.floor((p.x+rx+across)/PITCH))
    for(let i=left;i<=right;i++)this.streets[i+SIDE].push(hazard)
    const reach=Math.abs(p.x)>230?6.6:laneReach
    const north=Math.max(-SIDE,Math.ceil((p.z-rz-reach)/PITCH))
    const south=Math.min(SIDE,Math.floor((p.z+rz+reach)/PITCH))
    for(let i=north;i<=south;i++)this.streets[streetCount+i+SIDE].push(hazard)
    if(p.z-rz-laneReach<=northGrid.bottom*PITCH){
      const lo=Math.max(northGrid.top,Math.ceil((p.z-rz-laneReach)/PITCH))
      const hi=Math.min(northGrid.bottom,Math.floor((p.z+rz+laneReach)/PITCH))
      for(let i=lo;i<=hi;i++)this.streets[streetAt(1,i)].push(hazard)
    }
  }
}

// Reuse the projected footprint until a sleeping body starts moving again.
// Ignore anything high enough for traffic to pass beneath.
export function roadHazards(active,held,hazards=[]) {
  for(const a of active){
    if(a===held||!a.body||a.mass<.03)continue
    const footprint=a.footprint??={p:a.p,rx:0,rz:0,bottom:0,visible:false,resting:false}
    if(!a.resting || !footprint.resting){
      footprint.resting=a.resting
      footprint.visible=false
      const {x,y,z,w}=a.q, s=a.s
      if(a.p.y>3.1+(s.x+s.y+s.z)*.5)continue
      const h=Math.abs(x*y+z*w)*s.x+Math.abs(.5-x*x-z*z)*s.y+Math.abs(y*z-x*w)*s.z
      if(a.p.y-h>3.14 || a.p.y+h<.2)continue
      footprint.rx=Math.abs(.5-y*y-z*z)*s.x+Math.abs(x*y-z*w)*s.y+Math.abs(x*z+y*w)*s.z
      footprint.rz=Math.abs(x*z-y*w)*s.x+Math.abs(y*z+x*w)*s.y+Math.abs(.5-x*x-y*y)*s.z
      footprint.bottom=a.p.y-h
      footprint.visible=true
    }
    if(footprint.visible)hazards.push(footprint)
  }
  return hazards
}

// Approach lights and queues using stopping distance. A newly arrived wreck
// can demand more deceleration than the tires can deliver. In that case the
// car becomes a dynamic body before contact, carrying its actual momentum.
function obstruction(car,hazards,fx,fz){
  const half=car.s.z*.5,x=Math.abs(fx),z=Math.abs(fz)
  let obstacle=Infinity
  for(const h of hazards) {
    if(h.bottom>car.s.y)continue
    const dx=h.p.x-car.p.x,dz=h.p.z-car.p.z
    if(Math.abs(dz*fx-dx*fz)>car.s.x*.5+z*h.rx+x*h.rz+clearance)continue
    const along=dx*fx+dz*fz
    let length=x*h.rx+z*h.rz
    if(h.radius){
      // The rear bumper may overhang a fresh cut while both axles
      // remain supported. Let a car heading away finish clearing it.
      if(along<0)continue
      const side=Math.max(0,Math.abs(dz*fx-dx*fz)-car.s.x*.5-clearance)
      if(side>=h.radius)continue
      length=Math.sqrt(h.radius*h.radius-side*side)
    }
    if(along+length<-half)continue
    obstacle=Math.min(obstacle,along-half-length)
  }
  return obstacle
}

export function drive(car,dt,time,hazards=[],grid) {
  if(breakingDeck(car,dt))return true
  if(car.quay)return sideDriving(car,dt,time,hazards,grid)
  if((grid?.fixedCount?.[car.street]||car.turn&&grid?.fixedCount?.[car.turn.street])&&axleLost(grid.craters,car))return true
  const key=car.axis?'x':'z', side=car.axis?'z':'x'
  const pos=car.p[key]*car.sign
  const half=car.s.z*.5, truck=car.kind==='tanker'
  const braking=truck?3.9:5.2, emergency=truck?6.7:8.8
  const v=car.velocity
  const distanceToGap=bridgeClearance(car)
  if(distanceToGap<0)return true
  const crossing=nextJunction(car,pos)
  let turn=planTurn(car,pos,side,crossing,grid)
  const gap=crossing-pos-11.35-half
  if(turn?.optional&&!turn.committed&&gap<1.6&&v<.3){
    // A missed green should never trap an entire lane. After a full
    // cycle a driver may continue straight and choose a later turn.
    turn.waitingSince??=time
    if(time-turn.waitingSince>22)car.turn=turn=null
  }
  const fx=turn?.travel?-2*car.q.y*car.q.w:car.axis?car.sign:0
  const fz=turn?.travel?2*car.q.y*car.q.y-1:car.axis?0:car.sign
  const line=crossing*car.sign
  const state=car.axis?light(time,1,line,car.p.z):light(time,0,car.p.x,line)
  let stop=state===0||state===1&&gap>=v*v/(2*braking)
  let target=time<car.panicUntil ? car.speed*1.52:car.speed
  if(car.bridge&&!car.axis&&Math.abs(car.p.x-PITCH)<6.6)target=bridgeSpeed(car,target)
  if(turn){
    const turnSpeed=Math.sqrt(turn.radius*(truck?2.36:3.47))
    target=Math.min(target,Math.sqrt(turnSpeed**2+2*braking*Math.max(0,turn.enter-pos)))
    if(!turn.committed&&gap<29){
      if(!stop&&!clearTurn(car,turn,key,side,grid))stop=true
      if(!stop&&gap<.27){
        turn.committed=true
        grid?.claims.set(turn.junction,car)
      }
    }
  }else if(grid&&gap<26){
    const outgoing=streetAt(1-car.axis,Math.round(crossing/PITCH)*car.sign)
    const junction=car.axis?car.street*streetCount+outgoing:outgoing*streetCount+car.street
    const claimed=grid.claims.get(junction)
    // A right turn on the opposite approach never crosses this lane.
    if(claimed&&(claimed.axis!==car.axis||claimed.sign===car.sign||claimed.turn?.left)||
      grid.inBox[junction]&(2-car.axis))stop=true
  }
  let room=stop&&!turn?.committed&&(gap>=-.12||turn)?Math.max(0,gap):Infinity
  room=Math.min(room,crossingRoom(car,grid?.hitBins,fx,fz,braking))
  car.queueContact=null
  for(const carAhead of car.peers) {
    if(carAhead===car || carAhead.active)continue
    const dx=carAhead.p.x-car.p.x,dz=carAhead.p.z-car.p.z
    const ahead=dx*fx+dz*fz
    if(ahead<=0||ahead>62||Math.abs(dx*fz-dz*fx)>(car.span||carAhead.span?3.7:(car.s.x+carAhead.s.x)*.5+.25))continue
    const spacing=ahead-half-carAhead.s.z*.5
    const lead=carAhead.v?Math.max(0,carAhead.v.x*fx+carAhead.v.z*fz):carAhead.velocity
    const closing=v-lead
    // Include the lead vehicle's remaining braking distance and driver
    // reaction time. When the gap is already gone, release both bodies
    // at their actual speeds for the contact solver.
    const leadRun=lead*lead/(carAhead.kind==='tanker'?13.4:17.6)
    const available=Math.max(0,spacing-1.61+leadRun)
    const reaction=.45*braking
    target=Math.min(target,Math.sqrt(2*braking*available+reaction*reaction)-reaction)
    if(closing>.25&&spacing<.045+closing*dt)car.queueContact=carAhead
  }
  let obstacle=Math.min(distanceToGap,obstruction(car,hazards,fx,fz))
  if(turn?.travel&&grid)obstacle=Math.min(obstacle,obstruction(car,grid.streets[turn.street],fx,fz))
  const available=Math.min(room,Math.max(0,obstacle-1.42),playerRoom(grid?.player,car,fx,fz))
  target=Math.min(target,Math.sqrt(2*braking*Math.max(0,available-v*dt*.5)))
  if(time<car.impactStopUntil)target=0
  car.accel=clamp((target-v)/dt,-emergency,(truck?1.95:3.1)*(time<car.panicUntil?1.39:1))
  car.velocity=Math.max(0,v+car.accel*dt)
  if(car.queueContact||obstacle<.2+v*dt&&v>1.5)return true
  const travel=car.velocity*dt
  if(travel)travelLane(car,key,side,pos,travel)
  else if(turn?.travel)car.v.set(0,0,0)
  if(travel||v)car.body.setNextKinematicTranslation(car.p)
  return false
}
