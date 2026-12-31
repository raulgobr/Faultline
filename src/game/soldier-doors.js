import {floorPlan} from './floor-plan.js'
import {flat} from './soldier-march.js'

// The enemy is inside a building. One team of every squad covers the nearest
// street door, a pair on either side of it, and waits for him there.
const REACH=46,OUT=1.05,BESIDE=.7,SPACING=.78

function doorOf(squad,tower,a){
  if(squad.tower===tower)return squad.door
  let near=REACH,door=null
  for(const o of floorPlan(tower).doors){
    const d=flat(a.p,o.p)
    if(d<near){near=d;door=o}
  }
  if(!door)return null
  squad.tower=tower
  return squad.door=door
}
// His place at that door goes to `out`: close to the wall, one behind the
// other, and nobody in front of the opening. False when it is not his job.
export function doorPost(army,a,out){
  const {inside}=army.crowd.arena,s=a.soldier,{squad}=s
  const door=inside&&s.team===0?doorOf(squad,inside.tower,a):null
  if(!door)return false
  const {p,dir,width}=door,rank=(s.index&1)+2*Math.max(0,army.squads.indexOf(squad))
  const along=(s.pair?1:-1)*(width*.5+BESIDE+SPACING*rank)
  out.set(p.x+dir.x*OUT+dir.z*along,a.p.y,p.z+dir.z*OUT-dir.x*along)
  return true
}
