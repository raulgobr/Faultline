// The models of the Lantern Quarter and Brightwater Pier. Every shape comes in
// two versions from the same function: plain for the whole district, and with all
// its small parts (+) for whoever stands before it.
import {boxOf} from '../../src/game/areas/east-models.js'
import * as lanes from './east-lanes.mjs'
import * as houses from './east-houses.mjs'
import * as roofs from './east-roofs.mjs'
import * as marks from './east-landmarks.mjs'
import * as square from './east-square.mjs'

const list=[
  ['marketStall',lanes.stall],['marketBulbs',lanes.stallBulbs,true],
  ['crateRound',lanes.crateRound],['crateLong',lanes.crateLong],['crateLeaf',lanes.crateLeaf],['flowerBucket',lanes.flowerBucket],
  ['lampPost',lanes.lampPost],['lampArms',lanes.lampArms],['lampHead',lanes.lampHead],['lampGlow',lanes.lampGlow,true],
  ['paperString',lanes.paperString],['bulbString',lanes.bulbString],['bulbStringLit',lanes.bulbStringLit,true],
  ['oldBench',lanes.bench],['cask',lanes.cask],['washLines',lanes.washing],
  // Small houses
  ['houseDoorL',fine=>houses.houseDoor(-1,fine)],['houseDoorR',fine=>houses.houseDoor(1,fine)],['houseUpper',houses.houseUpper],['socle',houses.socle],
  ['quoins1',fine=>houses.quoins(3.9,0,fine)],['quoins2',fine=>houses.quoins(7.8,0,fine)],['quoinsPipe1',fine=>houses.quoins(3.9,1,fine)],['quoinsPipe2',fine=>houses.quoins(7.8,1,fine)],
  ['smallGable',fine=>roofs.smallGable(0,fine)],['timberGable',fine=>roofs.smallGable(1,fine)],['eavesBoard',roofs.eavesBoard],
  // Tall houses, a bay of a storey each
  ['bayTrim',houses.bayTrim],['bayShutters',houses.bayShutters],['flowerBox',fine=>houses.flowerBox(1.36,fine)],['oldCornice',houses.cornice],['belt',houses.belt],['oldPipe',houses.downpipe],
  ['oriel',houses.oriel],['orielFoot',houses.orielFoot],['orielRoof',houses.orielRoof],
  ['shopBoard',houses.shopBoard],['shopLamps',houses.shopLamps,true],['shopRiser',houses.shopRiser],['shopDoor',houses.shopDoor],
  ['awning',houses.awning],['bladeSign',houses.bladeSign],['lanternArms',houses.lanternArms],
  // Roofs
  ['gableStep',roofs.gableStep],['atticWindow',fine=>roofs.atticWindow(0,fine)],['atticHoist',fine=>roofs.atticWindow(1,fine)],
  ['stackTop',fine=>roofs.stackTop(2,fine)],['stackPot',fine=>roofs.stackTop(1,fine)],['dormer',roofs.dormer],['dormerRoof',roofs.dormerRoof],['ridgeTiles',roofs.ridgeTiles],
  // Landmarks
  ['clockFace',marks.clockFace],['archDoor',marks.archDoor],['slitWindow',marks.slit],['lancet',marks.lancet],['roseWindow',marks.rose],['louvres',marks.louvres],['churchBell',marks.bell],['weatherCock',marks.vane],
  ['marketPost',marks.marketPost],['marketBracket',marks.marketBracket],['marketRoof',marks.marketRoof],['marketTruss',marks.marketTruss],
  ['spoutFish',marks.spoutFish],['fountainBasin',marks.basin],['fountainBowl',marks.bowl],['fountainCrown',marks.fountainCrown],
  ['gatePost',square.gatePost],['gateBeam',square.gateBeam],['gateRoof',square.gateRoof],['lamplighter',square.lamplighter],['plinth',square.plinth],
  ['bandPost',square.bandPost],['bandRail',square.bandRail],['bandRoof',square.bandRoof],['flutedShaft',square.fluted],['columnFoot',square.columnFoot],['columnHead',square.columnHead]
]
export default function*(){
  for(const [name,make,single] of list){
    const box=boxOf(name)
    yield {name,box,parts:make(false).parts(),shade:{reach:.5,strength:.8}}
    if(!single)yield {name:name+'+',box,parts:make(true).parts(),shade:{reach:.5,strength:1}}
  }
}
