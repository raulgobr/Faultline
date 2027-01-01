import {vec,quat,rot,clamp,UP,TOOLS} from './common.js'
import {clearAerial} from './navigation.js'
import {waterPoint} from './world.js'
import {blame} from './score.js'
import {headingOf} from './pilot-tools.js'
import {armour} from './pilot-tank.js'
import {wheels} from './pilot-car.js'
import {helm} from './pilot-boat.js'
import {wings} from './pilot-air.js'

// Vehicles that the player drives. This file lets them in and out, reads the
// controls, knows what the crosshair points at and takes the hits. Everything
// that depends on the kind of vehicle is up to its handler:
//   find(arena,eye,dir)      nearest vehicle to enter from here, {obj,name,dist} or null
//   enter(arena,player,obj)  the craft record, or null if it cannot be entered
//   step(arena,player,craft,controls,dt)  moves it and sets player.eye, 60 times a second
//   view(player,craft,view,arena)  the camera of one picture, see chase() in pilot-tools.js
//   leave(arena,player,craft)  the player stands beside it, it is an ordinary object again
//   wreck(arena,obj,p,dir)   optional: destroys it like any other of its kind
//   hurt(arena,player,craft,amount,p,dir)  optional: what a hit does besides taking hp
// `player.craft` is null or that record:
//   obj, name, handler
//   throttle  -1 to 1, speed  metres per second along its heading
//   hp, maxHp
//   v         velocity, for sounds and for whoever leads a shot
//   armed     the trigger belongs to the vehicle. Without it the tool in hand fires
//   muzzleSpeed  metres per second of what an armed one fires
//   carry     share of its turning that the view follows: 1 for a car, 0 for a turret
// The core keeps in it:
//   strike    (amount,p,dir): damage that the handler finds by itself, like a crash
//   eye       the camera of the last picture
//   boarded   when he got in
//   aim       {p,dist,obj}: the point under the crosshair and what is there
//   boom      where that camera is from the eyes of the player, seen along the view
//   mark      the point that X aims at, until the next picture. Else null
// `arena.physics.driven` is the vehicle. Rays of the player start inside it and
// pass through, those of everybody else end there.

export const handlers=[
  armour,
  helm,
  wings,
  wheels
]

const RANGE=420
// Seconds between two searches for the prompt.
const GLANCE=.25
// Hits of the city's forces, in points of the vehicle. A missile brings its power.
const LIGHT=3.4,HEAVY=58,MISSILE=22
const SHIELD=3.2          // seconds of protection for somebody who was thrown out

const controls={side:0,forward:0,rise:0,boost:false,fire:false,second:false}
const idle={held:()=>false,consumeFire:()=>false,stickX:0,stickY:0}
const order={origin:null,dir:vec(),weapon:0,fire:false,rate:1}
const start=vec(),away=vec(),line=vec(),lens=vec(),inverse=quat()

function search(arena,player){
  let best=null
  for(const handler of handlers){
    const found=handler.find(arena,player.eye,player.dir)
    if(found&&(!best||found.dist<best.dist))best={...found,handler}
  }
  return best
}
// What E would enter: {obj,name,dist,handler} or null. Cheap enough for every
// picture, since it only looks four times a second.
export function nearest(arena,player){
  if(player.craft||player.vanished||arena.held)return null
  const seek=player.seek??={at:-Infinity,found:null}
  if(arena.time>=seek.at||arena.time<seek.at-GLANCE){
    seek.at=arena.time+GLANCE
    seek.found=search(arena,player)
  }
  return seek.found?.obj.body?seek.found:null
}

