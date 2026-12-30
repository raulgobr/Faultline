import R from '@dimforge/rapier3d-simd-compat'
import {vec,quat,clamp,damp,UP} from './common.js'
import {gravity} from './physics.js'

// A heavy hull on springs. Rays under the tracks find the ground and carry it, so
// it climbs a kerb or a heap, dives into a crater and rocks when the gun fires.
// The solver only sees the hull above the tracks: it hits walls and shoves cars.
//   feet       [x, [z...]] places of the springs on one side, in metres
//   hip        where the rays start above the ground, sag  how far the springs give at rest
//   cruise, boost, back  top speeds in m/s, pivot  turn on the spot in rad/s
//   engine     m/s² at most, power  m²/s³ from there on
//   nose       outline of the hull from the side: [z, y] above the ground
export const chassis={
  tank:{feet:[1.43,[-2.95,-1.48,0,1.48,2.95]],hip:.98,sag:.1,cruise:10.5,boost:14.6,back:5.2,pivot:.78,twist:2.1,
    engine:3.9,power:23,brake:7.2,width:3.42,
    nose:[[-2.72,.42],[-3.62,1.02],[-3.3,1.5],[3.6,1.52],[3.68,.95],[2.78,.42]],
    top:[[0,2.02,-.07],[2.85,.86,3.62]]},
  apc:{feet:[1.27,[-2.395,-1.082,1.048,2.393]],hip:1.05,sag:.12,cruise:14,boost:19.5,back:6,pivot:.55,twist:2.3,
    engine:4.6,power:42,brake:8.4,width:2.8,
    nose:[[-2.75,.56],[-3.6,1.1],[-3.1,1.75],[3.45,1.9],[3.5,.95],[2.9,.56]],
    top:[[0,2.36,-.25],[2.3,.82,3.6]]}
}
// Shares of the full speed. Heaps slow a vehicle down, the open road does not.
const ROUGH={ruin:.42,section:.4,rubble:.5,falling:.4,tower:.55}
const GRIP=.92            // sideways and lengthwise friction of the tracks
const MOST=4.4            // a spring takes this many times its load at rest
const SOLID=2,CHIP=64
// Everything that can carry it. Chips and light debris disappear under the tracks.
const GROUND=(1<<16)|(1|2|4|16)
const HULL=(SOLID<<16)|(0xffff&~CHIP)

const p=vec(),q=quat(),com=vec(),v=vec(),w=vec()
const fwd=vec(),up=vec(),right=vec(),normal=vec(),along=vec(),across=vec()
const foot=vec(),arm=vec(),push=vec(),down=vec(),hitNormal=vec()
const ray=new R.Ray(foot,down)

// Exchange the boxes that a parked or guided vehicle is made of for a hull with a
// bow that slides up on things, and take the solver's hands off the tracks.
export function mountHull(arena,u,velocity){
  const {physics}=arena,spec=chassis[u.kind],rise=u.s.y*.5
  physics.remove(u)
  const desc=R.RigidBodyDesc.dynamic().setTranslation(u.p.x,u.p.y,u.p.z).setRotation(u.q)
    .setLinearDamping(.01).setAngularDamping(.35).setCanSleep(false)
  const body=u.body=physics.scene.createRigidBody(desc)
  const points=[]
  for(const [z,y] of spec.nose)for(const side of [-1,1])points.push(side*spec.width*.5,y-rise,z)
  const [at,size]=spec.top
  const shapes=[R.ColliderDesc.convexHull(new Float32Array(points)).setMass(u.mass*.84),
    R.ColliderDesc.cuboid(size[0]*.5,size[1]*.5,size[2]*.5).setTranslation(at[0],at[1]-rise,at[2]).setMass(u.mass*.16)]
  u.colliders=shapes.map(shape=>{
    const c=physics.scene.createCollider(shape.setFriction(.3).setRestitution(.02).setCollisionGroups(HULL)
      .setActiveEvents(R.ActiveEvents.COLLISION_EVENTS),body)
    physics.targets.set(c.handle,u)
    return c
  })
  u.collider=u.colliders[0]
  physics.dirty=true
  body.setLinvel(velocity,true)
  u.active=true
  arena.active.add(u)
}
// Back on its own tracks: the boxes of a parked vehicle.
export function releaseHull(arena,u){
  if(!u.body)return
  v.copy(u.body.linvel())
  w.copy(u.body.angvel())
  arena.physics.remove(u)
  arena.physics.attach(u)
  u.active=true
  arena.active.add(u)
  u.body.setLinvel(v,true)
  u.body.setAngvel(w,true)
  u.body.setLinearDamping(1.7)
  u.body.setAngularDamping(.9)
}

// How fast a tracked vehicle may turn: on the spot at full rate, at speed only as
// much as the ground can hold it.
function turnRate(spec,speed){
  return Math.min(spec.pivot,4.2/Math.max(3,Math.abs(speed)))
}

