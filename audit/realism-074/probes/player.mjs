// Run from the project root using the audit resource guard.
// Test the actual 60 Hz simulation. No renderer, audio, HUD, or synthetic hits.
import {Arena} from '../../../src/game/arena.js'
import {Physics,stepSize as dt} from '../../../src/game/physics.js'
import {Player} from '../../../src/game/player.js'
import {Crowd} from '../../../src/game/crowd.js'
import {Response} from '../../../src/game/response.js'
import {destination,relocate} from '../../../src/game/navigation.js'
import {vec,FORWARD, MAT} from '../../../src/game/common.js'

await Physics.ready()
const round=n=>+n.toFixed(5)
const xyz=p=>p.toArray().map(round)
const noKeys={held:()=>false,stickX:0,stickY:0}
const boost={...noKeys,held:k=>k==='KeyW'||k==='ShiftLeft'}
const player=new Player()
const out={stepSeconds:dt}
const events=[]
const arena=new Arena('free',(name,p,size=1,dir,obj)=>{
  if(name==='spark'||name==='pierce')events.push({name,point:xyz(p)})
  if(name!=='slabLand'){
    arena.crowd?.event(name,p,size,dir,obj)
    arena.response?.event(name,p,size)
  }
})
try{
  arena.crowd=new Crowd(arena)
  arena.response=new Response(arena,player)
  const step=(weapon=0,fire=false)=>{
    player.move(dt,noKeys,arena)
    arena.step(dt,{origin:player.eye,dir:player.dir,weapon,fire})
    arena.crowd.step(dt,player.eye,player)
    arena.score.tick(dt)
  }
  // Choose an unmodified starting vehicle with room to keep travelling.
  // The actual street placement and clearance checks must accept the position.
  const car=arena.cars.find(c=>c.kind==='suv'&&c.velocity>=8&&c.street<15&&c.p.z<160&&c.p.z>-160)
  const forward=FORWARD.clone().applyQuaternion(car.q)
  const goal=car.p.clone().addScaledVector(forward,7).add(vec(.2,0,0))
  const target=destination(arena,goal.x,goal.z,'street')
  if(!relocate(arena,player,target)||player.flying)throw Error('Street landing failed')
  // Remove post-travel grace to make sure it does not explain an overlap.
  player.arrival=0
  const eye=player.eye.clone()
  const inside=point=>{
    const local=point.clone().sub(car.p).applyQuaternion(car.q.clone().invert())
    return car.hulls.some(h=>{
      const p=local.clone().sub(h.p).applyQuaternion(h.q.clone().invert())
      return ['x','y','z'].every(k=>Math.abs(p[k])<h.s[k]*.5)
    })
  }
  const traffic=out.traffic={kind:car.kind,serial:car.serial,start:xyz(car.p),size:xyz(car.s),player:xyz(eye),
    initialSpeed:round(car.velocity),arrivalGrace:player.arrival,steps:90,eyeInside:0,torsoInside:0,peakHorizontalShift:0}
  for(let i=1;i<=traffic.steps;i++){
    step()
    traffic.peakHorizontalShift=Math.max(traffic.peakHorizontalShift,round(Math.hypot(player.eye.x-eye.x,player.eye.z-eye.z)))
    if(inside(player.eye)){
      traffic.eyeInside++
      traffic.firstEyeStep??=i
      traffic.lastEyeStep=i
      if(!traffic.firstInside)traffic.firstInside={eye:xyz(player.eye),vehicle:xyz(car.p),speed:round(car.velocity)}
    }
    if(inside(player.eye.clone().add(vec(0,-.74,0)))){
      traffic.firstOverlapStep??=i
      traffic.lastOverlapStep=i
      traffic.torsoInside++
    }
  }
  Object.assign(traffic,{end:xyz(car.p),endSpeed:round(car.velocity),endPlayer:xyz(player.eye),forwardDistance:round(car.p.clone().sub(eye).dot(forward))})
  // Insert two controlled, static 8 cm barriers well above the city.
  // Record boost travel, projectile stop and the first spark for each cutter pulse.
  const ph=arena.physics, makeWall=z=>ph.solid(vec(0,200,z),vec(10,10,.08),{kind:'ground'})
  const front=makeWall(-4),back=makeWall(-12)
  const reset=()=>{
    player.eye.set(0,200,0)
    player.yaw=player.pitch=0
    player.velocity.set(0,0,0)
    player.flying=true
    player.orient()
  }
  const sprint=()=>{
    reset()
    for(let i=0;i<30;i++)player.move(dt,boost,arena)
    return {travel:round(-player.eye.z),speed:round(player.velocity.length())}
  }
  const gun=()=>{
    reset()
    events.length=0
    for(let i=0;i<4;i++)step(4,i===0)
    return events.find(e=>e.name==='pierce')?.point??null
  }
  out.thinBarrier={thickness:.08,boostSteps:30,firstWall:sprint(),firstShot:gun()}
  ph.release(front)
  for(let i=0;i<30;i++)step(4,false)
  Object.assign(out.thinBarrier,{secondWall:sprint(),secondShot:gun()})
  const cutter=every=>{
    events.length=0
    step(1,false)
    const pulses=[]
    for(let i=0;i<60;i++){
      const before=events.length
      step(1,i%every===0)
      if(events.length>before)pulses.push(i)
    }
    return {pulses:pulses.length,firstFiveSteps:pulses.slice(0,5),firstHit:events[0]?.point}
  }
  out.cutter={steps:60,held:cutter(1),alternate:cutter(2)}
  ph.release(back)
  out.thinBarrier.noWall=sprint()
  // Controlled movement toward an unmodified parked vehicle.
  const parked=arena.cars.find(c=>!c.speed&&c.kind==='suv'&&c.p.z>-145&&c.p.z<145&&!c.active)
  const dir=FORWARD.clone().applyQuaternion(parked.q)
  const into=parked.p.clone().addScaledVector(dir,5).setY(1.735)
  const aim=dir.clone().negate()
  const check=ph.ray(into,aim,6)
  const walker=new Player()
  walker.eye.copy(into)
  walker.flying=false
  walker.yaw=Math.atan2(-aim.x,-aim.z)
  walker.pitch=0
  walker.orient()
  const startDistance=walker.eye.clone().sub(parked.p).dot(dir)
  for(let i=0;i<60;i++)walker.move(dt,boost,arena)
  const endDistance=walker.eye.clone().sub(parked.p).dot(dir)
  out.parked={kind:parked.kind,serial:parked.serial,initialRayHitsVehicle:check?.obj===parked,
    halfLength:round(parked.s.z*.5),initialDistance:round(startDistance),finalDistance:round(endDistance),eye:xyz(walker.eye),speed:round(walker.velocity.length())}
  // Compare grabbing a cylindrical antenna with the production fracture
  // fragments that still occupy the shaft's original positions.
  out.masts=[]
  for(const b of arena.city.towers){
    const mast=b.crown.find(a=>!a.cosmetic&&a.shape==='rod'&&a.mat===MAT.METAL&&a.s.y>7&&a.s.x>.16&&a.q.w>.999)
    if(!mast||mast.p.y>215)continue
    const origin=mast.p.clone().add(vec(0,0,8))
    const hit=ph.ray(origin,FORWARD,12,null,true)
    if(hit?.part!==mast||!hit.roof)continue
    if(!arena.grab(origin,FORWARD))throw Error('Pickup failed')
    const held=arena.held
    const pieces=[...arena.rubble].filter(o=>o.roofSpall&&o.originTower===b&&o.parts[0].shape==='rod'&&
      o.parts[0].mat===mast.mat&&o.s.x===mast.s.x&&o.s.z===mast.s.z&&
      Math.hypot(o.p.x-mast.p.x,o.p.z-mast.p.z)<.001&&Math.abs(o.p.y-mast.p.y)<mast.s.y*.5)
    out.masts.push({tower:[b.x,b.z],eye:xyz(origin),originalHeight:round(mast.s.y),stillMounted:b.crown.includes(mast),
      grabbedHeight:round(held.s.y),freeFragmentHeights:pieces.map(o=>round(o.s.y)),
      freeTotalHeight:round(pieces.reduce((sum,o)=>sum+o.s.y,0)),freeColliders:pieces.filter(o=>!!o.collider).length,
      grabbedCollider:!!held.collider,grabbedCenter:xyz(held.p)})
    arena.grab(origin,FORWARD)
    if(out.masts.length===3)break
  }
  console.log(JSON.stringify(out,null,2))
}finally{arena.dispose()}
