import {above} from './terrain-contact.js'

// Dispatch and the nozzle crews must agree on which fires can be reached.
export function fireReachable(fire,spot){
  return !!fire?.p && fire.life>0 && above(fire.p)<=28 && (!spot || fire.p.distanceToSquared(spot)<41*41)
}
