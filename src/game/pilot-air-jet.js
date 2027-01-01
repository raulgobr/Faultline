import R from '@dimforge/rapier3d-simd-compat'
import {Matrix4} from 'three'
import {vec,clamp,damp,lerp,UP} from './common.js'
import {gravity} from './physics.js'
import {WATER,onLand,waterPoint} from './world.js'
import {headingOf} from './pilot-tools.js'
import {poseGear} from './airframe.js'
import {ceilingOver,isSolid,knock,mountainAhead,steepest,tellEdge,turnBack} from './pilot-air-tools.js'

// How the player's jet flies. Nothing but this file moves it, so it can sweep the way
// ahead before every step: at 260 m/s it covers more than the thickness of a wall in
// one. It flies to where the player looks and banks into the turn like the jets of the
// air wing, only that it turns tighter than any real one, for the city is small.
export const LIFTOFF=62     // m/s from which the wings carry it
const SLOW=58,DRY=200,FULL=262 // m/s with the throttle closed, open, and with the afterburner
const STALL=60,LOST=34     // m/s: below the first the wings carry less, at the second nothing
const THRUST=11,BURNER=21,BRAKES=14 // m/s2 on the ground
const HASTE=.42             // how fast it gets to its speed in the air, per second
const TIGHT=1.35,WIDE=.8    // rad/s of its turns, slow and at full speed
const ROLL=4.4,SPIN=3.7     // rad/s into a turn, and with A or D
const STEEP=1.42            // radians of bank at most
const SPAN=4.9              // from its middle to the tip of a wing, which must not touch the ground
const HALF=2.44,NOSE=7.6    // from its middle to the wheels and to the tip of the nose
export const FEEL=90        // how far down it looks for the ground
const GEAR_BELOW=70,GEAR_SLOW=104
const SINKS=9.5             // m/s that the landing gear takes
const SCRAPE=.35,EDGE=.45   // seconds between two scrapes, and metres of a step it rolls over

export const jetState=()=>({ground:true,power:0,speed:0,yaw:null,pitch:0,bank:0,out:1,height:0,floor:0,scrape:0,brushed:null,
  boom:false,started:false,wall:null,sea:null,lift:0,over:0})

const f=vec(),d=vec(),right=vec(),above=vec(),perp=vec(),nose=vec(),top=vec(),from=vec(),down=vec(0,-1,0),basis=new Matrix4()
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a))

// Right and up of somebody who flies along f with level wings.
function frame(){
  right.crossVectors(f,UP)
  if(right.lengthSq()<1e-5)right.set(1,0,0)
  above.crossVectors(right.normalize(),f)
}
function pose(u,rise,bank){
  frame()
  top.copy(above).multiplyScalar(Math.cos(bank)).addScaledVector(right,Math.sin(bank))
  u.top.copy(top)
  nose.copy(f).multiplyScalar(Math.cos(rise)).addScaledVector(top,Math.sin(rise))
  top.multiplyScalar(Math.cos(rise)).addScaledVector(f,-Math.sin(rise))
  right.crossVectors(nose,top)
  u.q.setFromRotationMatrix(basis.makeBasis(right,top,nose.negate()))
}

