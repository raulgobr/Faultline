import {airportPieces} from '../../src/game/areas/airport-mesh.js'
import {hull} from './airport-liner.mjs'
import {wings} from './airport-wings.mjs'
import {kite} from './airport-kite.mjs'
import {hangar} from './airport-hangar.mjs'
import {cargo} from './airport-cargo.mjs'
import {sheds} from './airport-sheds.mjs'

// Breakwater Field: node tools/models/bake.mjs airport
// Every model fills the box that the part lists of the airport know, see
// airport-mesh.js. A close-up shares the box of the shape it stands in for.
const boxOf=name=>{
  const {p,s}=airportPieces()[name.replace('+','')].box
  return {p:[p.x,p.y,p.z],s:[s.x,s.y,s.z]}
}
export default function*(){
  const only=process.env.ONLY?.split(',')
  for(const list of [hull(),wings(),kite(),hangar(),cargo(),sheds()])for(const {name,model,shade} of list)
    if(!only||only.some(n=>name.startsWith(n)))yield {name,box:boxOf(name),parts:model.list,shade}
}
