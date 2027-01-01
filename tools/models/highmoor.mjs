// The mountain village Highmoor. Every shape comes from one function in two
// versions: plain for the whole village, and with all its small parts (+).
import {boxOf} from '../../src/game/areas/highmoor-models.js'
import * as chalet from './highmoor-chalet.mjs'
import * as roofs from './highmoor-roofs.mjs'
import * as hotel from './highmoor-hotel.mjs'
import * as church from './highmoor-church.mjs'
import * as street from './highmoor-street.mjs'
import * as yard from './highmoor-yard.mjs'

const list=[
  ['moorStone',chalet.stone],['moorLog',chalet.logs],['moorGable',chalet.gable],['moorCorner',chalet.corner],['moorWindow',chalet.window],['moorDoor',chalet.door],
  ['moorBalcony',chalet.balcony],['moorLoggia',fine=>chalet.balcony(fine,{w:5.2,high:3.86,posts:[-2.52,0,2.52],beds:[-1.3,1.3]})],['moorWood',chalet.firewood],
  // No baked shade on what lies in the light: half a roof can be drawn close up
  // while the other half is still plain.
  ['moorRoof',roofs.roof,false],['moorRidge',roofs.ridge,false],['moorBarge',roofs.barge,false],['moorSnow',roofs.snow,false],['moorDrift',roofs.drift,false],['moorChimney',roofs.chimney],
  ['moorTurret',hotel.turret,false],['moorCone',hotel.cone,false],['moorMansard',hotel.mansard,false],['moorPorch',hotel.porch,false],['moorSteps',fine=>hotel.porch(fine,true),false],['moorIron',hotel.iron],['moorClad',hotel.clad,false],['moorCrest',hotel.crest,false],
  ['moorShaft',church.shaft],['moorBelfry',church.belfry],['moorSteeple',church.steeple,false],['moorNave',church.nave],
  ['moorFountain',street.fountain],['moorStall',street.stall],['moorLamp',street.lamp],['moorBench',street.bench],['moorRack',street.rack],['moorSledge',street.sledge],
  ['moorPost',street.post],['moorGun',street.gun],['moorCarriage',street.carriage],['moorRail',street.rail],['moorDry',street.dry],['moorFlag',street.flag],['moorPennant',street.pennants],['moorGroomer',street.groomer],
  ['moorBed',street.bed,false],['moorTable',street.table],['moorHeap',street.heap,false],['moorTub',street.tub,false],['moorPole',street.pole,false],
  ['moorPatch',yard.patch,false],['moorHay',yard.hay,false],['moorHive',yard.hive],['moorChop',yard.chop],['moorCans',yard.cans],['moorSnowman',yard.snowman,false],['moorBush',yard.bush,false]
]
export default function*(){
  for(const [name,make,shaded=true] of list){
    const box=boxOf(name)
    yield {name,box,parts:make(false).parts,shade:shaded&&{reach:.4,strength:.5}}
    yield {name:name+'+',box,parts:make(true).parts,shade:shaded&&{reach:.22,strength:.7}}
  }
}
