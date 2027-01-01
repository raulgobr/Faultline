import R from '@dimforge/rapier3d-simd-compat'
import {contactFilter} from './wheel-hull.js'
import {quat,toVec,vec} from './common.js'

// A deck rests in the heads of its columns, so what falls is still inside of what
// stands. The two do not touch each other until they have come apart once, or the
// solver would shoot them out of each other. What comes down straight never gets
// free of its columns: it breaks them on its way.
// The bays of one hall (`drops`) stand side by side. What falls out of the row passes the
// others without a touch, or it would come to rest on the edge of the next roof.

const TOUCH=.03       // metres
const BESIDE=.12      // metres between two bays
const SLIDES=.03      // friction
const EVERY=5         // steps between two looks
const CRUSH=4         // m/s that a piece has to come down with
const gap=vec(),aside=vec(),turn=quat()
const reachTo=(w,m)=>m.structure===w.structure?TOUCH:BESIDE
const baysBeside=(sys,s)=>!s.def.drops?[]:sys.list.filter(a=>a!==s&&a.def.drops&&Math.abs(a.q.dot(s.q))>.9999&&
  Math.hypot(a.p.x-s.p.x,a.p.z-s.p.z)<a.radius+s.radius)

// The boxes of a piece and of a member that are close enough to touch, as pairs of
// colliders. Both still lie where they were built.
function pairsOf(w,m){
  const pairs=[],s=w.structure,reach=reachTo(w,m)
  aside.copy(m.structure.p).sub(s.p).applyQuaternion(turn.copy(s.q).invert())
  if(m.colliders)for(let i=0;i<w.hulls.length;i++)for(let k=0;k<m.shapes.length;k++){
    const a=w.hulls[i],b=m.shapes[k]
    if(gap.copy(a.p).add(w.com).sub(b.p).sub(aside).length()<(a.s.length()+b.s.length())*.5+reach)pairs.push([w.colliders[i],m.colliders[k]])
  }
  return pairs
}
function meeting(pairs,reach){
  for(const [a,b] of pairs){
    const c=a.contactCollider(b,reach)
    if(c&&c.distance<reach)return c
  }
  return null
}
// Later it may still get jammed between them like a drawer. Almost without friction it
// cannot, whatever its turn.
export function slide(w){
  for(const c of w.colliders){
    c.setFriction(SLIDES)
    c.setFrictionCombineRule(R.CoefficientCombineRule.Min)
  }
}
export function watchParting(sys,w){
  const list=new Map()
  for(const s of [w.structure,...baysBeside(sys,w.structure)])for(const m of s.members){
    const pairs=m.standing?pairsOf(w,m):[]
    if(pairs.length&&meeting(pairs,reachTo(w,m)))list.set(m,pairs)
  }
  if(!list.size)return
  const {physics}=sys.arena
  w.parting=list
  w.boxes=w.colliders
  w.look=EVERY
  physics.hooks??=contactFilter(physics.targets)
  for(const c of w.colliders)c.setActiveHooks(R.ActiveHooks.FILTER_CONTACT_PAIRS)
}
export function parting(w,crush){
  // A heap has held it for a while, see burial.js. It came out with new colliders, and
  // the solver fails for good when it is asked about the old ones.
  if(w.boxes!==w.colliders){w.parting=w.boxes=null;return}
  if(--w.look>0)return
  w.look=EVERY
  for(const [m,pairs] of w.parting){
    const c=m.standing&&meeting(pairs,reachTo(w,m))
    if(!c){w.parting.delete(m);continue}
    if(w.hinge||m.structure!==w.structure)continue
    const p=toVec(c.point2),down=-gap.crossVectors(w.body.angvel(),p.clone().sub(w.p)).add(w.body.linvel()).y
    if(down<CRUSH)continue
    crush(m,w,p,down)
    // It may have broken up on the way.
    if(!w.body||!w.parting)return
  }
  if(w.parting.size)return
  w.parting=w.boxes=null
  for(const c of w.colliders)c.setActiveHooks(R.ActiveHooks.NONE)
}
