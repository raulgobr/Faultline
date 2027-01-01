import {PIERS} from '../airfield-plan.js'
import {hall} from './concourse-hall.js'
import {inside} from './concourse-inside.js'
import {pier} from './concourse-piers.js'
import {gates} from './concourse-gates.js'
import {front} from './concourse-front.js'
import {ground} from './concourse-ground.js'

// Breakwater International, the new terminal of the large airport. From the road to
// the aircraft: car parks, hotel and station, the road, a raised drive in front of the
// hall, the hall with two floors, and two piers with the gates.
export {GATES} from './concourse-plan.js'

export function concourse(kit){
  // What moves in there, see concourse-life.js.
  kit.city.concourse={area:kit.area.id,x:610,z:750,reach:240,stairs:[],walks:[],boards:[],belts:[]}
  ground(kit)
  hall(kit)
  inside(kit)
  for(const p of PIERS){
    pier(kit,p)
    gates(kit,p)
  }
  front(kit)
  kit.place(kit.area.name,610,652,'crowd')
}
