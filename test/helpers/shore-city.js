import {AREAS} from '../../src/game/world.js'
import {makeTower} from '../../src/game/district.js'
import {seeded} from '../../src/game/common.js'

// A city with nothing on it but the plan of some districts, for the crowd.
// `houses` are places in the first of them.
export const GATHERING={name:'Market',x:620,z:260,kind:'crowd',area:'pier'}
export function shoreCity(ids,{houses=[],structures=[],props=[],places=[],fixed=[]}={}){
  const areas=AREAS.filter(a=>ids.includes(a.id)),rng=seeded(11)
  const towers=houses.map(([x,z],i)=>Object.assign(makeTower(x,z,5,5,2,2,rng,i),{area:areas[0].id}))
  return {areas,props,places,structures,towers,expanded:false,fixed,parked:[]}
}
