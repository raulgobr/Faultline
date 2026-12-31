// Close-up bays of brick, limestone and deco fronts. The openings are where
// facade-layout.js draws them, and every model shares the frame of the bay.
import {FINISH as F} from '../../src/game/finishes.js'
import {brickFronts} from './masonry-brick.mjs'
import {columns} from './masonry-columns.mjs'
import {decoFronts} from './masonry-deco.mjs'
import {stoneFronts} from './masonry-stone.mjs'

export default function*(){
  yield* brickFronts()
  yield* stoneFronts()
  yield* decoFronts()
  yield* columns()
}
