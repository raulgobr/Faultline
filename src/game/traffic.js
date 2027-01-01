import { vec, rot, MAT as M, seeded, seededChoice, PITCH, SIDE, clamp } from './common.js'
import {streetCount,streetAt,laneOffset,nextJunction,bridgeLane,onBridgeRoad,spanPace,yawOf} from './road-course.js'
import {fillStreets,fillBridge} from './street-population.js'
import {sideTraffic} from './quay-traffic.js'
import {northGrid} from './world.js'
import {light} from './signals.js'
import {steerWheels} from './car-motion.js'
import {styleOf,panel,cabin,commuter,isTruck,PAINT} from './automotive-parts.js'
import {civilNet,streetUnder} from './street-net.js'
import {districtDrivers,paintOf} from './district-traffic.js'
import {LOOKS} from './ramp-vehicles.js'
export {light,signalPhase,updateSignals} from './signals.js'
export {roadHazards,TrafficGrid} from './traffic-grid.js'
export {updateCar} from './car-motion.js'
export {advanceTraffic,drive} from './driving.js'

// Most cars never reach the camera. Keep their live shells, lights, axles
// and collision rails private, and fit the fine trim when first seen or
// hit. A crash can happen at any distance, before the first visible frame.
class StreetCar {
  constructor(paint,kind,serial,occupied){
    const style=styleOf(kind)
    this.kind=kind
    this.paint=paint
    this.modelId=serial
    this.occupied=occupied
    // Promote this record to a pedestrian only after a clear exit. No
    // separate rigid bodies, navigation or crowd scans for seated drivers.
    this.driver=occupied?{driverId:serial,occupation:'civilian',state:'seated',
      skin:[0x9a7462,0xcfa892,0x7d5a49,0xb08a74][serial%4],
      coat:[0x263e59,0x5c3230,0x647387,0x394147,0x655e61][serial%5]}:null
    this.s=style.s.clone()
    const pieces=style.pieces.map(a=>panel(a,paint,serial))
    this.parts=this.bodyParts=pieces
    this.outline=style.outline.map(i=>pieces[i])
    this.roadParts=style.road.map(i=>pieces[i])
    this.hulls=style.hulls.map(a=>({...a,p:a.p.clone(),s:a.s.clone()}))
    this.lights=style.lights.map(i=>pieces[i])
    this.caster=style.caster&&panel(style.caster,0,serial)
    this.upgrades=style.upgrades.map(({i,near,far})=>({item:pieces[i],near,far}))
    this.steering=style.steering.map(({x,z,core})=>({x,z,angle:0,parts:core.map(i=>pieces[i])}))
    this.angle=this.damage=0
    this.roll=style.roll
    this.spokes=[]
    this.trimParts=this.inside=null
    // List everything that traffic writes later in one fixed order. With one
    // common layout the driving loop reads a car without any lookups.
    this.p=this.q=this.v=this.peers=this.bridge=null
    this.axis=this.sign=this.street=this.serial=this.slot=0
    this.speed=this.velocity=this.accel=this.along=this.ramp=0
    this.panicUntil=this.impactStopUntil=this.denied=0
    this.refused=this.tries=this.triedAt=this.warned=0
    // The shore for which somebody has come into the city, see traffic-balance.js.
    this.errand=-1
    // Out of a district that has fallen: for good, as soon as nobody looks.
    this.leaving=false
    this.nerve=null
    this.sway=this.lean=this.door=0
    this.obstacle=Infinity
    this.abandoned=false
    // When deep water has killed the engine, and whether the lamps are out by now.
    this.stalled=0
    this.dark=false
    this.leaf=null
    this.tyres=null
    this.turn=this.planned=this.queueContact=null
    this.span=this.deck=this.active=this.listed=false
    this.rhythm=0
    this.outside=this.bystander=this.detailed=this.braking=undefined
    this.flash=false
    this.quay=null
    this.quayLane=this.quayIndex=this.course=0
    this.rate=1
    this.body=this.collider=this.colliders=null
    this.mass=style.mass??0
    this.bound=this.seen=0
    this.parked=false
    this.driven=false      // by the player: nobody clears it away
    this.needed=this.solidAt=-1
  }
  get cabin(){
    const style=styleOf(this.kind)
    if(!style.seat)return undefined
    return this.inside??=cabin(this.modelId,style,this.occupied?this.driver:null)
  }
  get full(){
    if(this.trimParts)return this.trimParts
    const style=styleOf(this.kind)
    const full=this.bodyParts.concat(style.trim.map(a=>panel(a,this.paint,this.modelId)))
    for(const {i,tyre,angle} of style.spokes){
      // Spokes and tread animate their own quaternion in place.
      const q=full[i].q=full[i].q.clone(),{mount}=full[tyre],tread=full[tyre].q=mount.clone()
      this.spokes.push({q,angle,tread,mount})
    }
    for(let i=0;i<this.steering.length;i++){
      const wheel=this.steering[i]
      wheel.parts=style.steering[i].indices.map(j=>full[j])
      wheel.joints=null
    }
    // The first close view or collision may find an axle already turned.
    // Fit its trim to the current lock without advancing the simulation.
    if(this.steering.some(w=>w.angle))steerWheels({steering:this.steering,detailed:true},0)
    return this.trimParts=full
  }
  set full(parts){this.trimParts=parts}
  releaseTrim(){
    // A broad release band avoids refitting the same car at a junction.
    // Keep every edited model, including a detached hood, indefinitely.
    const style=styleOf(this.kind)
    if(this.trimParts.length!==style.pieces.length+style.trim.length)return
    this.trimParts=this.inside=null
    this.spokes.length=0
    for(let i=0;i<this.steering.length;i++){
      const wheel=this.steering[i]
      wheel.parts.length=style.steering[i].core.length
      if(wheel.joints)wheel.joints.length=wheel.parts.length
    }
  }
}

