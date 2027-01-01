import {BOX} from '../../src/game/areas/concourse-shapes.js'
import {BAY,PIER} from '../../src/game/areas/concourse-plan.js'
import * as hall from './concourse-hall.mjs'
import * as pier from './concourse-pier.mjs'
import * as ways from './concourse-ways.mjs'
import * as inside from './concourse-inside.mjs'
import * as shops from './concourse-shops.mjs'
import * as front from './concourse-front.mjs'

// Breakwater International, the new terminal: node tools/models/bake.mjs concourse.
// Every shape is there twice, as it is seen from afar and, with a plus, from near by.
// The boxes are those of src/game/areas/concourse-shapes.js.
const plain={shade:false}
const list=[
  ...['A','B','C'].flatMap((id,n)=>[['cncRoof'+id,near=>hall.roof(n,near)],['cncCeil'+id,near=>hall.ceiling(n,near)]]),
  ['cncSlot',hall.slot],['cncCrownF',near=>hall.crown(0,near)],['cncCrownB',near=>hall.crown(1,near)],['cncTrunk',hall.trunk],
  ['cncDoors',near=>hall.low(true,near)],['cncLow',near=>hall.low(false,near)],['cncGrid',hall.grid],['cncBrow',hall.browFrame],['cncLens',hall.lens],
  ['cncBack',hall.back],['cncFloor',near=>hall.floor(BAY,20,near)],['pierFloor',near=>hall.floor(24,PIER.long,near)],
  ['pierBase',pier.base],['pierGlass',pier.glass],['pierGate',pier.gate],['pierRoof',pier.roof],['pierCeil',pier.ceiling],
  ['cncEscalator',ways.escalator],['cncTreads',ways.treads],['cncStairs',ways.stairs],['cncWalk',ways.walkway],['cncWalkEnd',ways.walkEnd],['cncPallets',ways.pallets],['cncSoffit',ways.soffit],
  ['cncIsland',inside.island],['cncLane',inside.lane],['cncCarousel',inside.carousel],['cncGateDesk',inside.gateDesk],['cncKiosk',inside.kiosk],['cncInfo',inside.info],['cncBoard',inside.board],['cncPlanter',inside.planter],
  ['cncShop',shops.shop],['cncCounter',shops.counter],['cncWc',shops.washroom],['cncRacer',shops.racer],
  ['cncTrain',front.train],['cncNose',front.nose],['cncCanopy',front.canopy]
]
// Sheets of glass look the same from everywhere.
const ONCE=new Set(['cncSlot','cncLens'])
export default function*(){
  const only=process.env.ONLY?.split(',')
  for(const [name,make,options={}] of list)if(!only||only.some(n=>name.startsWith(n)))for(const near of ONCE.has(name)?[false]:[false,true])
    yield {name:name+(near?'+':''),box:BOX[name],parts:make(near).parts,...plain,...options}
}
