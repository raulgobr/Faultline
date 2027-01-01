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
import {concourse} from './concourse.js'
import {cargo} from './cargo.js'
import {airfield} from './airfield.js'
import {meridian} from './meridian.js'
import {pinewood} from './pinewood.js'
import {highmoor} from './highmoor.js'
import {cablewayBuildings} from '../cableway-build.js'
import {goldfield} from './goldfield.js'
import {quarry} from './quarry.js'

const builders={fort,docks,refinery,power,oldtown,pier,airport,hills,
  concourse,cargo,airfield,meridian,pinewood,
  highmoor:kit=>{highmoor(kit);cablewayBuildings(kit)},goldfield,quarry}

// Adds the districts on the shores to the city. `which` is true for all of
// them or a list of ids. The tests of the old island build none. A function in
// the list builds on the empty lots of Fernhill, for tests that need a house.
export function buildAreas(city,which,tools){
  if(which!==true)for(const build of which)if(typeof build==='function'){
    const area=AREAS.find(a=>a.id==='hills'),kit=makeKit(city,area,tools)
    kit.ground()
    build(kit)
    city.areas.push(area)
  }
  for(const area of AREAS){
    if(which!==true&&!which.includes(area.id))continue
    const kit=makeKit(city,area,tools)
    kit.ground()
    builders[area.id](kit)
    city.areas.push(area)
  }
}