// A compact car that belongs to nobody's street yet, see newcomers.js.
export function streetCar(serial,speed,random,kind=serial%4===0?'cab':serial%3===0?'suv':commuter(serial)){
  const model=new StreetCar(paintOf(kind,random),kind,serial,true)
  return Object.assign(model,{p:vec(),q:rot(0,0),axis:1,sign:1,serial,speed,velocity:speed,vehicle:true,peers:[]})
}

// Cars start midway between intersections. The second lane also has parked
// vehicles, so a clear target remains even when traffic is moving.
export function traffic(city) {
  const rng=seeded(1091), cars=[]
  // Generate the central district first so adding outlying streets preserves
  // its seeded vehicles. Add another moving car per new pair of blocks.
  const core=Math.min(SIDE,3), roads=[]
  for(let ring=core;ring<=SIDE;ring++)for(let axis=0;axis<2;axis++){
    for(let i=-ring;i<=ring;i++)if(ring===core||Math.abs(i)===ring)roads.push({axis,i})
  }
  const extra=[]
  for(const {axis,i} of roads)for(const sign of [-1,1]) {
    const speed=8+rng()*4
    const peers=[]
    const spawn=(moving,block)=>{
      const n=cars.length
      const kind=n%13===5?'tanker':n%5===3?'cab':n%3===0?'suv':commuter(n)
      const paint=kind==='tanker'?0xc7482d:kind==='cab'?0xffb31b:seededChoice(rng,PAINT)
      const model=new StreetCar(paint,kind,n,moving)
      if(!moving)block=Math.floor(rng()*core*2)-core
      const along=PITCH*(block+.5)+rng()*16-8
      const lane=i*PITCH+sign*(axis?1:-1)*(moving?laneOffset:5.48)
      const p=axis?vec(along,model.s.y/2+.035,lane):vec(lane,model.s.y/2+.035,along)
      const q=rot(0,(axis?-Math.PI/2:Math.PI)+(sign<0?Math.PI:0))
      const street=axis*streetCount+SIDE+i
      const car=Object.assign(model,{p,q,axis,sign,street,serial:n,speed:moving?speed:0,velocity:moving?speed:0,vehicle:true,peers})
      cars.push(car)
      if(moving)peers.push(car)
    }
    for(let k=0;k<core;k++)spawn(true,2*k-core)
    spawn(false)
    extra.push(spawn)
  }
  for(const spawn of extra)for(let k=core;k<SIDE;k++)spawn(true,k)
  const bridge=city?.expanded&&city.bridges?.find(b=>b.k===0)
  if(bridge)for(const car of cars)car.bridge=bridge
  const spawn=(axis,i,along,sign,speed,compact=false)=>{
    const n=cars.length
    const kind=!compact&&n%23===8?'tanker':n%4===0?'cab':n%3===0?'suv':commuter(n)
    const model=new StreetCar(kind==='cab'?0xffba24:seededChoice(rng,PAINT),kind,n,!!speed)
    const lane=i*PITCH+sign*(axis?1:-1)*(speed?laneOffset:5.48)
    const p=axis?vec(along,0,lane):vec(lane,0,along)
    p.y=model.s.y*.5+.035+(along> -462&&along< -236?.12:0)
    const q=rot(0,(axis?-Math.PI/2:Math.PI)+(sign<0?Math.PI:0))
    const car=Object.assign(model,{p,q,axis,sign,street:streetAt(axis,i),serial:n,speed,velocity:speed,vehicle:true,peers:[],bridge})
    cars.push(car)
    return car
  }
  if(city?.expanded){
    for(let axis=0;axis<2;axis++){
      const from=axis?northGrid.top:northGrid.left,to=axis?northGrid.bottom:northGrid.right
      const lo=axis?northGrid.left:northGrid.top,hi=axis?northGrid.right:northGrid.bottom
      for(let i=from;i<=to;i++)for(const sign of [-1,1]){
        for(let j=lo+Number(sign>0);j<hi;j+=2)spawn(axis,i,(j+.44+.12*rng())*PITCH,sign,8.5+3*rng())
        spawn(axis,i,(lo+.39+Math.floor(rng()*(hi-lo)))*PITCH,sign,0)
      }
    }
  }
  fillStreets(city,cars,spawn)
  if(bridge)fillBridge(spawn)
  for(const car of cars)approach(car)
  const net=city?.areas?.length?civilNet(city):null
  if(city?.expanded)sideTraffic(city,cars,spawn,net)
  // Customers of the petrol stations stand on the forecourt, off every lane.
  for(const {customers} of [...city?.petrol??[],...city?.yards??[]])for(const {p,turn,kind} of customers){
    const n=cars.length,paint=kind==='tanker'?0x2f6f73:kind==='cab'?0xffba24:LOOKS[kind]?.paint??seededChoice(rng,PAINT)
    const model=new StreetCar(paint,kind,n,false),axis=Number(Math.abs(Math.sin(turn))>.5)
    cars.push(Object.assign(model,{p:vec(p.x,p.y+model.s.y*.5+.045,p.z),q:rot(0,turn),axis,sign:1,
      street:streetUnder(axis,p.x,p.z),serial:n,vehicle:true,peers:[]}))
  }
  if(net)city.drivers=districtDrivers(city,net,cars.length)
  return cars
}

