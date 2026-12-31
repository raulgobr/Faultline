import {PETROL} from '../../src/game/petrol-shapes.js'
import {F,K,letters} from './petrol-tools.mjs'
import * as pumps from './petrol-pump.mjs'
import * as roof from './petrol-canopy.mjs'
import * as shop from './petrol-shop.mjs'
import * as goods from './petrol-goods.mjs'
import * as yard from './petrol-yard.mjs'

// The petrol stations: node tools/models/bake.mjs petrol. Every piece has a
// plain version of a few hundred triangles and a close-up in the same box.
const box=name=>({p:PETROL[name][0],s:PETROL[name][1]})
const pairs={
  petrolPump:[pumps.pump,pumps.pumpFar],
  petrolColumn:[roof.column,roof.columnFar],petrolGuard:[roof.guard,roof.guardFar],petrolBin:[roof.bin,roof.binFar],petrolTray:[roof.tray,roof.trayFar],
  petrolFascia:[()=>roof.fascia(4.1),()=>roof.fasciaFar(4.1)],petrolFasciaEnd:[()=>roof.fascia(6.6),()=>roof.fasciaFar(6.6)],
  petrolWindow:[()=>shop.window(),()=>shop.windowFar()],petrolSide:[()=>shop.window(3,false),()=>shop.windowFar(3)],petrolDoor:[shop.door,shop.doorFar],
  petrolBack:[shop.back,shop.backFar],petrolSignWall:[shop.signWall,shop.signWallFar],petrolShopRoof:[shop.shopRoof,shop.shopRoofFar],
  petrolCooler:[()=>goods.cooler(true),()=>goods.cooler(false)],petrolShelf:[()=>goods.shelf(true),()=>goods.shelf(false)],petrolCounter:[()=>goods.counter(true),()=>goods.counter(false)],
  petrolBoard:[yard.board,yard.boardFar],petrolAir:[yard.air,yard.airFar],petrolVents:[yard.vents,yard.ventsFar],petrolCage:[yard.cage,yard.cageFar],
  petrolCrates:[()=>yard.crates(7),()=>yard.crates(5)],petrolIceBox:[yard.iceBox,yard.iceBoxFar]
}
const words={petrolNameTide:'TIDEFUEL',petrolNameKitti:'KITTIWAKE',petrolNameRed:'REDSHANK'}
export default function*(){
  for(const [name,[near,far]] of Object.entries(pairs)){
    yield {name,box:box(name),parts:K.gather(far()),shade:{reach:.35,strength:.8}}
    yield {name:name+'+',box:box(name),parts:K.gather(near()),shade:{reach:.4}}
  }
  for(const [name,word] of Object.entries(words)){
    const [,[w,h]]=PETROL[name]
    yield {name,box:box(name),parts:letters(word,w,h,{side:null,z1:.045}),shade:false}
    yield {name:name+'+',box:box(name),parts:letters(word,w,h),shade:{reach:.1,strength:.5}}
  }
  yield {name:'petrolPrices',box:box('petrolPrices'),parts:K.gather(yard.prices()),shade:false}
  // The ground belongs to the lists that are never written again, so these
  // have one version for every distance.
  for(const name of ['petrolIsland','petrolLid','petrolDrain'])yield {name,box:box(name),parts:K.gather(yard[name.slice(6).toLowerCase()]()),shade:{reach:.12,strength:.7}}
}
