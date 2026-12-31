import {AREAS} from '../world.js'
import {makeKit} from './kit.js'
import {fort} from './fort.js'
import {docks} from './docks.js'
import {refinery} from './refinery.js'
import {power} from './power.js'
import {oldtown} from './oldtown.js'
import {pier} from './pier.js'
import {airport} from './airport.js'
import {hills} from './hills.js'

const builders={fort,docks,refinery,power,oldtown,pier,airport,hills}

// Adds the districts on the shores to the city. `which` is true for all of
// them or a list of ids. The tests of the old island build none.
export function buildAreas(city,which,tools){
  for(const area of AREAS){
    if(which!==true&&!which.includes(area.id))continue
    const kit=makeKit(city,area,tools)
    kit.ground()
    builders[area.id](kit)
    city.areas.push(area)
  }
}
