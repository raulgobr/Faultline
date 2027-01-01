import {RUNWAYS} from '../airfield-plan.js'
import {approaches} from './airfield-approach.js'
import {LIGHT,fieldLights} from './airfield-lights.js'
import {angleLights,signs} from './airfield-signs.js'
import {gear} from './airfield-gear.js'
import {edge} from './airfield-edge.js'
import {remoteStands} from './airfield-remote.js'

// The runways and taxiways inside the ring road, see airfield-plan.js. The ground
// itself is laid by airfield-ground.js, together with that of the other districts.
export function airfield(kit){
  const lights=[...fieldLights(),...approaches(kit)]
  // Four boxes beside each end show the angle of the approach, and go dark when they fall.
  for(const {x,z,prop} of angleLights(kit))for(const a of lights)if(a.kind===LIGHT.PAPI&&a.x===x&&a.z===z)a.prop=prop
  kit.city.fieldLights=lights
  signs(kit)
  gear(kit)
  edge(kit,lights)
  remoteStands(kit)
  // Two F-16s of the army on an apron of their own. Nobody gets into them, and what burns
  // here is not replaced, see hangar.js.
  for(const side of [-1,1])kit.vehicle('jet',-526,1250+side*5.6,Math.PI/2,{locked:true})
  for(const {names,x0,x1,z} of RUNWAYS){
    kit.place('Runway '+names[0],x0+20,z,'runway')
    kit.place('Runway '+names[1],x1-20,z,'runway')
  }
}
