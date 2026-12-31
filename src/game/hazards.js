import {clamp,ID,quat,UP,vec} from './common.js'
import {WORLD} from './world.js'
import {crewHeight} from './crowd-person.js'
import {TILE,tileKey} from './crowd-grid.js'
import {swung} from './held-impact.js'
import {resolveContact} from './outcomes.js'

// Crowd.hitBins contains live feet positions, padded by the capsule radius
// at cell boundaries. No Rapier colliders or all-pairs scans for pedestrians.
const edgeCell=Math.ceil(-WORLD.top/TILE)
// Nobody lives beyond the edge. A body that the solver throws out of a tight spot may
// have any speed, and without an end the search along its way would not stop.
const firstCell=v=>Math.max(-edgeCell,Math.floor(v/TILE)),lastCell=v=>Math.min(edgeCell,Math.floor(v/TILE))
const zero=vec(), travel=vec(), spin=vec(), arm=vec(), speed=vec()
const center=vec(), spine=vec(), sweep=vec(), half=vec(), inverse=quat()
const crossed=vec(), gap=vec(), axes=[vec(1),UP,vec(0,0,1)]
const normal=vec(), upper=vec()
// The tallest person, plus the width of their capsule.
const REACH=1.4

// Nearly every vehicle and piece of rubble passes nobody at all. Look for
// feet within reach on the ground plan before any vector maths.
function someoneNear(grid,p,reach){
  const x0=firstCell(p.x-reach),x1=lastCell(p.x+reach),z0=firstCell(p.z-reach),z1=lastCell(p.z+reach)
  for(let x=x0;x<=x1;x++)for(let z=z0;z<=z1;z++){
    const bin=grid.get(tileKey(x,z))
    if(!bin)continue
    for(let i=0;i<bin.length;i++){
      const q=bin[i].p,dx=q.x-p.x
      if(dx>reach||dx<-reach)continue
      const dz=q.z-p.z
      if(dz<=reach&&dz>=-reach)return true
    }
  }
  return false
}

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

// The player does not brake for anybody. Below the speed that kills, the bumper takes
// the legs away. The car keeps in mind whom it hit, see bump() in car-road.js.
const KNOCK=3.5
function runDown(crowd,a,car){
  const closing=speed.dot(normal)-a.v.dot(normal)
  if(speed.dot(normal)<KNOCK||a.injury||a.down>0||a.airborne)return
  car.tyres.struck=a
  thump(crowd,a,car)
  resolveContact(crowd,{person:a,p:vec(a.p.x,a.p.y+.45,a.p.z).addScaledVector(normal,-.12),bodyPart:'leg'},
    normal,clamp(closing*.58,2.1,3.9),'vehicle')
}
const byVehicle=obj=>({weapon:'vehicle',variant:null,bodyPart:null,point:null,obj})
// The bumper and the edge of the bonnet. What follows on the metal and on the
// street is up to the body itself, see falls.js.
const thump=(crowd,a,car)=>crowd.arena.emit?.('bonnet',vec(a.p.x,a.p.y+.7,a.p.z),speed.length(),null,car)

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
  const x0=firstCell(p.x-reach),x1=lastCell(p.x+reach),z0=firstCell(p.z-reach),z1=lastCell(p.z+reach)
  for(let x=x0;x<=x1;x++)for(let z=z0;z<=z1;z++){
    const bin=crowd.hitBins.get(tileKey(x,z))
    if(!bin)continue
    // A hit takes the person out of this bin, and the last one fills the gap.
    for(let i=bin.length-1;i>=0;i--){
      const a=bin[i]
      if(!a||a.dead||a.p.y>p.y+reach+.4||a.p.y+2.1<p.y-reach)continue
      // Things that float only push whoever swims beside them.
      if(crowd.arena.flood?.active&&crowd.arena.flood.depthAt(a.p.x,a.p.z)>.25)continue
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
      if(vehicle&&vehicleContact(a,obj,.335*size)){
        if(obj.tyres)runDown(crowd,a,obj)
        continue
      }
      if(!fast&&(!load||!pinned(a)))continue
      const power=clamp(speed.length()*.58,3,19)
      if(obj.route||!obj.active&&fleeing(crowd.arena))crowd.arena.score?.excuse?.(a)
      if(obj.tyres)obj.tyres.struck=a
      const by=obj.vehicle||obj.military?byVehicle(obj):null
      if(by)thump(crowd,a,obj)
      crowd.kill(a,speed.normalize(),power,by)
      if(vehicle&&!obj.active)obj.impactStopUntil=crowd.arena.time+3
    }
  }
}