// Somebody from that list gets into his car, see traffic-around.js. Only who is
// `listed` goes back into it, and who parked has a height and a heading of his own.
export function carOf({kind,paint,serial,axis,sign,street,speed,x,y,z,q,outside,listed=true,refuel},grid){
  const car=new StreetCar(paint,kind,serial,!!speed)
  Object.assign(car,{p:vec(x,y??car.s.y*.5+.035,z),q:q?.clone()??rot(0,yawOf({axis,sign})),axis,sign,street,serial,speed,velocity:speed,
    vehicle:true,peers:[],listed,outside})
  // A returning customer can still be rammed against the pump (petrol.js).
  const pump=refuel?.pump
  if(pump?.station.alive&&!pump.active){
    car.station=pump.station
    car.refuel=refuel
  }
  car.bridge=grid.deckOf(car)
  approach(car)
  return car
}
// Nobody begins too fast for the red light or the bridge in front of him.
function approach(car){
  if(!car.speed)return
  const {bridge}=car,pos=(car.axis?car.p.x:car.p.z)*car.sign
  const crossing=nextJunction(car,pos)
  const room=crossing-pos-11.35-car.s.z*.5
  const line=crossing*car.sign
  const phase=car.axis?light(0,1,line,car.p.z):light(0,0,car.p.x,line)
  if(!phase&&room>=0)car.velocity=Math.min(car.velocity,Math.sqrt((isTruck(car)?7.8:10.4)*room))
  if(bridge&&onBridgeRoad(car)){
    car.outside??=car.serial%2===0
    if(bridgeLane(car))car.velocity=Math.min(car.velocity,car.speed*spanPace)
  }
}

