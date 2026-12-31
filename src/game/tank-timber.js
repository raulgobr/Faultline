import {clamp,vec} from './common.js'
import {letGo} from './steelwork-fall.js'

// Houses of boards, sheds, barns, thin brick walls: members of a structure that are
// far too light to hold a tank. Whatever stands is immovable for the solver, so the
// first touch of a porch would stop 57 tonnes dead. They give way a moment before the
// contact, like the front of a shop. The bow takes the panels along, and those that
// come down in front of it go under the tracks.
const LIGHT=12          // tonnes, a heavier member stops the hull
const PACE=.35          // m/s that every tonne of a wall takes
const LEANT=4           // tonnes that the engine pushes over from a standstill
const ROOM=.3           // metres that the hole is wider than the hull, on each side
const TOLL=.03          // share of its speed that every member costs
const PANEL=2.5         // tonnes: a loose piece up to this does not hold the hull
const NEAR=9            // metres around the hull
const DECK=.8           // metres above its middle: what lies higher rests on its roof

const axis=vec(),at=vec(),push=vec()

// `dir` and `side` are the axes of the hull on the ground, `half` its half width.
// True if `m` was in the way and is gone. `under` lets the hull pass over a piece.
export function smash(arena,u,m,{dir,side,half,speed,stuck},under){
  if(!m.standing||!m.brittle||m.mass>LIGHT)return false
  if(speed<m.mass*PACE&&!(stuck&&m.mass<LEANT))return false
  // The cut lies beside the hull. So a long wall keeps what is not in the way.
  axis.copy(m.axis).applyQuaternion(m.q)
  const across=Math.abs(axis.dot(side)),reach=across>.3?(half+ROOM)/across:m.long
  const along=at.copy(u.p).sub(m.p).dot(axis)-reach
  at.copy(m.p).addScaledVector(axis,clamp(along,-m.long*.5,m.long*.5))
  if(Math.abs(axis.y)<.3)at.y=u.p.y
  const {structure,id}=m
  if(!arena.structures.strike(m,m.hp+1,at.clone(),dir.clone()))return false
  const piece=structure.ids.get(id)?.wreck
  if(piece?.body&&piece.mass<PANEL)carry(piece,dir,speed,under)
  const loss=speed*(m.mass/(u.mass+m.mass)+TOLL)
  u.body.applyImpulse(push.copy(dir).multiplyScalar(-u.mass*loss),true)
  return true
}
// It leaves with the speed of the bow and tips over forwards.
function carry(w,dir,speed,under){
  letGo(w)
  w.flat=true
  under(w)
  w.body.setLinvel(push.copy(dir).multiplyScalar(speed*1.08+.8).setY(1.1+speed*.12),true)
  w.body.setAngvel(push.set(dir.z,0,-dir.x).multiplyScalar(.7+speed*.16),true)
}
// Panels of a roof that come down around the hull do not hold it either.
export function sweep(arena,u,under){
  if(arena.structures?.wrecks.size)for(const w of arena.structures.wrecks){
    if(w.flat||!w.body||w.mass>PANEL||w.p.y>u.p.y+DECK||w.p.distanceToSquared(u.p)>NEAR*NEAR)continue
    w.flat=true
    under(w)
  }
}