// --- What is in the way -----------------------------------------------------
// The pilot gets out in time, see strikeCraft(). hangar.js does the rest with the jet.
function crash(craft,p,dir,wall,sea=null){
  const {flight:s}=craft
  s.wall=wall
  s.sea=sea
  craft.strike(Infinity,p.clone(),dir.clone())
  // Nothing happens to whoever cannot be hurt, and later it may be another wall.
  if(craft.hp>0)s.wall=s.sea=null
}
function meet(arena,craft,hit,speed,head){
  const {flight:s,obj:u}=craft,o=hit.obj
  if(o&&!isSolid(o)){
    // Each thing counts once, not on every step until it is out of the way.
    if(o===s.brushed&&arena.time<s.scrape)return false
    s.brushed=o
    s.scrape=arena.time+.8
    frame()
    from.copy(f).multiplyScalar(speed).addScaledVector(right,Math.sign(root.subVectors(o.p,u.p).dot(right)||1)*14)
    craft.strike(knock(arena,o,hit.p,from.clone()),hit.p,f.clone())
    return false
  }
  const into=speed*Math.max(0,-hit.normal.dot(f))
  if(into>(head?17:34)||head&&!s.ground){
    crash(craft,hit.p,f,hit)
    return true
  }
  // Along a wall, or against it at the speed of a walk.
  if(s.ground)s.speed*=-.25
  if(arena.time>=s.scrape){
    s.scrape=arena.time+SCRAPE
    arena.emit('impact',hit.p.clone(),3,hit.normal.clone(),u)
    arena.emit('spark',hit.p.clone(),2.6,hit.normal.clone())
    craft.strike(head?into*into*.6:60+into*3,hit.p,hit.normal.clone())
  }
  if(!s.ground)u.v.addScaledVector(hit.normal,into*1.3+6)
  return s.ground
}
// The line through the fuselage to the tip of the nose, then the whole wing in one
// piece: a mast fits between any number of single lines.
const wing=new R.Cuboid(4.75,.1,1.3),middle=vec(0,-.2,3.1),root=vec()
let targets=null,own=null
const inWay=c=>{
  const o=targets.get(c.handle)
  return !!o&&o!==own&&!o.rubble
}
function sweep(arena,craft,speed,dt){
  const {obj:u}=craft,{physics}=arena,pace=Math.abs(speed),step=pace*dt
  if(speed<0)f.negate()
  const hit=physics.ray(u.p,f,NOSE+step,u)
  let stopped=!!hit&&meet(arena,craft,hit,pace,true)
  if(!stopped&&craft.hp>0){
    targets=physics.targets
    own=u
    root.copy(middle).applyQuaternion(u.q).add(u.p)
    const side=physics.scene.castShape(root,u.q,f,wing,0,step,true,undefined,undefined,undefined,u.body,inWay)
    const obj=side&&targets.get(side.collider.handle)
    targets=own=null
    if(obj){
      const {witness1:p,normal1:n}=side
      stopped=meet(arena,craft,{obj,p:vec(p.x,p.y,p.z),normal:vec(n.x,n.y,n.z),dist:side.time_of_impact},pace,false)
    }
  }
  if(speed<0)f.negate()
  return stopped
}

// --- On its wheels ----------------------------------------------------------
// A car is lower than the wings and the nose. It meets the legs of the gear.
const LEGS=[-1.15,0,1.15],SHIN=.7
function sweepLegs(arena,craft,speed,dt){
  const {obj:u,flight:s}=craft
  if(speed<=0)return false
  frame()
  for(const x of LEGS){
    from.copy(u.p).addScaledVector(right,x).addScaledVector(f,1.4).y=s.floor+SHIN
    const hit=arena.physics.ray(from,f,1.3+speed*dt,u)
    if(hit&&(meet(arena,craft,hit,speed,false)||craft.hp<=0))return true
  }
  return false
}
// Only what stays where it is can carry it: not the wreck that it rolls over.
function floorBelow(arena,craft,ahead){
  from.copy(f).multiplyScalar(ahead).add(craft.obj.p)
  const hit=arena.physics.ray(from,down,HALF+1.5,craft.obj)
  if(!hit||hit.normal.y<.6)return null
  return hit.obj&&!isSolid(hit.obj)?craft.flight.floor:hit.p.y
}
function roll(arena,player,craft,controls,dt){
  const {obj:u,flight:s}=craft
  let speed=s.speed+((controls.boost&&s.power>.05?BURNER:THRUST)*s.power-s.speed*Math.abs(s.speed)*.0005)*dt
  if(controls.forward<0)speed=speed>0?Math.max(0,speed-BRAKES*dt):Math.max(-4,speed-3*dt)
  else speed-=Math.sign(speed)*Math.min(Math.abs(speed),.5*dt)
  const pace=Math.abs(speed),most=clamp(pace/5,0,1)*lerp(1,.2,clamp((pace-6)/60,0,1))
  const rate=controls.side?-controls.side*most:clamp(wrap(player.yaw-s.yaw)*2,-most,most)
  s.yaw=wrap(s.yaw+rate*dt*Math.sign(speed||1))
  s.speed=speed
  // The nose comes up first, then the wings carry.
  const wants=controls.rise>0||player.pitch>.07||speed>LIFTOFF+34
  craft.warning=controls.rise>0&&speed<LIFTOFF?'Too slow to lift off':''
  s.lift=damp(s.lift,speed>LIFTOFF*.86&&wants?.17:0,3.4,dt)
  f.set(-Math.sin(s.yaw),0,-Math.cos(s.yaw))
  // Cars that only follow their lane become solid when something comes close.
  arena.physics.guides?.near(u.p,7+pace*dt)
  arena.physics.woods?.near(u.p,7+pace*dt)
  if(sweep(arena,craft,speed,dt)||sweepLegs(arena,craft,speed,dt)||craft.hp<=0)return
  u.p.addScaledVector(f,s.speed*dt)
  const front=floorBelow(arena,craft,2.2),back=floorBelow(arena,craft,-2.6)
  if(front===null&&back===null)return leaveGround(craft,-1)
  const floor=Math.max(front??-Infinity,back??-Infinity),slope=front===null||back===null?0:Math.atan2(front-back,4.8)
  if(floor-s.floor>EDGE&&speed>9)craft.strike((floor-s.floor)*speed*3,u.p.clone(),UP)
  s.floor=floor
  s.height=0
  u.p.y=damp(u.p.y,(front===null||back===null?floor:(front+back)*.5)+HALF,18,dt)
  s.pitch=damp(s.pitch,slope,8,dt)
  if(s.lift>.11&&speed>LIFTOFF)return leaveGround(craft,2.6)
  u.v.copy(f).multiplyScalar(s.speed)
  u.stick.pitch=s.lift*5
  u.stick.roll=0
  u.load=1
  pose(u,s.pitch+s.lift,0)
}
function leaveGround(craft,climb){
  const {obj:u,flight:s}=craft
  s.ground=false
  s.bank=0
  u.v.set(-Math.sin(s.yaw),0,-Math.cos(s.yaw)).multiplyScalar(s.speed).setY(climb)
}

