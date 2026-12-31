import {walls} from './hills-walls.mjs'
import {joinery} from './hills-joinery.mjs'
import {roofs} from './hills-roofs.mjs'
import {porches} from './hills-porch.mjs'
import {garden} from './hills-garden.mjs'
import {yard} from './hills-yard.mjs'
import {villas} from './hills-villa.mjs'
import {chapel} from './hills-church.mjs'

// Fernhill: its houses, their gardens and fences.
export default function*(){
  yield* walls()
  yield* joinery()
  yield* roofs()
  yield* porches()
  yield* garden()
  yield* yard()
  yield* villas()
  yield* chapel()
}
