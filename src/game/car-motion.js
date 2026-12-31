import {vec,rot,MAT as M,clamp,UP} from './common.js'
import {isTruck} from './automotive-parts.js'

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
  // The tyres of a car that the player drives are in wheel-drive.js.
  if(car.active&&!car.tyres) {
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
  if(car.speed||car.tyres) {
    const braking=car.tyres?car.tyres.braking:car.active || car.accel<-.3 || car.velocity<.28
    if(braking!==car.braking){
      for(const light of car.lights)if(light.mat===M.GLOW)light.color=braking?0xff4924:0xcb2812
      car.braking=braking
    }
  }
  if(Math.abs(car.velocity)>=.02){
    car.angle=(car.angle-dt*car.velocity/car.roll)%(Math.PI*2)
  }else if(!changed)return
  // Only pose visible spokes, but keep their phase across detail changes.
  if(!close){
    if(car.turn||car.steering[0].angle||car.steering[1].angle)steerWheels(car,dt)
    return
  }
  for(const spoke of car.spokes){
    const t=(car.angle+spoke.angle)*.5
    spoke.q.set(Math.sin(t),0,0,Math.cos(t))
    spoke.tread.multiplyQuaternions(spoke.q,spoke.mount)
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
      target=sign*Math.atan2(isTruck(car)?6.61:2.85,radius)
    }
    if(!target&&!wheel.angle)continue
    // A car released from a turn retains its steering lock. Keep applying
    // that angle to the rotating spokes without resetting a bent axle.
    if(!car.active)wheel.angle+=clamp(target-wheel.angle,-1.84*dt,1.84*dt)
    if(!wheel.joints)wheel.joints=wheel.parts.map(a=>{
      if(a.q===a.mount)a.q=a.mount.clone()
      return {a,offset:a.p.x-wheel.x}
    })
    steer.setFromAxisAngle(UP,wheel.angle)
    const cos=Math.cos(wheel.angle),sin=Math.sin(wheel.angle)
    for(const {a,offset} of wheel.joints){
      if(!car.active){
        a.p.x=wheel.x+offset*cos
        a.p.z=wheel.z-offset*sin
      }
      // Close by, updateCar() has just turned the face and the tread.
      if(a.spoke||a.turning){
        if(car.detailed)a.q.premultiply(steer)
        else if(a.turning)a.q.multiplyQuaternions(steer,a.mount)
      }
      else a.q.multiplyQuaternions(steer,a.mount)
    }
  }
}
