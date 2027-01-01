import {meadow,heath} from './undergrowth-meadow.mjs'
import {wood,scree} from './undergrowth-wood.mjs'
import {wheatTiles,maizeTiles,sunflowerTiles,cabbageTiles,reedTiles} from './undergrowth-crops.mjs'
import {things} from './undergrowth-things.mjs'

// What grows and lies on the ground of the open country, see
// src/game/country-cover-kinds.js.
export default function*(){
  for(const make of [meadow,wood,heath,scree,wheatTiles,maizeTiles,sunflowerTiles,cabbageTiles,reedTiles])yield* make()
  yield* things()
}
