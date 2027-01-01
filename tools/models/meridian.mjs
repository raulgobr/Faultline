// The models of Meridian, the town of glass: its needle, what stands in the towers
// and the art on the squares. Every shape comes in two versions from the same
// function: plain for the whole town, and with its small parts (+) for close views.
import {NEEDLE,boxOf} from '../../src/game/areas/meridian-models.js'
import * as needle from './meridian-needle.mjs'
import * as rooms from './meridian-rooms.mjs'
import * as art from './meridian-art.mjs'

const list=[
  ...Array.from({length:NEEDLE.pieces},(_,i)=>['ndShaft'+i,needle.shaft(i)]),
  ['ndFin',needle.fin],['ndCup',needle.cup],['ndRoof',needle.roof],['ndDeck',needle.deck],['ndMast',needle.mast],['ndPanels',needle.panels],['mdCabin',needle.cabin],
  ['mdDesks',rooms.desks],['mdMeet',rooms.meeting],['mdLounge',rooms.lounge],['mdBed',rooms.bed],['mdShelves',rooms.shelves],['mdReception',rooms.reception],['mdDine',rooms.dine],['mdStairs',rooms.stairs],
  ['arKnot',art.knot],['arRibbon',art.ribbon],['arWave',art.wave]
]
export default function*(){
  for(const [name,make] of list){
    const box=boxOf(name)
    yield {name,box,parts:make(false).parts(),shade:{reach:.5,strength:.7}}
    yield {name:name+'+',box,parts:make(true).parts(),shade:{reach:.5,strength:1}}
  }
}
