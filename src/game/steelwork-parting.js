import R from '@dimforge/rapier3d-simd-compat'
import {contactFilter} from './wheel-hull.js'
import {toVec,vec} from './common.js'

// A deck rests in the heads of its columns, so what falls is still inside of what
// stands. The two do not touch each other until they have come apart once, or the
// solver would shoot them out of each other. What comes down straight never gets
// free of its columns: it breaks them on its way.

const TOUCH=.03       // metres
const EVERY=5         // steps between two looks
const CRUSH=4         // m/s that a piece has to come down with
const gap=vec()

// The boxes of a piece and of a member that are close enough to touch, as pairs of
// colliders. Both still lie where they were built.
function pairsOf(w,m){
  const pairs=[]
  if(m.colliders)for(let i=0;i<w.hulls.length;i++)for(let k=0;k<m.shapes.length;k++){
    const a=w.hulls[i],b=m.shapes[k]
    if(gap.copy(a.p).add(w.com).sub(b.p).length()<(a.s.length()+b.s.length())*.5+TOUCH)pairs.push([w.colliders[i],m.colliders[k]])
  }
  return pairs
}
function meeting(pairs){
  for(const [a,b] of pairs){
    const c=a.contactCollider(b,TOUCH)
    if(c&&c.distance<TOUCH)return c
  }
  return null
}
export function watchParting(sys,w){
  const list=new Map()
  for(const m of w.structure.members){
    const pairs=m.standing?pairsOf(w,m):[]
    if(pairs.length&&meeting(pairs))list.set(m,pairs)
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
    const c=m.standing&&meeting(pairs)
    if(!c){w.parting.delete(m);continue}
    if(w.hinge)continue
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
