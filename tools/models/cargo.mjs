import {BOX} from '../../src/game/areas/cargo-models.js'
import {tower} from './cargo-tower.mjs'
import {hangars} from './cargo-hangar.mjs'
import {halls} from './cargo-halls.mjs'
import {goods} from './cargo-goods.mjs'
import {tools} from './cargo-tools.mjs'
import {outside} from './cargo-outside.mjs'

// Cargo City: node tools/models/bake.mjs cargo
// Every model fills the box that the part lists know, see cargo-models.js. A close-up
// shares the box of the shape it stands in for.
export default function*(){
  const only=process.env.ONLY?.split(',')
  for(const list of [tower(),hangars(),halls(),goods(),tools(),outside()])for(const {name,model,shade,open} of list){
    if(only&&!only.some(n=>name.startsWith(n)))continue
    const [p,s]=BOX[name.replace('+','')]
    yield {name,box:{p,s},parts:model.list,shade,open}
  }
}
