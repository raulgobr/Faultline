import { ID, MAT as M, TAU, UP, clamp, link, part, quat, rot, vec } from './common.js'
import {wheelParts} from './automotive-wheels.js'
import {patrol} from './automotive-patrol.js'
import {engine} from './fleet-engine.js'
import {fighter,poseFighter} from './fighter-model.js'
import {armyTruck,poseTruck,TRUCK_SIZE} from './army-truck.js'
import {ambulance,showRoom} from './ambulance.js'
import {carrier} from './fleet-apc.js'
import {tank} from './fleet-tank.js'
import {serviceCabin} from './cabin-parts.js'
import {advanceBelts} from './tank-belt.js'
import {helicopter} from './fleet-helicopter.js'
import {dozer,dumper,DOZER_SIZE,DUMPER_SIZE} from './areas/quarry-fleet.js'
import {tractor,combine,TRACTOR_SIZE,COMBINE_SIZE} from './farm-machines.js'
import {groomer,GROOMER_SIZE} from './areas/highmoor-fleet.js'
import {worksVan,WORKS_SIZE,WORKS_MASS} from './repairs-van.js'

const STEEL=0x9ea5a8, GLASS=0x193043, X=vec(1,0,0)
const steering=quat()

// Traverse, elevation slew, depression and maximum elevation in radians.
const mounts={
  tank:[.79,.42,-.145,.40],
  apc:[1.47,.96,-.24,.98],
  helicopter:[2.38,1.79,-1.47,.39]
}

const models={
  patrol:[2.03,1.66,4.92,1.94,m=>patrol(m,wheel)],
  engine:[2.48,3.54,10.6,26.8,m=>engine(m,wheel)],
  apc:[2.88,2.95,7.15,19.5,m=>carrier(m,wheel)],
  tank:[3.52,2.72,7.6,57.6,tank],
  helicopter:[2.85,3.7,10.8,7.95,helicopter],
  fighter:[9.96,4.88,15.06,11.8,fighter],
  truck:[...TRUCK_SIZE,11.5,armyTruck],
  tractor:[...TRACTOR_SIZE,6.2,tractor],
  combine:[...COMBINE_SIZE,14.5,combine],
  ambulance:[2.2,2.8,6.6,4.6,m=>ambulance(m,wheel)],
  dumper:[...DUMPER_SIZE,60,m=>dumper(m,wheel)],
  dozer:[...DOZER_SIZE,38,dozer],
  groomer:[...GROOMER_SIZE,9.5,groomer],
  works:[...WORKS_SIZE,WORKS_MASS,m=>worksVan(m,wheel)]
}

// Large turned and domed parts get the fine cylinder and sphere.
const smoother=(shape,size)=>size<.3?shape:shape==='drum'?'barrel':shape==='ball'?'orb':shape

