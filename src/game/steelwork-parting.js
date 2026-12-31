import R from '@dimforge/rapier3d-simd-compat'
import {contactFilter} from './wheel-hull.js'

// A deck rests in the heads of its columns, so what falls is still inside of what
// stands. The two do not touch each other until they have come apart once, or the
// solver would shoot them out of each other.

const TOUCH=.03       // metres
const EVERY=5         // steps between two looks
const far=(a,b)=>a.p.distanceTo(b.p)>(a.s.length()+b.s.length())*.5+TOUCH

function inside(w,m){
  if(!m.colliders||far(w,m))return false
  for(const a of w.colliders)for(const b of m.colliders){
    const c=a.contactCollider(b,TOUCH)
    if(c&&c.distance<TOUCH)return true
  }
  return false
}
export function watchParting(sys,w){
  const list=w.structure.members.filter(m=>m.standing&&inside(w,m))
  if(!list.length)return
  const {physics}=sys.arena
  w.parting=new Set(list)
  w.look=EVERY
  physics.hooks??=contactFilter(physics.targets)
  for(const c of w.colliders)c.setActiveHooks(R.ActiveHooks.FILTER_CONTACT_PAIRS)
}
export function parting(sys,w){
  if(--w.look>0)return
  w.look=EVERY
  for(const m of w.parting)if(!m.standing||!inside(w,m))w.parting.delete(m)
  if(w.parting.size)return
  w.parting=null
  for(const c of w.colliders)c.setActiveHooks(R.ActiveHooks.NONE)
}
