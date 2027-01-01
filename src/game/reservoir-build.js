import {damDef} from './reservoir-wall.js'
import {terrace,works} from './reservoir-works.js'
import {footbridge,paths} from './reservoir-path.js'
import {RESERVOIR} from './terrain.js'

// Sets Stillwater Dam into the gorge north of Goldfield. It belongs to no district:
// it stands in the open country, on ground that is not flat.
export function stillwater(city){
  city.structures.push(damDef(),...works(),footbridge())
  city.fixed.push(...terrace(),...paths())
  city.places.push({name:'Stillwater Dam',x:RESERVOIR.dam.x,z:RESERVOIR.dam.z,kind:'place',area:'reservoir'})
  city.reservoir=true
}
