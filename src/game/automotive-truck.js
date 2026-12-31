import {hull} from './automotive-parts.js'
import {tractor,truckKit} from './truck-parts.js'
import {tankParts} from './automotive-tanker.js'
import {seated} from './cabin-parts.js'

export function tankerStyle(){
  const kit=truckKit(),{sheet,add}=kit
  tractor(kit,'tanker',[-3.37,-.91,2.68,3.8])
  // The barrel and what hangs beside it, see automotive-tanker.js.
  tankParts(add)
  return sheet.finish(1.57,[2.4,3.14,9.4],[
    hull(.9,0,1.135,.71,9.38,14.5,-.5675),hull(.9,0,1.135,.71,9.38,14.5,.5675),
    hull(2.09,-3.39,2.36,1.92,2.55,13,0,{cabinHull:true}),
    hull(2.18,1.33,2.27,2.11,6.51,48),
    hull(.34,-3.37,2.3,.68,.85,4,0,{axle:true}),hull(.34,3.21,2.3,.68,1.89,6,0,{axle:true})
  ],{truck:true,seat:seated('truck'),inside:'truck',heavy:true})
}
