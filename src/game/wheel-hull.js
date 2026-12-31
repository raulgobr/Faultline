import R from '@dimforge/rapier3d-simd-compat'
import {clamp} from './common.js'

// The boxes of a vehicle while it stands on its own springs, see wheel-drive.js.

const DRIVEN=.3           // friction of the body while it is driven
const PARKED=.64
const AXLE=.95            // lowest point under the axles, and in front of and behind
const BUMPER=1.5          // the wheels, in wheel radii above the road
const SLOW=8              // m/s up to which a heap is a slope and no wall
const REACH=1.25          // metres above the highest hub that the wheels will climb

const bottom=h=>h.p.y-h.s.y*.5
const {COMPUTE_IMPULSE:SOLID}=R.SolverFlags

// The slopes of a heap are stairs of 0.3 m. The bumper would meet the second tread
// before a wheel is at the first. So a slow vehicle leaves the heap to its wheels.
// The solver only asks about the boxes of vehicles on their own springs. It is in the
// middle of a step then, so nothing here may ask it anything.
// Pieces of a structure that come out of what still stands ask as well, see
// steelwork-parting.js.
export function contactFilter(targets){
  return {
    filterIntersectionPair:()=>true,
    filterContactPair(a,b){
      const one=targets.get(a),two=targets.get(b),turned=two?.kind==='ruin'
      if(one?.parting?.has(two)||two?.parting?.has(one))return null
      const heap=turned?two:one,tyres=(turned?one:two)?.tyres
      if(heap?.kind!=='ruin'||!tyres||tyres.pace>SLOW)return SOLID
      const handle=turned?b:a,{colliders,steps}=heap
      for(let i=0;i<colliders.length;i++)if(colliders[i].handle===handle){
        const {p,s}=steps[i]
        return p.y+s.y*.5<tyres.top+REACH?null:SOLID
      }
      return SOLID
    }
  }
}

// The solver parks a vehicle on boxes around its axles. They would drag over every
// kerb, and a body that hangs low in front of the wheels would dig into every slope.
// While the springs are at work, both end higher.
export function raiseHull(arena,obj,radius){
  const {physics}=arena,floor=-obj.s.y*.5
  // Vehicles of one kind may share their boxes.
  obj.hulls=obj.hulls.map(h=>({...h,p:h.p.clone(),s:h.s.clone()}))
  for(const h of obj.hulls){
    const wanted=floor+radius*(bottom(h)<=floor+.1?AXLE:BUMPER)
    h.lifted=clamp(wanted-bottom(h),0,h.s.y-.08)
    h.p.y+=h.lifted*.5
    h.s.y-=h.lifted
  }
  physics.reshape(obj)
  physics.hooks??=contactFilter(physics.targets)
  for(const c of obj.colliders){
    c.setFriction(DRIVEN)
    c.setActiveHooks(R.ActiveHooks.FILTER_CONTACT_PAIRS)
  }
}
export function lowerHull(arena,obj){
  for(const h of obj.hulls){
    h.p.y-=h.lifted*.5
    h.s.y+=h.lifted
    delete h.lifted
  }
  arena.physics.reshape(obj)
  for(const c of obj.colliders){
    c.setFriction(PARKED)
    c.setActiveHooks(R.ActiveHooks.NONE)
  }
}