// Design dimensions use the road as y=0. Each joint keeps the original
// local offsets of its children so recoil and rotor motion never accumulate
// distortion. Collision volumes stay attached to the main chassis.
export function buildUnit(kind) {
  const [w,h,d,mass,model]=models[kind]
  const u={kind,s:vec(w,h,d),mass,parts:[],hulls:[],wheels:[],strobes:[],rig:[],
    travel:0,turnAngle:0,ladderPitch:0,rotorSpeed:0,rotorAngle:0}
  const center=vec(0,h*.5,0)
  let parent
  const add=a=>{
    a.p.sub(center)
    u.parts.push(a)
    if(parent){
      parent.children.push({a,p:a.p.clone().sub(parent.origin),q:a.q})
      a.q=a.q.clone()
    }
    return a
  }
  const box=(x,y,z,sx,sy,sz,c,m=M.PLAIN,q=ID,shape='box')=>add(part(x,y,z,sx,sy,sz,c,m,q,smoother(shape,Math.max(sx,sz))))
  const line=(a,b,t,c,m=M.METAL,shape='rod')=>add(link(vec(...a),vec(...b),t,c,m,shape))
  const hull=(x,y,z,sx,sy,sz,weight,q=ID)=>u.hulls.push({p:vec(x,y,z).sub(center),q,s:vec(sx,sy,sz),weight})
  const joint=(x,y,z,create)=>{
    const origin=vec(x,y,z).sub(center)
    const rest=parent?origin.clone().sub(parent.origin):origin.clone()
    const node={origin,rest,parent,children:[],rotation:quat(),shift:vec(),p:vec(),q:quat()}
    u.rig.push(node)
    parent=node
    create()
    parent=node.parent
    return node
  }
  const muzzle=(x,y,z)=>{
    const p=vec(x,y,z).sub(center)
    if(parent)p.sub(parent.origin)
    u.hardpoint={parent,p}
  }
  const flash=(x,y,z,sx,sy,sz,c,group=0,q=ID,shape='box')=>{
    const a=box(x,y,z,sx,sy,sz,c,M.GLOW,q,shape)
    u.strobes.push({a,c,group})
  }
  model({u,box,line,hull,joint,muzzle,flash,wheel})
  if(u.wheels.length&&!u.belts){
    // The midpoint of a tandem rear axle acts as its steering pivot.
    let rear=0,count=0
    for(const j of u.wheels)if(j.origin.z>0){rear+=j.origin.z;count++}
    for(const j of u.wheels)if(j.origin.z<0){
      j.wheelbase=rear/count-j.origin.z
      j.steer=0
      j.travel=0
    }
  }
  // Seats and driver, drawn behind the panes of the cab when near.
  u.inside=serviceCabin(kind,h*.5)
  if(u.inside)for(const a of u.parts)if(a.mat===M.GLASS&&a.param===2)a.cabin=u.inside[0].cabin
  // A few panels have a lighter twin that takes over with distance.
  u.distant=u.parts.filter(a=>a.far||!a.near&&!a.tread&&(a===u.sightGlass||a.mat===M.GLOW||
    a.mat===M.GLASS||a.mat===M.TIRE||a.shape==='rim'||Math.max(a.s.x,a.s.y,a.s.z)>.65))
  u.parts=u.full=u.parts.filter(a=>!a.far)
  return u
}

function pose(j) {
  j.p.copy(j.rest).add(j.shift)
  j.q.copy(j.rotation)
  if(j.parent){
    j.p.applyQuaternion(j.parent.q).add(j.parent.p)
    j.q.premultiply(j.parent.q)
  }
  for(const {a,p,q} of j.children){
    a.p.copy(p).applyQuaternion(j.q).add(j.p)
    a.q.multiplyQuaternions(j.q,q)
  }
}

// Read the actual chassis turn, including lane changes. This only poses
// the model and never feeds steering or wheel speed back into the route.
function runningGear(u,dt,distance){
  const q=u.q
  const yaw=q?Math.atan2(2*(q.x*q.z+q.w*q.y),1-2*(q.x*q.x+q.y*q.y)):0
  let turn=yaw-(u.chassisYaw??yaw)
  u.chassisYaw=yaw
  if(turn>Math.PI)turn-=TAU
  if(turn< -Math.PI)turn+=TAU
  u.turnAngle+=turn
  if(u.belts)advanceBelts(u)
  const response=1-Math.exp(-dt*13)
  for(const wheel of u.wheels){
    // Positive yaw turns left. The right belt and wheels then cover
    // additional ground equal to their lateral offset times the yaw.
    const x=wheel.origin.x
    if(!wheel.wheelbase){
      wheel.rotation.setFromAxisAngle(X,-(u.travel+x*u.turnAngle)/wheel.radius)
      continue
    }
    // Ackermann steering gives the inside wheel the tighter turn. Both
    // front axles on the carrier share the same instantaneous turn centre.
    const along=distance+x*turn,across=wheel.wheelbase*turn
    const target=distance>.0001?clamp(Math.atan2(across,along),-.61,.61):0
    wheel.steer+=(target-wheel.steer)*response
    wheel.travel+=(u.reversing?-1:1)*Math.hypot(along,across)
    wheel.rotation.setFromAxisAngle(X,-wheel.travel/wheel.radius)
      .premultiply(steering.setFromAxisAngle(UP,wheel.steer))
  }
}