// --- In the air -------------------------------------------------------------
// Turns v towards d. The wings pull, so the turn only comes as far as the jet is banked.
function turn(craft,controls,speed,grip,dt){
  const {obj:u,flight:s}=craft
  const cos=clamp(f.dot(d),-1,1)
  perp.copy(d).addScaledVector(f,-cos)
  // Whoever looks back over the tail gets a level turn, and it stays with its side.
  if(cos<-.8)perp.copy(right).multiplyScalar(Math.sign(Math.abs(s.bank)>.2?s.bank:perp.dot(right))||1)
    .addScaledVector(above,clamp((d.y-f.y)*2,-1,1)).normalize()
  else if(perp.lengthSq()<1e-6)perp.set(0,0,0)
  else perp.normalize()
  const most=lerp(TIGHT,WIDE,clamp((speed-SLOW)/(FULL-SLOW),0,1))*grip,pull=Math.min(most,Math.acos(cos)*2.7)*speed
  let across=perp.dot(right)*pull,climb=perp.dot(above)*pull
  // Below the ceiling levelling out comes first, and the turn takes what is left.
  if(s.over>0){
    climb=Math.min(climb,-Math.min(1,s.over*4)*most*speed)
    across*=Math.max(0,1-s.over*4)
  }
  // The last metres above the runway: it sinks more and more slowly. With the throttle
  // closed it also settles when the pilot already looks along the runway.
  if(s.out>.8&&s.height<30){
    if(u.v.y<0&&s.height<15)climb=Math.max(climb,clamp((-1.6-s.height*.65-u.v.y)*4,0,34)*grip)
    if(controls.forward<0&&d.y<.1)climb=Math.min(climb,Math.max(-12,(-1.2-Math.min(s.height,15)*.45-u.v.y)*4))
  }
  const steep=Math.min(STEEP,Math.asin(clamp((s.height+HALF-1.5)/SPAN,0,1)))
  const wanted=clamp(Math.atan2(across,gravity+Math.max(climb,-.4*gravity)),-steep,steep)
  const rolling=controls.side?controls.side*SPIN:clamp(wrap(wanted-s.bank)*5.5,-ROLL,ROLL)
  s.bank=wrap(s.bank+rolling*dt)
  // Low over a car or a wall it has to keep its wings level, and slips round the bend.
  const share=Math.abs(across)<.5||!wanted?1:clamp(Math.sin(s.bank)/Math.sin(wanted),0,1)
  u.v.addScaledVector(right,across*share*dt).addScaledVector(above,climb*dt).setLength(speed)
  if(grip<1)u.v.y-=gravity*(1-grip)*1.4*dt
  u.load=1+Math.hypot(across*share,climb)/gravity
  u.stick.pitch=damp(u.stick.pitch,clamp(climb/60,-1,1),8,dt)
  u.stick.roll=damp(u.stick.roll,rolling/ROLL,9,dt)
  craft.warning=grip<.86?'Stall':s.height<45&&u.v.y<-18&&u.v.y*2.2<-s.height||mountainAhead(u.p,u.v)?'Pull up':''
}
function soar(arena,player,craft,controls,dt){
  const {obj:u,flight:s}=craft
  let speed=Math.max(8,u.v.length())
  f.copy(u.v).divideScalar(speed)
  frame()
  const best=arena.perks?.speed??1,brake=controls.forward<0&&s.power<.02
  // With the wheels out it comes in at a speed that still carries it.
  const target=controls.boost?FULL*best:brake&&s.out<.5?SLOW-8:lerp(SLOW,DRY*best,s.power)
  speed+=(clamp((target-speed)*HASTE,-24,30)-gravity*.7*f.y)*dt
  d.copy(player.dir)
  // It takes a moment to follow, and climbs on meanwhile.
  const room=steepest(u.p.y+Math.max(0,u.v.y)*.42,speed/WIDE*1.15,ceilingOver(u.p.z))
  s.over=f.y-room
  if(d.y>room){
    d.y=room
    d.normalize()
    if(room<.3)tellEdge(arena,craft,true)
  }
  if(turnBack(u.p,u.v,d,speed/WIDE)>.35)tellEdge(arena,craft)
  // Too slow to hold the nose up: it sinks, and that brings the speed back.
  const grip=clamp((speed-LOST)/(STALL-LOST),0,1)**1.5
  if(grip<1){
    d.y=Math.min(d.y,lerp(-.45,1,grip*grip))
    d.normalize()
  }
  turn(craft,controls,speed,grip,dt)
  speed=u.v.length()
  f.copy(u.v).divideScalar(speed)
  s.speed=speed
  if(sweep(arena,craft,speed,dt)||craft.hp<=0)return
  if(touch(arena,craft,speed,dt))return
  u.p.addScaledVector(u.v,dt)
  f.copy(u.v).normalize()
  s.yaw=headingOf(u.q)
  pose(u,.02+.014*clamp(u.load,0,8)+.1*clamp(1.5-speed/STALL,0,1),s.bank)
}
// The ground, a roof or the sea below it. Returns true if it did not fly on.
function touch(arena,craft,speed,dt){
  const {obj:u,flight:s}=craft,hit=arena.physics.ray(u.p,down,FEEL,u),dry=onLand(u.p.x,u.p.z)
  s.height=Math.min(hit?hit.dist:FEEL+HALF,dry?Infinity:u.p.y-WATER)-HALF
  const sink=-u.v.y
  if(s.height>sink*dt+.03||sink<0)return false
  if(!hit||!dry&&hit.p.y<WATER+.2){
    const sea=waterPoint(u.p,f,60)??from.set(u.p.x,WATER,u.p.z).clone()
    crash(craft,sea,f,null,sea)
    return true
  }
  const upright=Math.abs(s.bank)
  if(hit.normal.y>.8&&s.out>.85&&sink<SINKS&&upright<.62)return land(arena,craft,hit,sink)
  if(sink>15||upright>1.1||hit.normal.y<.6){
    crash(craft,hit.p,f,hit)
    return true
  }
  // On its belly it bounces off once or twice.
  u.p.y=hit.p.y+HALF
  u.v.y=sink*.4+4
  arena.emit('spark',hit.p.clone(),3,UP)
  arena.emit('impact',hit.p.clone(),3.6,UP,u)
  craft.strike(75+sink*4,hit.p,UP)
  return craft.hp<=0
}
function land(arena,craft,hit,sink){
  const {obj:u,flight:s}=craft
  s.ground=true
  s.speed=Math.hypot(u.v.x,u.v.z)
  s.yaw=Math.atan2(-u.v.x,-u.v.z)
  s.floor=hit.p.y
  s.pitch=s.lift=s.bank=u.v.y=0
  u.p.y=hit.p.y+HALF
  arena.emit('impact',hit.p.clone(),clamp(1.4+sink*.25,1.6,3.4),UP,u)
  arena.emit('trackDust',hit.p.clone(),2,u.v,u)
  if(sink>6.5)craft.strike((sink-6.5)*24,hit.p,UP)
  return false
}

