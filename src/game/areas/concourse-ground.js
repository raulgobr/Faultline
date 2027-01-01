import {MAT as M} from '../common.js'
import {stand} from './concourse-shapes.js'
import {CHALK,FLOOR} from './airport-parts.js'
import {ASPHALT,SLABS,layers} from './airport-ground.js'
import {PIERS} from '../airfield-plan.js'
import {BACK,BAY,COUNT,FRONT,LINE,MIDDLE,PIER,centre} from './concourse-plan.js'

// The ground around the new terminal: the floor of the lower hall, the kerb below the
// raised drive, and the lanes for carts beside the piers.
const HALF=COUNT*BAY/2
export function ground(kit){
  const {pave}=layers(kit)
  // From the kerb of the road to the lane behind the hall.
  kit.box(MIDDLE,.202,656.5,HALF*2+4,.12,63,0xc3bcb0,M.PAVING)
  // Polished stone inside. It lies near enough to everybody who sees it.
  const deep=(BACK-FRONT)/2
  for(let i=0;i<COUNT;i++)for(const v of [FRONT+deep/2,BACK-deep/2])kit.fixed(stand('cncFloor+',centre(i),FLOOR+.012,LINE+v,CHALK,{kz:deep/20}))
  pave(MIDDLE-HALF-2,MIDDLE+HALF+2,623.45,630.4,ASPHALT,.268)
  pave(MIDDLE-HALF-30,MIDDLE+HALF+30,688.6,700,SLABS,.262)
  for(const p of PIERS)pave(p.x-PIER.half-6,p.x+PIER.half+6,700,p.z1+6,SLABS,.262)
}