// In a collision with a light object most energy goes into that object.
// A direct hit against the tank is more serious than a crumpled fender.
// A car takes more in the hands of the player, who is hard to stop.
const DRIVEN=.55
export function crashSeverity(car,p,speed,energy){
  const tanker=car.kind==='tanker'
  const share=Math.min(1,2*energy/(car.mass*speed*speed))
  const severity=energy*share/(car.mass*(tanker?99:139))*(car.tyres?DRIVEN:1)
  if(severity<.045)return severity
  const at=p.clone().sub(car.p).applyQuaternion(car.q.clone().invert())
  const fuel=tanker
    ? Math.abs(at.z-1.33)<3.34&&Math.abs(at.y-.61)<1.17
    : Math.abs(at.z-1.04)<.8&&Math.abs(at.y+.23)<.36
  return severity*(fuel?1.38:1)
}

// The coachwork is one instanced mesh. Its usual centreline compression
// is already in the part transform. Pack the four corner differences into
// one exactly representable 24-bit integer for the vertex and shadow passes.
function bendCorners(panel,sign,span,depth,patch,distance){
  const bends=panel.bends??=[0,0,0,0]
  const start=sign<0?0:2
  for(let i=0;i<2;i++){
    const side=distance(panel.p.x+(i?.39:-.39)*panel.s.x)
    bends[start+i]=bends[start+i]*(1-depth*side)-sign*span*depth*(side-patch)
  }
  panel.param=0
  for(let i=0;i<4;i++)panel.param|=clamp(Math.round(bends[i]*32)+32,0,63)<<(6*i)
}

