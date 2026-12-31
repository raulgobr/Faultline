import {Model} from './apc-tools.mjs'
import {back,body,front,sides} from './apc-hull.mjs'
import {onRoof,runningGear,stowage} from './apc-rig.mjs'
import {gun,turret} from './apc-turret.mjs'
import {cab} from './apc-cab.mjs'
import {bed,frame,gate} from './apc-truck.mjs'
import {bay,end,passenger,roll} from './apc-tent.mjs'
import {APC} from '../../src/game/fleet-apc.js'
import {TENT,TRUCK,canvasBoxes,truckShapes} from '../../src/game/army-truck.js'

// Vehicles of the army: the eight-wheeled carrier and the truck of a squad.
const made=(close,...builders)=>{
  const m=new Model(close)
  for(const build of builders)build(m)
  return m.parts
}
export default function*(){
  for(const close of [false,true]){
    const plus=close?'+':'',shade={reach:.45,strength:.9},edge=close?1.2:0
    yield {name:'apcHull'+plus,box:APC.hull,parts:made(close,body,front,sides,back,runningGear,onRoof,stowage),shade,edge}
    yield {name:'apcTurret'+plus,box:APC.turret,parts:made(close,turret),shade:{reach:.3,strength:.9},edge}
    yield {name:'apcGun'+plus,box:APC.gun,parts:made(close,gun),shade:{reach:.2,strength:.9}}
    yield* truck(close,plus)
  }
}
function* truck(close,plus){
  const {arch,rows,HEM,BAY,FLOOR}=TENT,shade={reach:.4,strength:.9}
  // The hoops run just below the canvas and end in the boards.
  const hoops=[...rows].map(t=>arch(t,0,-.03)).map(([x,y],i)=>i===rows.length-1?[x,FLOOR+.5]:[x,y])
  yield {name:'squadCab'+plus,box:TRUCK.cab,parts:made(close,cab),shade,edge:0}
  yield {name:'truckFrame'+plus,box:TRUCK.frame,parts:made(close,frame),shade,edge:0}
  yield {name:'truckBed'+plus,box:TRUCK.bed,parts:made(close,m=>bed(m,hoops)),shade,edge:0}
  yield {name:'truckGate'+plus,box:TRUCK.gate,parts:made(close,gate),shade:{reach:.15,strength:.8}}
  yield {name:'truckRoll'+plus,box:{p:[0,0,0],s:TRUCK.roll.s},parts:made(close,m=>roll(m,1.72,.085)),shade:{reach:.1,strength:.8}}
  yield {name:'truckSquad'+plus,box:TRUCK.squad,parts:made(close,passenger),shade:{reach:.25,strength:.9}}
  if(!close)return
  // The plain canvas is made in the game, because its shape is needed there.
  truckShapes()
  yield {name:'truckCanvas+',box:canvasBoxes.truckCanvas,parts:made(true,m=>bay(m,arch,BAY)),shade:{reach:.08,strength:.7},open:true}
  yield {name:'truckEnd+',box:canvasBoxes.truckEnd,parts:made(true,m=>end(m,arch,HEM)),shade:{reach:.08,strength:.7},open:true}
}
