import {PIECES} from '../../src/game/landing-pieces.js'
import {BARGE_PIECES} from '../../src/game/barge-model.js'
import * as barge from './landing-barge.mjs'
import * as hull from './landing-hull.mjs'
import * as house from './landing-house.mjs'
import * as crew from './landing-crew.mjs'
import * as boat from './landing-boat.mjs'
import * as cockpit from './landing-cockpit.mjs'

// The landing craft, the motor boat and the stone barge, every piece once as it is seen from the
// next quay and once from close by. `node tools/models/bake.mjs landing`
const makers={
  landerSide:fine=>hull.side(fine,false),landerFender:fine=>hull.side(fine,true),landerBay:fine=>hull.bay(fine,false),landerLocker:fine=>hull.bay(fine,true),
  landerDeck:hull.deck,landerBow:hull.bow,landerBowPort:hull.bowPort,landerStern:hull.stern,landerRamp:hull.ramp,
  landerHouse:house.house,landerBridge:house.bridge,landerRoof:house.roof,landerGun:house.gun,landerEngine:house.engine,landerGunner:crew.gunner,landerHand:crew.hand,
  motorboatKeel:boat.keel,motorboatSide:boat.side,motorboatDeck:boat.deck,motorboatForedeck:boat.foredeck,motorboatCowl:boat.cowl,motorboatLeg:boat.leg,
  motorboatHelm:cockpit.helm,motorboatScreen:cockpit.screen,motorboatSeat:cockpit.seat,motorboatBench:cockpit.bench,motorboatArch:cockpit.arch,
  bargeHull:barge.hull,bargeDeck:barge.deck,bargeStone:barge.stone
}
const boxOf=name=>{
  const [x,y,z,w,h,d]=PIECES[name]??BARGE_PIECES[name]
  return {p:[x,y,z],s:[w,h,d]}
}
export default function*(){
  for(const [name,make] of Object.entries(makers)){
    yield {name,box:boxOf(name),parts:make(false).parts,shade:{reach:.8,strength:.9}}
    yield {name:name+'+',box:boxOf(name),parts:make(true).parts,shade:{reach:.5,strength:1}}
  }
}