// Compress around a finite contact patch, with independent falloff across
// the vehicle. The main chassis rails shrink without losing their mass.
export function crumple(car,where,normal,amount) {
  const inverse=car.q.clone().invert()
  const at=where.clone().sub(car.p).applyQuaternion(inverse)
  const n=normal.clone().applyQuaternion(inverse)
  let axis='x'
  if(Math.abs(n.y)>Math.abs(n.x))axis='y'
  if(Math.abs(n.z)>Math.abs(n[axis]))axis='z'
  const sign=Math.sign(at[axis])||-Math.sign(n[axis])||1
  const reach=car.s[axis]*.5
  const depth=clamp(amount*.77,.04,.68)
  const side=axis==='x'?'z':'x',up=axis==='y'?'z':'y'
  const spread=car.s[side]*.5
  const radius=spread*(1.17-.42*clamp(Math.abs(at[side])/spread,0,1))
  const distance=x=>Math.exp(-(((x-at[side])/radius)**2))
  const cabin=car.hulls.find(a=>a.cabinHull)
  let localDamage=1
  if(cabin){
    const d=vec()
    for(const k of ['x','y','z'])d[k]=Math.max(0,Math.abs(at[k]-cabin.p[k])-cabin.s[k]*.5)
    localDamage=Math.exp(-d.lengthSq()/.24)
    car.cabinDamage=(car.cabinDamage||0)+amount*localDamage
    car.cabinObscured=car.cabinDamage>=.52
  }
  const localAxis=vec()
  localAxis[axis]=1
  for(const a of [...car.hulls,...car.full,...(car.cabin||[]),...(car.caster?[car.caster]:[])]) {
    const longitudinal=sign*a.p[axis]/reach
    const basis=localAxis.clone().applyQuaternion(a.q.clone().invert())
    const component=Math.abs(basis.x)>.7?'x':Math.abs(basis.y)>.7?'y':'z'
    const half=a.s[component]*.5
    const patch=distance(a.p[side])
    const vertical=Math.exp(-((at[up]-a.p[up])**2)/(car.s[up]*.6)**2)
    const interior=a.cabin||a.cabinHull
    // The panes stay in their pillars, while seats and driver keep their place.
    const weight=patch*(.46+.54*vertical)*(interior&&!a.glazed?localDamage:1)
    if(a.coachwork&&axis==='z'){
      const span=Math.max(0,sign*a.p.z+half-reach*.29)
      bendCorners(a,sign,span,depth*(.46+.54*vertical),patch,distance)
    }
    const crush=x=>x-sign*Math.max(0,sign*x-reach*.29)*depth*weight
    const low=crush(a.p[axis]-half), high=crush(a.p[axis]+half)
    a.p[axis]=(low+high)*.5
    a.s[component]=Math.max(.009,high-low)
    if(interior){
      if(car.cabinObscured&&a.mat===M.GLASS){a.mat=M.PLAIN;a.color=0x20232b}
      // The fraction of the glass finish tells the shader how far cracks reach.
      else if(a.mat===M.GLASS)a.param=2+Math.min(.95,car.cabinDamage*1.8)
      continue
    }
    if(a.weight || longitudinal<.46)continue
    if(weight*depth>.06&&(a.mat===M.GLASS || a.mat===M.GLOW)){
      a.color=0x20232b
      a.mat=M.PLAIN
    }
    // The complete rim and the spokes share the tyre's axle. An individual
    // body-panel twist would detach each spoke from its rotation binding.
    if(axis==='z'&&!a.rolling){
      const offset=depth*longitudinal*weight
      const left=distance(a.p.x-a.s.x*.5),right=distance(a.p.x+a.s.x*.5)
      const twist=clamp(sign*depth*reach*(longitudinal-.29)*(right-left)/Math.max(.6,a.s.x),-.48,.48)
      a.p.y+=offset*(a.p.y>-.1?.16:-.12)
      a.q=rot(sign*offset*.24,twist).multiply(a.q)
    }
  }
  car.damage=Math.min(1,car.damage+amount)
}

// The hood, roof panel and bumpers become their own rigid bodies. Return
// local parts so Arena can give each its precise velocity at detachment.
// Small things on a panel, such as the number plate on a bumper, go with it.
const SMALL=.4,GAP=.05
const rides=(a,panel)=>Math.max(a.s.x,a.s.y,a.s.z)<SMALL&&
  ['x','y','z'].every(k=>Math.abs(a.p[k]-panel.p[k])<panel.s[k]*.5+GAP)
export function detachPanels(car) {
  const parts=car.full.filter(a=>a.loose)
  const detailed=car.parts===car.full
  car.full=car.full.filter(a=>!a.loose&&!a.on?.loose&&!parts.some(panel=>rides(a,panel)))
  // The distant meshes are drawn with every panel closed. Keep the close
  // model of a torn body, so nothing grows back as the player walks away.
  car.bodyParts=[...car.bodyParts.filter(a=>!a.loose),...car.full.filter(a=>a.frame&&!car.bodyParts.includes(a))]
  for(const u of car.upgrades)u.far=u.near
  for(const a of car.bodyParts)a.low=undefined
  // Loose panels show their backs.
  for(const a of parts)if(a.torn)Object.assign(a,{shape:a.torn,thin:false})
  car.parts=detailed?car.full:car.bodyParts
  return parts
}
