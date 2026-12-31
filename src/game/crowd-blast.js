import {vec} from './common.js'
import {resolveContact} from './outcomes.js'

// How far a blast still reaches people, as a multiple of its lethal radius.
export const RING=1.85
const THROWN=.5
const away=vec(),wound=vec()

// A near miss. `share` runs from 0 at the edge of the lethal zone to 1 at the
// edge of the ring. The inner half is thrown and gets up injured. The outer
// half only loses its footing. `push` points from the blast at `p` to the
// person.
export function nearMiss(crowd,a,p,push,share){
  // Walls and furniture shield the people who live there, but not soldiers
  // who storm in while somebody fires rockets at them.
  if(a.indoor&&!a.soldier||a.airborne)return
  away.copy(push).setY(0)
  if(away.lengthSq()<.01)away.copy(a.face).setY(0)
  away.normalize()
  const force=1-share
  if(share<THROWN){
    const bodyPart=a.id%3?'leg':'arm'
    wound.copy(a.p).y+=bodyPart==='leg'?.5:1.2
    resolveContact(crowd,{person:a,p:wound,bodyPart},away,3.4,'blast')
    if(a.dead)return
    a.threat.copy(p)
    a.airborne=true
    a.v.copy(away).multiplyScalar(1.4+3.4*force).y=1.6+2.2*force
    return
  }
  // Only so many people can lie in the street at once. The rest, and every
  // responder, stagger and stay on their feet.
  if(!crowd.trip(a,1.4+2.4*force+a.trait))a.recover=Math.max(a.recover,.5+force)
  a.v.addScaledVector(away,1.2+2.6*force)
  a.due=0
}
