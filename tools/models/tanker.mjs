import {tankerShapes} from '../../src/game/automotive-tanker.js'
import {barrelFine,fittings} from './tanker-tank.mjs'
import {sides} from './tanker-sides.mjs'
import {vesselFar,kitFar,sidesFar} from './tanker-far.mjs'
import {taxiShapes} from '../../src/game/automotive-taxi.js'
import {marks,lamp,base} from './tanker-taxi.mjs'
import {FINISH as F} from '../../src/game/finishes.js'

// The body of the fuel tanker and what makes a saloon a taxi. Grease gathers
// where the baked light is low, so full strength would hide the white paint in
// the shade of the barrel.
export default function*(){
  const shapes=tankerShapes(),box=name=>shapes[name].box
  const kit=fittings().parts(),plate=barrelFine()
  yield {name:'vessel',box:box('vessel'),parts:vesselFar().parts(),shade:false}
  yield {name:'vessel+',box:box('vessel'),parts:[[F.ALUMINIUM,plate]],against:[kit],shade:{reach:.35}}
  yield {name:'tankerKit',box:box('tankerKit'),parts:kitFar().parts(),shade:false}
  yield {name:'tankerKit+',box:box('tankerKit'),parts:kit,against:[plate],shade:{reach:.3,strength:.75}}
  yield {name:'tankerSides',box:box('tankerSides'),parts:sidesFar().parts(),shade:{reach:.5,strength:.35}}
  yield {name:'tankerSides+',box:box('tankerSides'),parts:sides().parts(),against:[plate],shade:{reach:.35,strength:.6}}
  const taxi=taxiShapes()
  for(const plus of ['','+']){
    const fine=!!plus,at=name=>({name:name+plus,box:taxi[name].box})
    yield {...at('taxiMarks'),parts:marks(fine).parts(),shade:false}
    yield {...at('taxiLamp'),parts:lamp(fine).parts(),shade:false}
    yield {...at('taxiBase'),parts:base(fine).parts(),shade:fine&&{reach:.12}}
  }
}