export function updateUnit(u,dt,time,dir) {
  const alive=!(u.hp<=0)
  const speed=alive?u.speed||0:0
  const fired=alive?clamp(u.fired||0,0,1):0
  const yaw=dir?Math.atan2(-dir.x,-dir.z):0
  const pitch=dir?Math.asin(clamp(dir.y,-1,1)):0
  // Keep the original outer budget while avoiding rapid detail swaps at
  // the boundary when the unit or camera rocks back and forth.
  if(alive&&u.rear)showRoom(u)
  if(alive)u.parts=u.viewDistance>(u.parts===u.distant?59:65)?u.distant:u.full
  u.travel+=(u.reversing?-1:1)*dt*speed
  if(alive&&u.wheels.length)runningGear(u,dt,dt*speed)
  if(u.turret && alive){
    const [pan,tilt,low,high]=u.mount??mounts[u.kind]??mounts.apc
    const chin=u.kind==='helicopter'
    const traverse=chin?clamp(yaw,-1.91,1.91):yaw
    // The stabilizer takes up slack before the firing solution settles.
    // Apply this before the slew limit, including on an aborted shot.
    const brace=u.settle??0
    const elevation=clamp(pitch+brace*.023,low,high)
    if(u.sightGlass){
      u.sightGlass.mat=u.settleAt?M.GLOW:M.GLASS
      u.sightGlass.color=u.settleAt?0xff9434:GLASS
    }
    // An unmounted display model may be posed directly. Deployed units
    // start facing forward and only traverse along the shortest legal arc.
    u.traverse??=u.q?0:traverse
    u.elevation??=u.q?0:elevation
    const delta=traverse-u.traverse
    const turn=chin?delta:Math.atan2(Math.sin(delta),Math.cos(delta))
    u.traverse+=clamp(turn,-dt*pan,dt*pan)
    u.elevation+=clamp(elevation-u.elevation,-dt*tilt,dt*tilt)
    u.turret.rotation.setFromAxisAngle(UP,u.traverse)
    u.gun.rotation.setFromAxisAngle(X,u.elevation)
    u.mantlet?.rotation.copy(u.gun.rotation)
    u.gun.shift.set(0,0,fired*u.recoil+brace*.103).applyQuaternion(u.gun.rotation)
  }
  if(u.ladder && alive) {
    const target=Math.abs(speed)<.8?clamp(pitch*.56,0,.54):0
    u.ladderPitch+=clamp(target-u.ladderPitch,-dt*.32,dt*.26)
    u.ladder.rotation.setFromAxisAngle(X,u.ladderPitch)
    u.nozzle.rotation.copy(u.ladder.rotation).invert().multiply(rot(pitch,yaw))
  }
  if(u.rotor) {
    u.rotorSpeed=alive&&!u.rotorShed?27.7*(u.rotorPower??1):u.rotorSpeed*Math.exp(-dt*(u.rotorShed?3.8:.86))
    if(u.rotorSpeed<.01)u.rotorSpeed=0
    u.rotorAngle=(u.rotorAngle+dt*u.rotorSpeed)%(TAU*5)
    u.rotor.rotation.setFromAxisAngle(UP,u.rotorAngle)
    u.tailRotor.rotation.setFromAxisAngle(X,-u.rotorAngle*4.8)
    if(alive)for(const door of u.doors) {
      const turn=door.side*clamp(-yaw*door.side,.88,2.04)
      door.rotation.copy(rot(clamp(pitch,-.3,.38),-turn))
    }
  }
  if(u.surfaces)poseFighter(u,dt)
  if(u.gate&&alive)poseTruck(u,dt)
  const beat=Math.floor(time*15)%10
  for(const {a,c,group} of u.strobes) {
    const on=alive && !u.offDuty && !u.dark && (group===2?beat===0:group===3?beat===2||beat===7:
      group===0?beat===0||beat===2:beat===5||beat===7)
    a.mat=on?M.GLOW:M.PLAIN
    a.color=on?c:(c&0xfcfcfc)>>>2
  }
  for(const j of u.rig)pose(j)
  const {p,parent}=u.hardpoint
  return parent?p.clone().applyQuaternion(parent.q).add(parent.p):p.clone()
}

// A separated blade travels with the moving shaft. Sweep only the four
// real tips and the final blade spans, so empty air between blades is free.
export function rememberRotor(u){
  if(u.rotorShed||!u.blades?.length)return
  const frame=u.rotorFrame??={p:vec(),q:quat(),angle:0}
  frame.p.copy(u.p)
  frame.q.copy(u.q)
  frame.angle=u.rotorAngle
}

