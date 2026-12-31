// Everything that stands on a roof, see src/game/roof-looks.js.
import {tanks} from './roofs-tank.mjs'
import {plant} from './roofs-plant.mjs'
import {edges} from './roofs-edge.mjs'
import {top} from './roofs-top.mjs'

export default function*(){
  const only=process.env.ONLY?.split(',')
  for(const set of [tanks(),plant(),edges(),top()])for(const model of set)
    if(!only||only.some(name=>model.name.startsWith(name)))yield model
}