export function flyJet(arena,player,craft,controls,dt){
  const {obj:u,flight:s}=craft
  if(!s.started){
    s.started=true
    s.yaw=headingOf(u.q)
    s.floor=u.p.y-HALF
    arena.emit('jetStart',u.p.clone(),1,null,u)
  }
  s.power=clamp(s.power+controls.forward*dt*(controls.forward<0?1.1:.65),0,1)
  if(s.ground)roll(arena,player,craft,controls,dt)
  else soar(arena,player,craft,controls,dt)
  if(player.craft!==craft)return
  const wanted=s.ground||s.height<GEAR_BELOW&&s.speed<GEAR_SLOW?1:0
  s.out=clamp(s.out+Math.sign(wanted-s.out)*Math.min(Math.abs(wanted-s.out),dt*.9),0,1)
  poseGear(u,s.out)
  const burning=controls.boost&&(!s.ground||s.power>.05)
  u.burner=damp(u.burner,burning?1:s.power*.22,burning?5:2.6,dt)
  if(s.speed>FULL-9&&!s.boom){
    s.boom=true
    arena.emit('sonicBoom',u.p.clone(),1,f.clone(),u)
  }else if(s.speed<DRY)s.boom=false
  craft.speed=s.speed
  craft.throttle=Math.max(s.power,burning?1:0)
  u.speed=0
  u.body.setNextKinematicTranslation(u.p)
  u.body.setNextKinematicRotation(u.q)
}
