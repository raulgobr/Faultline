import {barns} from './goldfield-barn.mjs'
import {silos} from './goldfield-silo.mjs'
import {glass} from './goldfield-glass.mjs'
import {yard} from './goldfield-yard.mjs'
import {machines} from './goldfield-machines.mjs'

// Goldfield: barns, silos, greenhouses and what stands in a farmyard.
export default function*(){
  yield* barns()
  yield* silos()
  yield* glass()
  yield* yard()
  yield* machines()
}
