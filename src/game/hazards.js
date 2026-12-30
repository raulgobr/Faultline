import {clamp,ID,quat,UP,vec} from './common.js'
import {WORLD} from './world.js'
import {crewHeight} from './crowd.js'

// Crowd.hitBins contains live feet positions, padded by the capsule radius
// at cell boundaries. No Rapier colliders or all-pairs scans for pedestrians.
const TILE=12, edgeCell=Math.ceil(-WORLD.top/TILE)
const zero=vec(), travel=vec(), spin=vec(), arm=vec(), speed=vec()
const center=vec(), spine=vec(), sweep=vec(), half=vec(), inverse=quat()
const crossed=vec(), gap=vec(), axes=[vec(1),UP,vec(0,0,1)]
const normal=vec(), upper=vec()

// In the hull's local frame a moving upright capsule sweeps a parallelogram
// (spine x travel) with a rounded edge. Test the box face normals and the
// cross products of both shapes' edges, so a long diagonal beam only hits
// along its length, even when it travels its entire width in one tick.
function separated(axis,r){
  const support=half.x*Math.abs(axis.x)+half.y*Math.abs(axis.y)+half.z*Math.abs(axis.z)
  return Math.abs(center.dot(axis))>support+Math.abs(spine.dot(axis))+
    Math.abs(sweep.dot(axis))+r*axis.length()
}

function contact(obj,hull,r,dt){
  inverse.copy(obj.q)
  if(hull)inverse.multiply(hull.q||ID)
  inverse.conjugate()
  half.copy((hull||obj).s).multiplyScalar(.5)
  center.copy(arm)
  if(hull)center.sub(crossed.copy(hull.p).applyQuaternion(obj.q))
  center.applyQuaternion(inverse)
  // The scene has already advanced. Sweep from the current pose backwards
  // with the pre-contact velocity, including the rotation at this point.
  sweep.copy(speed).multiplyScalar(.5*dt).applyQuaternion(inverse)
  center.add(sweep)
  spine.copy(UP).applyQuaternion(inverse).multiplyScalar(r*(.555/.335))
  for(const axis of axes)if(separated(axis,r))return false
  for(const axis of axes){
    if(separated(crossed.crossVectors(axis,spine),r)||
       separated(crossed.crossVectors(axis,sweep),r))return false
  }
  if(separated(crossed.crossVectors(spine,sweep),r))return false

  // The bullet-shaped capsule can still clear a corner of the box inflated
  // by r. Refine the separating normal towards the nearest rounded feature.
  // Reject only on a proven gap, even if a glancing pass fails to converge.
  let t=0,k=0
  for(let i=0;i<5;i++){
    gap.copy(center).addScaledVector(spine,k).addScaledVector(sweep,t)
    gap.x-=clamp(gap.x,-half.x,half.x)
    gap.y-=clamp(gap.y,-half.y,half.y)
    gap.z-=clamp(gap.z,-half.z,half.z)
    if(gap.lengthSq()<=r*r)return true
    if(separated(gap,r))return false
    k=clamp(k-.5*gap.dot(spine)/spine.lengthSq(),-1,1)
    t=clamp(t-.5*gap.dot(sweep)/Math.max(1e-10,sweep.lengthSq()),-1,1)
  }
  return true
}

// A broad load can trap a standing person even before accelerating to the
// fast-hit threshold. Require downward closing motion AND the upper torso
// under solid material, so a slow pass beside the shoulder remains harmless.
function pinned(a){
  if(a.airborne||speed.y-a.v.y>-.6)return false
  // The narrow phase left the tested capsule in this hull's local frame.
  upper.copy(center).sub(sweep).addScaledVector(spine,.85)
  return Math.abs(upper.x)<half.x&&Math.abs(upper.z)<half.z&&Math.abs(upper.y)<half.y
}

// Guided and released vehicles use the same physical hulls. Separate a
// brush along a door from an approaching bumper, including on turns. The
// hull passed the sweep above, so the body dimensions are used only to
// choose the shorter way out of the chassis, never to declare a hit.
function vehicleContact(a,car,r){
  if(Math.abs(speed.y)>4||Math.abs(car.q.x)+Math.abs(car.q.z)>.24)return false
  inverse.copy(car.q).conjugate()
  gap.copy(arm).applyQuaternion(inverse)
  const across=car.s.x*.5+r+.04-Math.abs(gap.x)
  const along=car.s.z*.5+r+.04-Math.abs(gap.z)
  if(across<along)normal.set(Math.sign(gap.x)||1,0,0)
  else normal.set(0,0,Math.sign(gap.z)||-1)
  normal.applyQuaternion(car.q).setY(0).normalize()
  const approach=speed.dot(normal)
  const closing=approach-a.v.dot(normal)
  if(approach>=7&&closing>=7)return false
  const overlap=Math.min(across,along)
  if(overlap>0){
    a.p.addScaledVector(normal,Math.min(.4,overlap))
    if(a.motion)a.motion.span=0
    if(closing>0){
      a.v.addScaledVector(normal,closing+.35)
      a.recover=Math.max(a.recover,.22+.06*closing)
    }
  }
  return true
}