export function strikeRotor(arena,u){
  if(u.rotorShed||!u.blades?.length)return
  const old=u.rotorFrame
  if(!old){rememberRotor(u);return}
  const da=(u.rotorAngle-old.angle+TAU*5)%(TAU*5)
  const steps=Math.max(1,Math.min(6,Math.ceil((da+old.q.angleTo(u.q))/.205)))
  const pose=quat(),hub=vec(),tip=vec(),last=vec(),dir=vec()
  const trace=()=>{
    const length=dir.subVectors(tip,last).length()
    return length>.0001&&arena.physics.ray(last,dir.multiplyScalar(1/length),length,u)
  }
  for(let i=0;i<u.blades.length;i++){
    const blade=u.blades[i][0]
    const radius=Math.hypot(blade.p.x,blade.p.z)+blade.s.z*.5
    for(let k=0;k<=steps;k++){
      const t=k/steps,a=old.angle+da*t+i*TAU*.25
      pose.copy(old.q).slerp(u.q,t)
      hub.copy(old.p).lerp(u.p,t)
      tip.set(radius*Math.sin(a),blade.p.y,radius*Math.cos(a)).applyQuaternion(pose).add(hub)
      let hit=k&&trace()
      if(!hit&&k===steps){
        last.set(.82*Math.sin(a),blade.p.y,.82*Math.cos(a)).applyQuaternion(pose).add(hub)
        hit=trace()
      }
      if(hit){
        u.rotorPower=0
        shedRotor(arena,u)
        arena.emit('impact',hit.p,2.4,hit.normal)
        arena.emit('spark',hit.p,1.7,hit.normal)
        return true
      }
      last.copy(tip)
    }
  }
  rememberRotor(u)
  return false
}

// The blades carry their tip markings with them. Compute the velocity at
// each blade center from both rotations: the tumbling airframe and the shaft.
export function shedRotor(arena,u) {
  if(!u.body || !u.blades?.length || u.rotorShed)return
  u.rotorShed=true
  const cut=new Set(u.blades.flat())
  const kept=a=>!cut.has(a)
  u.full=u.full.filter(kept)
  u.parts=u.full
  u.distant=u.distant.filter(kept)
  u.plain=u.plain?.filter(kept)
  u.rotor.children=u.rotor.children.filter(({a})=>kept(a))
  const mass=.073
  const center=vec().copy(u.body.worldCom())
  const motion=vec().copy(u.body.linvel())
  const tumble=vec().copy(u.body.angvel())
  const hub=u.rotor.origin.clone().applyQuaternion(u.q).add(u.p)
  const spin=UP.clone().applyQuaternion(u.q).multiplyScalar(u.rotorSpeed)
  const balance=vec()
  arena.physics.shedMass(u,mass*u.blades.length)
  for(const pieces of u.blades){
    const blade=pieces[0], inverse=blade.q.clone().invert()
    const parts=pieces.map(a=>({...a,p:a.p.clone().sub(blade.p).applyQuaternion(inverse),
      q:inverse.clone().multiply(a.q)}))
    const p=blade.p.clone().applyQuaternion(u.q).add(u.p)
    const q=u.q.clone().multiply(blade.q)
    const s=blade.s.clone()
    s.y=.11
    const shard={kind:'rubble',active:true,rubble:true,mass,p,q,s,parts,bladeOwner:u.order}
    const drift=vec().crossVectors(tumble,p.clone().sub(center))
      .add(vec().crossVectors(spin,p.clone().sub(hub)))
    balance.addScaledVector(drift,-mass)
    arena.addRubble(shard,motion.clone().add(drift),false)
    shard.body.setAngvel(tumble.clone().add(spin),true)
    shard.body.setLinearDamping(.85)
    shard.body.setAngularDamping(1.38)
  }
  u.blades.length=0
  u.body.applyImpulse(balance,true)
  arena.emit('spark',hub,2.4,UP.clone().applyQuaternion(u.q))
}

const placed=(box,a,shape=a.shape)=>box(a.p.x,a.p.y,a.p.z,a.s.x,a.s.y,a.s.z,a.color,a.mat,a.q,shape)
// A light twin takes the place of a tyre or a barrel in the distance.
function twinned(box,a,far){
  placed(box,a).near=true
  placed(box,a,far).far=true
}
function wheel({u,box,joint},side,x,z,r,width,colour=STEEL,look={face:'steel',rim:.6}) {
  const {tyre,barrel,disc}=wheelParts(side*x,r,z,r,width,{...look,colour})
  // The barrel holds the brakes: behind the front axle it stands still.
  if(z>=0)twinned(box,barrel,'rimFar')
  const j=joint(side*x,r,z,()=>{
    twinned(box,tyre,'tyreFar')
    if(z<0)twinned(box,barrel,'rimFar')
    placed(box,disc)
  })
  j.radius=r
  u.wheels.push(j)
}