// Whoever is run over on the way out of an earthquake is a victim of that.
const fleeing=({disasters})=>!!disasters?.run&&!disasters.paid

// Bound the sweep on the ground plan. The sum of the half extents is never
// shorter than half the diagonal that trace() uses.
const span=(s,v,dt)=>(s.x+s.y+s.z)*.5+Math.sqrt(v.x*v.x+v.y*v.y+v.z*v.z)*dt+REACH

// A car with nobody within a few metres of it cannot reach anyone during the
// next ticks either. Count those down instead of asking again. The count
// follows the slot in the list, so a replaced car waits a moment at most.
const LOOKAHEAD=1.6,CLOSING=6
function advanceTraffic(crowd,cars,dt){
  if(!(crowd.clear?.length>=cars.length))crowd.clear=new Uint8Array(cars.length+64)
  const {clear}=crowd
  for(let i=0;i<cars.length;i++){
    if(clear[i]>0){clear[i]--;continue}
    const car=cars[i],v=car.velocity
    // A driver who sees nobody beside the car cannot touch anyone either.
    if(car.active||car.bystander===false||v<(car.hulls ? .03 : 12))continue
    const reach=(car.s.x+car.s.z)*.5+v*dt+REACH
    if(!someoneNear(crowd.hitBins,car.p,reach+LOOKAHEAD)){
      clear[i]=Math.min(20,Math.floor(LOOKAHEAD/((v+CLOSING)*dt)))
      continue
    }
    if(!someoneNear(crowd.hitBins,car.p,reach))continue
    // Stock vehicles carry a bumper, cabin and axle hulls. A coarse traffic
    // proxy without those shapes cannot resolve a low-speed bumper contact.
    trace(crowd,car,travel.set(0,0,-v).applyQuaternion(car.q),zero,dt,car.hulls?7:12,!!car.hulls)
  }
}

function advanceDebris(crowd,obj,dt){
  const v=obj.beforeV,w=obj.beforeW||zero,s=obj.s
  // Rubble at rest cannot strike anyone, and most of a ruin is at rest. Even
  // a heavy load has to close at .6 m/s, half of it squared from each term.
  const quick=v.x*v.x+v.y*v.y+v.z*v.z+(w.x*w.x+w.y*w.y+w.z*w.z)*(s.x*s.x+s.y*s.y+s.z*s.z)
  if(quick<.18&&!obj.hulls)return
  if(!obj.hulls&&!someoneNear(crowd.hitBins,obj.p,span(s,v,dt)))return
  // Masses are tonnes. Light chips need substantially higher speeds
  // (at least 2 kJ), while heavy sections can crush at lower speeds.
  const mass=obj.mass
  const vehicle=!!((obj.vehicle&&!obj.military||obj.tyres)&&obj.hulls)
  const floor=vehicle?7:clamp(7.75-.75*mass,4,7)
  trace(crowd,obj,v,w,dt,Math.max(floor,Math.sqrt(4/mass)),vehicle,obj.rubble&&mass>=.5)
}

export function advanceHazards(arena,dt){
  const {crowd}=arena
  if(!crowd?.hitBins?.size)return
  for(const s of arena.falling){
    if(s.hanging)continue
    arena.unpaid=!!s.unpaid
    trace(crowd,s,s.velocity,spin.copy(s.axis).multiplyScalar(s.spin),dt,3)
  }
  arena.unpaid=false
  for(const obj of arena.active){
    // A gripped object is harmless until it is swung hard.
    if(!obj.beforeV||obj===arena.held&&!swung(obj))continue
    arena.unpaid=!!obj.unpaid
    advanceDebris(crowd,obj,dt)
    arena.unpaid=false
  }
  advanceTraffic(crowd,arena.cars,dt)
  if(arena.response)for(const u of arena.response.units){
    if(u.hp>0&&u.speed>=9)trace(crowd,u,u.v,zero,dt,9)
  }
}