function trace(crowd,obj,v,w,dt,minSpeed,vehicle=false,load=false){
  const {p,s,hulls}=obj
  // Bound spinning tips as well as the centre. Some compound hulls (tail
  // booms, traffic light arms) extend beyond the main chassis dimensions.
  let radius=.5*s.length()
  if(vehicle)radius+=.18
  else if(hulls)for(const h of hulls)radius=Math.max(radius,h.p.length()+.5*h.s.length())
  const angular=Math.sqrt(w.x*w.x+w.y*w.y+w.z*w.z)
  const linear=Math.sqrt(v.x*v.x+v.y*v.y+v.z*v.z)
  const maxSpeed=linear+angular*radius
  const testSpeed=vehicle ? .03 : load ? .6 : minSpeed
  if(maxSpeed<testSpeed||!Number.isFinite(maxSpeed))return
  const reach=radius+linear*dt
  const x0=Math.max(-edgeCell,Math.floor((p.x-reach)/TILE)),x1=Math.min(edgeCell,Math.floor((p.x+reach)/TILE))
  const z0=Math.max(-edgeCell,Math.floor((p.z-reach)/TILE)),z1=Math.min(edgeCell,Math.floor((p.z+reach)/TILE))
  for(let x=x0;x<=x1;x++)for(let z=z0;z<=z1;z++){
    const bin=crowd.hitBins.get(x*128+z)
    if(!bin)continue
    for(const a of bin){
      if(a.dead||a.p.y>p.y+reach+.4||a.p.y+2.1<p.y-reach)continue
      const size=a.style.size
      arm.subVectors(a.p,p)
      arm.y+=crewHeight(a)-.095*size
      if(arm.lengthSq()>(reach+size)**2)continue
      speed.crossVectors(w,arm).add(v)
      const fast=speed.lengthSq()>=minSpeed*minSpeed
      if(!fast&&!vehicle&&(!load||speed.y-a.v.y>-.6))continue
      let hit=false
      if(hulls){
        for(const h of hulls)if(contact(obj,h,.335*size,dt)){hit=true;break}
      }else hit=contact(obj,null,.335*size,dt)
      if(!hit)continue
      if(vehicle&&vehicleContact(a,obj,.335*size))continue
      if(!fast&&(!load||!pinned(a)))continue
      const power=clamp(speed.length()*.58,3,19)
      crowd.kill(a,speed.normalize(),power)
      if(vehicle&&!obj.active)obj.impactStopUntil=crowd.arena.time+3
    }
  }
}

export function advanceHazards(arena,dt){
  const {crowd}=arena
  if(!crowd?.hitBins?.size)return
  for(const s of arena.falling){
    if(!s.hanging)trace(crowd,s,s.velocity,spin.copy(s.axis).multiplyScalar(s.spin),dt,3)
  }
  for(const obj of arena.active){
    if(!obj.beforeV||obj===arena.held)continue
    // Masses are tonnes. Light chips need substantially higher speeds
    // (at least 2 kJ), while heavy sections can crush at lower speeds.
    const mass=obj.mass
    const vehicle=!!(obj.vehicle&&!obj.military&&obj.hulls)
    const floor=vehicle?7:clamp(7.75-.75*mass,4,7)
    trace(crowd,obj,obj.beforeV,obj.beforeW||zero,dt,Math.max(floor,Math.sqrt(4/mass)),vehicle,
      obj.rubble&&mass>=.5)
  }
  // Stock vehicles carry a bumper, cabin and axle hulls. A coarse traffic
  // proxy without those shapes cannot resolve a low-speed bumper contact.
  for(const car of arena.cars){
    // A driver who sees nobody beside the car cannot touch anyone either.
    if(car.active||car.bystander===false||car.velocity<(car.hulls ? .03 : 12))continue
    trace(crowd,car,travel.set(0,0,-car.velocity).applyQuaternion(car.q),zero,dt,
      car.hulls?7:12,!!car.hulls)
  }
  if(arena.response)for(const u of arena.response.units){
    if(u.hp>0&&u.speed>=9)trace(crowd,u,u.v,zero,dt,9)
  }
}
