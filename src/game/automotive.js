import {coach} from './automotive-coach.js'
import {specs} from './automotive-specs.js'
import {wheelShapes} from './automotive-wheels.js'
import {cabShapes} from './automotive-cab.js'
import {ambulanceShapes} from './ambulance.js'
import {gearShapes} from './medic-gear.js'
import {tankerShapes} from './automotive-tanker.js'
import {taxiShapes} from './automotive-taxi.js'
import {patrolShapes} from './automotive-patrol.js'
import {block} from './automotive-mesh.js'

// Every vehicle mesh by instance shape name, packed into the unit box that
// its instances scale back to metres. The meshes are shared by all cars of a
// style and never change, so build them once.
let shapes=null
// The same meshes for the simulation, or null before a renderer needed them.
// Building them takes a tenth of a second, too long in the middle of play.
export const builtShapes=()=>shapes
export function vehicleShapes(){
  if(shapes)return shapes
  shapes={
    // Lamps seen from across the harbour fill part of their housing.
    lamp:block([0,0,0],[.72,.42,.5],0).pack({p:[0,0,0],s:[1,1,1]})
  }
  for(const [name,[mesh,box]] of Object.entries(wheelShapes()))shapes[name]=mesh.pack(box)
  for(const made of [cabShapes(),ambulanceShapes(),gearShapes(),tankerShapes(),taxiShapes(),patrolShapes()])for(const [name,{mesh}] of Object.entries(made))shapes[name]=mesh
  for(const name of Object.keys(specs))Object.assign(shapes,coach(name).shapes)
  return shapes
}
