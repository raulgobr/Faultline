import {vec} from './common.js'
import {resolveContact} from './outcomes.js'
import {embody,tenantBlast,spill} from './tenant-hit.js'

// How far a blast still reaches people, as a multiple of its lethal radius.
export const RING=1.85
const THROWN=.5
const STAGGER=5.5        // m/s, the most that anybody is pushed who stays on his feet
const away=vec(),wound=vec()

// The residents of open storeys. Returns how many of them it has killed.
export function insideBlast(crowd,p,radius,strength,source){
  let count=0
  tenantBlast(crowd,p,radius*(1+(RING-1)*THROWN),source,(t,push,dist)=>{
    away.copy(push)
    const a=embody(crowd,t)
    if(dist<radius){
      if(crowd.kill(a,away,strength*(1-.64*dist/radius),{weapon:'blast',variant:null,bodyPart:null,point:null}))count++
      return
    }
    maim(crowd,a)
  })
  return count
}
// Hurt in an arm or a leg by what flies about.
function maim(crowd,a){
  const bodyPart=a.id%3?'arm':'leg'
  wound.copy(a.p).y+=bodyPart==='leg'?.5:.95
  resolveContact(crowd,{person:a,p:wound,bodyPart},away,3.4,'blast')
}
// Bays of an open storey have broken away, see Indoors.show().
export function breakAway(crowd,s){
  spill(crowd,s,(a,falls)=>{
    away.set(a.p.x-s.b.x,0,a.p.z-s.b.z).normalize()
    if(falls)crowd.kill(a,away,1.2,{weapon:'blast',variant:null,bodyPart:null,point:null})
    else maim(crowd,a)
  })
}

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
  // One push after the other, as beside a burning refinery, must not add up for ever.
  a.v.addScaledVector(away,1.2+2.6*force).clampLength(0,STAGGER)
  a.due=0
}