function letGo(arena,player){
  if(arena.held){
    arena.physics.hold(arena.held,false)
    arena.held.body.enableCcd(false)
    arena.held=null
  }
  arena.melee=null
}
// Returns whether the player sits in a vehicle now.
export function board(arena,player){
  if(player.craft||player.vanished)return false
  const found=search(arena,player)
  if(!found)return false
  const {handler,obj,name}=found
  const craft=handler.enter(arena,player,obj)
  if(!craft)return false
  letGo(arena,player)
  player.craft=Object.assign(craft,{handler,obj,name,boarded:arena.time,eye:player.eye.clone(),boom:vec(),mark:null,
    strike:(amount,p,dir)=>strikeCraft(arena,player,amount,p,dir),
    aim:{p:player.eye.clone().addScaledVector(player.dir,60),dist:60,obj:null}})
  craft.throttle??=0
  craft.speed??=0
  craft.hp??=craft.maxHp??=100
  craft.v??=vec()
  arena.physics.driven=obj
  obj.deed=null
  player.seek=null
  player.flying=player.grounded=player.waterGuard=false
  player.waterRescue=0
  if(player.traffic)player.traffic.aboard=true
  arena.emit('board',player.eye.clone(),1,null,obj)
  return true
}
// Everything but the place where the player ends up.
function unseat(arena,player){
  const {craft}=player
  player.craft=null
  arena.physics.driven=null
  if(player.traffic)player.traffic.aboard=false
  player.velocity.set(0,0,0)
  player.liftSample=null
  return craft
}
export function alight(arena,player){
  if(!player.craft)return false
  const craft=unseat(arena,player)
  craft.handler.leave(arena,player,craft)
  arena.emit('alight',player.eye.clone(),1,null,craft.obj)
  return true
}
// Out through the hatch, up and away from what is about to blow up.
function eject(arena,player){
  const {obj}=player.craft
  const craft=unseat(arena,player)
  craft.thrown=true
  away.set(player.eye.x,Math.max(player.eye.y,obj.p.y+obj.s.y*.5)+3.4,player.eye.z)
  const spot=clearAerial(arena,away)
  if(spot)player.eye.copy(spot)
  player.velocity.copy(player.dir).setY(0).multiplyScalar(-9).setY(11)
  player.flying=true
  // Out of an aircraft one sinks slowly until a key is pressed, see Player.move().
  player.gliding=!!craft.wings
  player.arrival=Math.max(player.arrival,SHIELD)
  arena.emit('alight',player.eye.clone(),2,null,obj)
  return craft
}
const lost=({obj})=>!obj.body||!!obj.wrecked||!!obj.submerged||obj.hp<=0

// Damage in points of the vehicle. Whatever is left at zero blows up, and the
// player is out of it by then.
export function strikeCraft(arena,player,amount,p,dir=UP){
  const {craft}=player
  if(!craft||!(amount>0)||arena.rules?.invulnerable)return
  amount/=arena.perks?.hull??1
  craft.hp=Math.max(0,craft.hp-amount)
  craft.handler.hurt?.(arena,player,craft,amount,p,dir)
  if(craft.hp>0||player.craft!==craft)return
  const {obj,handler}=eject(arena,player)
  // Nobody is paid for the loss of their own tank.
  blame(arena,true,()=>{
    if(handler.wreck)handler.wreck(arena,obj,p,dir)
    else if(obj.military)arena.response?.damage(obj,p,Infinity,dir)
    else if(obj.vehicle)arena.wreck(obj)
  })
}
// A round, a shell or a missile of the city's forces, see Response.hurt().
export function shotAt(response,shot){
  const {arena,player}=response,{heavy,power,v}=shot
  response.hit=.54
  response.lastHurt=arena.time
  response.bearing=Math.atan2(-v.x,v.z)
  arena.emit('armor',player.eye.clone(),power??(heavy?1.5:.2))
  strikeCraft(arena,player,power?power*MISSILE:heavy?HEAVY:LIGHT,shot.p??player.eye,away.copy(v).normalize())
}