// One step. Returns {grip, speed, rough, supports}: how much of the tracks stand on
// something, the speed along the hull, the share of the full speed that the ground
// allows, and the objects under it.
const report={grip:0,speed:0,rough:1,supports:[],climb:0}
export function rollHull(arena,u,{side,forward,boost},dt,state){
  const spec=chassis[u.kind],{body,mass}=u,{scene,targets}=arena.physics
  const rise=u.s.y*.5,[x,rows]=spec.feet,count=rows.length*2
  p.copy(body.translation());q.copy(body.rotation());com.copy(body.worldCom())
  v.copy(body.linvel());w.copy(body.angvel())
  fwd.set(0,0,-1).applyQuaternion(q);up.set(0,1,0).applyQuaternion(q)
  right.crossVectors(fwd,up)
  down.copy(up).negate()
  const share=mass*gravity/count,stiff=share/spec.sag,soft=2*.62*Math.sqrt(stiff*mass/count)
  const free=spec.hip+spec.sag
  let load=0,touching=0,rough=0
  normal.set(0,0,0)
  report.supports.length=0
  for(const z of rows)for(let k=-1;k<2;k+=2){
    foot.set(k*x,spec.hip-rise,z).applyQuaternion(q).add(p)
    const hit=scene.castRayAndGetNormal(ray,free,true,undefined,GROUND,undefined,body)
    if(!hit)continue
    const obj=targets.get(hit.collider.handle)
    const {timeOfImpact:gap}=hit
    hitNormal.copy(hit.normal)
    if(!(hitNormal.y>.35))hitNormal.copy(UP)
    arm.subVectors(foot,com)
    push.crossVectors(w,arm).add(v)
    const force=clamp(stiff*(free-gap)-soft*push.dot(up),0,MOST*share)
    touching++
    rough+=obj?.kind==='ground'?p.y-rise<-.4?.62:1:ROUGH[obj?.rubble?'rubble':obj?.kind]??1
    normal.add(hitNormal)
    if(obj&&obj.body&&!report.supports.includes(obj))report.supports.push(obj)
    if(!force)continue
    load+=force
    push.copy(hitNormal).multiplyScalar(force*dt)
    foot.addScaledVector(down,gap)
    body.applyImpulseAtPoint(push,foot,true)
  }
  const grip=report.grip=touching/count
  report.speed=v.dot(fwd)
  report.rough=touching?rough/touching:1
  report.climb=fwd.y
  if(!grip)return report
  normal.normalize()
  along.copy(fwd).addScaledVector(normal,-fwd.dot(normal)).normalize()
  across.crossVectors(along,normal)
  const speed=v.dot(along),slip=v.dot(across)
  const top=(forward<0?spec.back:boost?spec.boost:spec.cruise)*report.rough
  // Turning costs speed, because one track has to run slower than the other.
  const wanted=forward*top*(1-.32*Math.abs(side)*Math.min(1,Math.abs(speed)/4))
  state.throttle=damp(state.throttle??0,Math.max(Math.abs(forward),.55*Math.abs(side)),5,dt)
  const braking=wanted*speed<0||Math.abs(wanted)<Math.abs(speed)
  const most=braking?spec.brake:Math.min(spec.engine,spec.power/Math.max(1,Math.abs(speed)))
  // First hold the hull on the slope, then change its speed.
  let pull=clamp((wanted-speed)/dt,-most,most)+gravity*along.y
  let hold=clamp(-slip/dt*.5,-9,9)+gravity*across.y
  const limit=GRIP*load/mass,force=Math.hypot(pull,hold)
  if(force>limit){pull*=limit/force;hold*=limit/force}
  push.copy(along).multiplyScalar(pull).addScaledVector(across,hold).multiplyScalar(mass*dt)
  body.applyImpulseAtPoint(push,arm.copy(com).addScaledVector(up,-.45),true)
  const spin=w.dot(normal),target=-side*turnRate(spec,speed)*Math.min(1,.45+report.rough)
  const twist=clamp(target-spin,-spec.twist*dt,spec.twist*dt)*grip
  body.setAngvel(w.copy(body.angvel()).addScaledVector(normal,twist),true)
  return report
}

// Upside down or on its side, it rolls back on its tracks by itself after a moment.
export function rightHull(arena,u,dt,state){
  up.set(0,1,0).applyQuaternion(u.q)
  const lying=up.y<.42
  state.lying=lying?(state.lying??0)+dt:0
  if(state.lying<1.1)return false
  arm.crossVectors(up,UP)
  if(arm.lengthSq()<1e-4)arm.set(0,0,-1).applyQuaternion(u.q)
  v.copy(u.body.linvel())
  u.body.setAngvel(arm.normalize().multiplyScalar(1.5),true)
  u.body.setLinvel(v.setY(Math.max(v.y,1.5)),true)
  return true
}
