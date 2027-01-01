import {ID,MAT as M,part} from './common.js'
import {hull,paintSlot} from './automotive-parts.js'
import {outline,tractor,truckKit} from './truck-parts.js'
import {TRUCK_BOXES} from './truck-boxes.js'
import {seated} from './cabin-parts.js'

// Who else is on the roads since the city has a country around it: lorries with logs,
// stone and straw, the buses, tractors and campers. The models are baked, see
// trucks-country.mjs, trucks-bus.mjs and trucks-farm.mjs in tools/models.
const BARK=0x6b5340,STONE=0x8d867a,STRAW=0xcfae5a,LAMP=0xfff0c2,STOP=0xca2a19,AMBER=0xffa12e

// A lorry with something else on its chassis, as in automotive-lorry.js.
const AXLES=[-3.37,2.3,3.5]
function hauler(load,{high,long,at,weight},mass){
  const kit=truckKit()
  tractor(kit,'lorry',AXLES)
  load(kit)
  const low=1.24
  return kit.sheet.finish(high*.5,[2.46,high,9.4],[
    hull(.88,0,2.3,.72,9.38,28),
    hull(2.09,-3.39,2.36,1.92,2.55,13,0,{cabinHull:true}),
    hull((low+high)*.5,at,2.44,high-low,long,weight),
    hull(.34,-3.37,2.3,.68,.85,4,0,{axle:true}),hull(.34,2.9,2.3,.68,1.89,6,0,{axle:true})
  ],{mass,seat:seated('truck'),inside:'truck',heavy:true})
}
const logger=()=>hauler(({baked})=>baked('lorryLogs',BARK,M.METAL,outline),{high:3.5,long:6.1,at:1.55,weight:46},14.5)
const straw=()=>hauler(({baked})=>baked('lorryBales',STRAW,M.METAL,outline),{high:3.6,long:6.1,at:1.52,weight:22},8.6)
// Every third tub comes back empty from the building sites.
const HEAPS=['tipperStone','tipperEmpty','tipperStone']
const tipper=()=>hauler(({baked})=>{
  baked('tipperTub',paintSlot,M.METAL,outline)
  baked(HEAPS[0],STONE,M.CONCRETE,{...outline,variants:HEAPS},TRUCK_BOXES.tipperStone)
},{high:3.5,long:6.06,at:1.52,weight:52},16)

const SIGNS=['busSignMeridian','busSignAirport','busSignHarbor']
function bus(){
  const {sheet,add,baked}=truckKit()
  baked('busBody',paintSlot,M.CAB,outline)
  baked('busGlass',0x10191f,M.GLASS,{...outline,thin:true,param:2,glazed:true})
  baked(SIGNS[0],AMBER,M.GLOW,{road:true,thin:true,variants:SIGNS},TRUCK_BOXES.busSign)
  for(const side of [-1,1]){
    for(const x of [.7,.9])add(side*x,.83,-5.235,.15,.15,.03,LAMP,M.GLOW,undefined,'trim',{road:true})
    sheet.lights.push(add(side*1.03,1.27,5.215,.14,.13,.03,STOP,M.GLOW,undefined,'trim',{road:true}))
    for(const at of [-2.95,2.75])sheet.wheel(side*1.13,.5,at,.5,.28,{rim:.6,face:'steel',steered:at<0})
  }
  return sheet.finish(1.6,[2.5,3.2,10.44],[
    hull(.68,0,2.36,.62,10.3,40),
    hull(2.05,0,2.48,2.1,10.4,30,0,{cabinHull:true}),
    hull(.34,-2.95,2.3,.68,.9,4,0,{axle:true}),hull(.34,2.75,2.3,.68,.9,6,0,{axle:true})
  ],{mass:10.5,seat:{head:2.1,x:.58,z:-4.3},heavy:true})
}

function farm(){
  const {sheet,baked}=truckKit()
  baked('tractorBody',paintSlot,M.CAB,outline)
  baked('tractorGlass',0x1b2a2e,M.GLASS,{...outline,thin:true,param:2,glazed:true})
  baked('tractorBale',STRAW,M.METAL,{...outline,loose:true})
  for(const side of [-1,1]){
    sheet.wheel(side*.76,.52,-1.42,.52,.32,{rim:.56,face:'steel',steered:true})
    sheet.wheel(side*.8,.8,.72,.8,.44,{rim:.6,face:'steel',steered:false})
  }
  return sheet.finish(1.42,[2.1,2.84,5.2],[
    hull(1.1,-.3,1.1,1.1,3.9,26),hull(2,.36,1.4,1.5,1.8,8,0,{cabinHull:true}),hull(1.12,2.36,1.16,1.2,1.2,5),
    hull(.4,-1.42,1.9,.8,.8,5,0,{axle:true}),hull(.6,.72,2.06,1.2,1.4,12,0,{axle:true})
  ],{mass:4.4,seat:{head:2.15,x:0,z:.5}})
}
// Long and heavy ones first, see isTruck() in automotive-parts.js.
export function countryStyle(kind){
  return kind==='logger'?logger():kind==='tipper'?tipper():kind==='straw'?straw():kind==='bus'?bus():kind==='tractor'?farm():null
}

// The house on the back of a van: what stands higher and wider than the van does.
export const camperBody={s:[2.24,3.1,5.56],mass:3.3,hulls:[[2.1,.95,2.22,1.7,3.5,16]]}
export function camperKit(sheet){
  const {p,s}=TRUCK_BOXES.camperBody
  sheet.piece(part(...p,...s,0xf1eee6,M.PLAIN,ID,'camperBody'),outline)
}
// How fast they go, as a share of what a car does in the same place.
export const PACE={tractor:.48,straw:.84,logger:.9,tipper:.92,bus:.9,camper:.93}
