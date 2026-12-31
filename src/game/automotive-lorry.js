import {MAT as M} from './common.js'
import {hull,loadSlot} from './automotive-parts.js'
import {outline,tractor,truckKit} from './truck-parts.js'
import {TRUCK_BOXES} from './truck-boxes.js'
import {seated} from './cabin-parts.js'

// Twenty feet of container, the box body of a parcel firm, or boards and pipes
// under straps. Which one it is comes with the number of the lorry.
const BED=1.24,LOAD={x:2.44,y:2.59,z:6.06,at:1.52},LOADS=['lorryBox','lorryParcels','lorryTimber']
export function lorryStyle(){
  const kit=truckKit(),{sheet,baked}=kit
  tractor(kit,'lorry',[-3.37,2.3,3.5])
  baked(LOADS[0],loadSlot,M.METAL,{...outline,variants:LOADS},TRUCK_BOXES.lorryLoad)
  const high=BED+LOAD.y
  return sheet.finish(high*.5,[LOAD.x,high,9.4],[
    hull(.88,0,2.3,.72,9.38,28),
    hull(2.09,-3.39,2.36,1.92,2.55,13,0,{cabinHull:true}),
    hull(BED+LOAD.y*.5,LOAD.at,LOAD.x,LOAD.y,LOAD.z,40),
    hull(.34,-3.37,2.3,.68,.85,4,0,{axle:true}),hull(.34,2.9,2.3,.68,1.89,6,0,{axle:true})
  ],{mass:11.8,seat:seated('truck'),inside:'truck',heavy:true})
}

// The squad truck for the roads of the fort belongs to the army's models.
export {armyStyle} from './automotive-army.js'
