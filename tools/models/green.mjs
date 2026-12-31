import {turf} from './green-grass.mjs'
import {grounds} from './green-ground.mjs'
import {hedges} from './green-hedge.mjs'
import {shrubs} from './green-plants.mjs'

// Small plants and what they grow in, see src/game/greens.js.
export default function*(){
  yield* turf()
  yield* hedges()
  yield* shrubs()
  yield* grounds()
}