function read(input){
  const held=k=>Number(input.held(k))
  controls.side=clamp(held('KeyD')-held('KeyA')+(input.stickX||0),-1,1)
  controls.forward=clamp(held('KeyW')-held('KeyS')-(input.stickY||0),-1,1)
  controls.rise=held('Space')-held('KeyC')
  controls.boost=!!(held('ShiftLeft')||held('ShiftRight'))
  controls.fire=input.consumeFire()
  controls.second=!!held('Second')
  return controls
}
// The crosshair is the middle of the picture. Look along it from the camera, but
// only at what lies beyond the vehicle: a lamp post behind it is no target.
function takeAim(arena,player,craft){
  const {dir}=player,{aim,eye}=craft
  const clear=Math.max(0,start.subVectors(player.eye,eye).dot(dir))
  start.copy(eye).addScaledVector(dir,clear)
  // `range` is for those who look down from high up.
  const range=craft.range??RANGE,hit=arena.physics.ray(start,dir,range,craft.obj,true)
  const sea=waterPoint(start,dir,hit?.dist??range)
  aim.dist=sea?sea.distanceTo(start):hit?.dist??range
  aim.obj=sea?null:hit?.obj??null
  // X leads a target that moves, so the crosshair is beside it. The gun has to point
  // there at the distance of the target, not at the wall or the sky behind it. As long
  // as the view still swings over to it, what is under the crosshair counts.
  const marked=craft.mark?line.subVectors(craft.mark,start).dot(dir):0
  if(marked>line.length()*ON_MARK&&marked<aim.dist){aim.dist=marked;aim.obj=null}
  aim.p.copy(start).addScaledVector(dir,aim.dist)
}
// Yaw and pitch that put the crosshair on a point. The picture of a vehicle comes from
// a camera behind it that swings round with the view, so this closes in on the answer.
const TURNS=5,ON_MARK=.97
export function bearing({craft,eye},target){
  const way={yaw:0,pitch:0}
  lens.copy(eye)
  for(let i=craft?TURNS:1;i>0;i--){
    line.subVectors(target,lens).normalize()
    way.yaw=Math.atan2(-line.x,-line.z)
    way.pitch=Math.asin(clamp(line.y,-1,1))
    if(craft)lens.copy(craft.boom).applyQuaternion(rot(way.pitch,way.yaw)).add(eye)
  }
  return way
}

// One step of 60 Hz, in the place of player.move(). `input` is null while the map
// is open: the vehicle stops by itself then. Returns what arena.step() is told
// about the player.
export function drive(arena,player,input,dt){
  const {craft}=player
  player.arrival=Math.max(0,player.arrival-dt)
  if(arena.trafficGrid)arena.trafficGrid.player=player
  // After the shock wave of a reactor nothing answers for a moment.
  const {fire}=read(craft.numb>arena.time?idle:input??idle)
  if(lost(craft))eject(arena,player)
  else{
    // Every other step will do, but not for a shot.
    craft.beat=!craft.beat
    if(craft.beat||controls.fire||controls.second)takeAim(arena,player,craft)
    const before=craft.carry?headingOf(craft.obj.q):0,{yaw,pitch}=player
    craft.handler.step(arena,player,craft,controls,dt)
    if(craft.mark&&player.craft===craft){
      // The view belongs to X, whatever the road does.
      player.yaw=yaw
      player.pitch=pitch
      player.orient()
    }else if(craft.carry&&player.craft===craft){
      const turn=headingOf(craft.obj.q)-before
      player.yaw+=Math.atan2(Math.sin(turn),Math.cos(turn))*craft.carry
      player.orient()
    }
    if(player.craft===craft)player.velocity.copy(craft.v)
  }
  return command(player,fire)
}
// A tool fires from the seat at whatever is under the crosshair. Blades stay in
// the bag, and the trigger of a tank belongs to the tank.
function command(player,fire){
  const {craft,weapon}=player
  order.origin=player.eye
  order.weapon=weapon
  order.rate=player.rate
  order.fire=fire
  order.dir.copy(player.dir)
  if(craft){
    order.fire=fire&&!craft.armed&&!TOOLS[weapon]?.reach
    if(!craft.armed)order.dir.subVectors(craft.aim.p,player.eye).normalize()
  }
  return order
}

// The camera of one picture, after the interpolation is known. `age` is the time
// since the last picture.
export function look(arena,player,view,age){
  const {craft}=player
  if(!craft)return
  view.age=age
  craft.handler.view(player,craft,view,arena)
  craft.eye.copy(view.eye)
  craft.boom.subVectors(view.eye,player.eye).applyQuaternion(inverse.copy(view.q).invert())
  craft.mark=null
}
