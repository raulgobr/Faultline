import {cabShapes} from '../../src/game/automotive-cab.js'
import {TRUCK_BOXES as boxes} from '../../src/game/truck-boxes.js'
import {Cab} from './trucks-cab.mjs'
import {lorryFrame,tankerFrame} from './trucks-frame.mjs'
import {bumper,headlight,markers,spoiler} from './trucks-parts.mjs'
import {container,parcels,timber} from './trucks-loads.mjs'
import {bales,crumbs,logs,stone,tub} from './trucks-country.mjs'
import {bus,panes,signs} from './trucks-bus.mjs'
import {bale,camper,glass as farmGlass,tractor} from './trucks-farm.mjs'

// Lamps along the sides: on the alloy edge of the tank, on the edge of the bed.
const MARKS={tanker:{sides:[-1.6,1.26,4.1],x:1.215,y:1.46},lorry:{sides:[-1.55,1.45,4.45],x:1.231,y:1.16}}
// Close-ups of the lorry cab, and the baked pieces of tanker and lorries. The
// tank itself is in the set `tanker`.
export default function*(){
  const box=cabShapes().truckCab.box,{body,glass}=new Cab().build()
  yield {name:'truckCab+',box,parts:body.parts(),edge:.6,shade:{reach:.45}}
  yield {name:'truckGlass+',box,parts:[[0,glass]],shade:false}
  yield {name:'truckTrim+',box,parts:[]}
  yield {name:'truckBright+',box,parts:[]}
  // Each of these is baked twice: with everything on it, and for the distance.
  const twice=function*(name,make,{close={},plain={},size=boxes[name]}={}){
    yield {name,box:size,parts:make(false).parts(),shade:{reach:.6},...plain}
    yield {name:name+'+',box:size,parts:make(true).parts(),edge:2,shade:{reach:.45},...close}
  }
  yield* twice('truckBumper',bumper)
  yield* twice('truckSpoiler',spoiler)
  yield* twice('truckHeadR',headlight,{size:boxes.truckHead,close:{shade:false,edge:0},plain:{shade:false}})
  const other=fine=>{const m=headlight(fine);for(const [f,mesh] of m.meshes)m.meshes.set(f,mesh.mirrored());return m}
  const {p:[x,y,z],s}=boxes.truckHead
  yield* twice('truckHeadL',other,{size:{p:[-x,y,z],s},close:{shade:false,edge:0},plain:{shade:false}})
  for(const kind of ['tanker','lorry'])yield* twice(kind+'Markers',fine=>markers(fine,MARKS[kind]),{size:boxes.truckMarkers,close:{shade:false,edge:0},plain:{shade:false}})
  yield* twice('tankerFrame',tankerFrame,{close:{edge:0}})
  yield* twice('lorryFrame',lorryFrame,{close:{edge:0}})
  yield* twice('lorryBox',container,{size:boxes.lorryLoad})
  yield* twice('lorryParcels',parcels,{size:boxes.lorryLoad})
  yield* twice('lorryTimber',timber,{size:boxes.lorryLoad})
  // On the roads through the country.
  yield* twice('lorryLogs',logs)
  yield* twice('tipperTub',tub)
  yield* twice('tipperStone',stone)
  yield* twice('tipperEmpty',crumbs,{size:boxes.tipperStone})
  yield* twice('lorryBales',bales)
  const lit={close:{shade:false,edge:0},plain:{shade:false}}
  yield* twice('busBody',bus)
  yield* twice('busGlass',panes,lit)
  for(const [name,text] of [['Airport','AIRPORT'],['Meridian','MERIDIAN'],['Harbor','HARBOR 7']])yield* twice('busSign'+name,signs(text),{size:boxes.busSign,...lit})
  yield* twice('tractorBody',tractor)
  yield* twice('tractorGlass',farmGlass,lit)
  yield* twice('tractorBale',bale)
  yield* twice('camperBody',camper)
}
