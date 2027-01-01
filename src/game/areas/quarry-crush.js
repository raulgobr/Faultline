import {vec,quat,part,clamp,MAT as M} from '../common.js'

// Concrete legs burst under their load. Cut in two like a beam, the upper half would
// stand on the lower one and prop up the tower that has just lost its hold.
const LUMP=1.25          // metres that one lump takes of the length of a leg
const ALL=6              // lumps of one leg at most

// What has come off the leg `m` a moment ago becomes lumps that fly apart.
export function crush(arena,m){
  const w=m.structure.ids.get(m.id)?.wreck
  if(!w?.body||w.members.length>1)return
  const {color}=w.parts[0],long=w.s.y,n=clamp(Math.round(long/LUMP),2,ALL)
  arena.structures.discard(w)
  for(let i=0;i<n;i++){
    const s=vec(arena.range(.7,1.2),arena.range(.5,.9),arena.range(.7,1.2)),v=arena.scatter(arena.range(4,7))
    const p=vec(0,((i+.5)/n-.5)*long,0).applyQuaternion(w.q).add(w.p).addScaledVector(v,.1)
    v.y=Math.abs(v.y)*.25
    arena.addRubble({kind:'rubble',active:true,rubble:true,crushed:true,p,q:quat(),s,parts:[part(0,0,0,s.x,s.y,s.z,color,M.WALL,quat(),i%2?'slabA':'slabB')],
      originTower:m.structure,breakUntil:arena.time+.3},v)
  }
}
