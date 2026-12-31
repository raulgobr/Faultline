// What hangs on the fronts of towers, see src/game/front-fittings.js.
import {coolers} from './escapes-cooler.mjs'
import {green} from './escapes-green.mjs'
import {iron} from './escapes-iron.mjs'
import {pipes} from './escapes-pipes.mjs'

export default function*(){
  yield* iron()
  yield* coolers()
  yield* green()
  yield* pipes()
}
