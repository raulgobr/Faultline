import {ENGINE} from '../../src/game/fleet-engine.js'
import {engineCab} from './rescue-engine-cab.mjs'
import {engineBody} from './rescue-engine-body.mjs'
import {engineLadder,engineTurntable,engineMonitor} from './rescue-engine-ladder.mjs'
import * as lamps from './rescue-engine-lamps.mjs'
import {F,Model} from './rescue-kit.mjs'

// The fire engine. Both levels of a shape use the box that the game scales it
// by, see fleet-engine.js. Lamps shine: nothing darkens them.
const levels=[false,true]
function* both(name,make,more={}){
  const [p,s]=ENGINE[name]
  for(const fine of levels)yield {name:name+(fine?'+':''),box:{p,s},parts:make(fine).parts,shade:{reach:.5,strength:1},...more}
}
export default function*(){
  const cabs=levels.map(engineCab)
  yield* both('engineSkirt',fine=>cabs[+fine].skirt)
  yield* both('engineTop',fine=>cabs[+fine].top,{preview:[.85,.85,.83]})
  const [p,s]=ENGINE.engineGlass
  yield {name:'engineGlass',box:{p,s},parts:new Model().add(F.OWN,cabs[1].glass).parts,shade:false,preview:[.05,.08,.1]}
  yield* both('engineBody',fine=>engineBody(fine).join(engineTurntable(fine)))
  yield* both('engineLadder',engineLadder)
  yield* both('engineMonitor',engineMonitor)
  const light={shade:false}
  yield* both('engineBeams',lamps.beams,{...light,preview:[1.5,1.5,1.4]})
  yield* both('engineStops',lamps.stops,{...light,preview:[1.3,.2,.1]})
  yield* both('engineAmbers',lamps.ambers,{...light,preview:[1.4,.7,.1]})
  yield* both('engineFlashL',lamps.flashL,{...light,preview:[1.5,.15,.1]})
  yield* both('engineFlashR',lamps.flashR,{...light,preview:[1.5,.15,.1]})
  yield* both('engineFlashW',lamps.flashW,{...light,preview:[1.5,1.5,1.5]})
}
