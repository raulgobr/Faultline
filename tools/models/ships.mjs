import {CAST} from '../../src/game/ship-plan.js'
import * as hull from './ships-hull.mjs'
import * as house from './ships-house.mjs'
import * as cargo from './ships-cargo.mjs'

// The container ship. Every piece comes twice: a plain one for the whole
// harbour and a close-up. Where a piece belongs and what it stands in for is in
// src/game/ship-plan.js, how much of it may be damaged as well.
const makers={
  freighterStern:hull.stern,freighterWaist:hull.waist,freighterBow:hull.bow,freighterDeck:hull.deck,
  freighterName:f=>hull.name('OSTERVIK',f),freighterNameWest:f=>hull.name('MERROW BAY',f),
  freighterBowGear:hull.bowGear,freighterSternGear:hull.sternGear,
  freighterHouse1:f=>house.house(0,f),freighterHouse2:f=>house.house(1,f),freighterHouse3:f=>house.house(2,f),freighterHouse4:f=>house.house(3,f),
  freighterBridge:house.bridge,freighterFunnel:house.funnel,freighterBoat:house.lifeboat,
  freighterCrane:cargo.crane,freighterHatchA:f=>cargo.hatch(0,f),freighterHatchB:f=>cargo.hatch(1,f),
  shipStack1:f=>cargo.stack(1,f),shipStack2:f=>cargo.stack(2,f),shipStack3:f=>cargo.stack(3,f),
  shipInner1:f=>cargo.stack(1,f,true),shipInner2:f=>cargo.stack(2,f,true),shipInner3:f=>cargo.stack(3,f,true)
}
export default function*(){
  const only=process.env.ONLY?.split(',')
  for(const [name,make] of Object.entries(makers)){
    if(only&&!only.includes(name))continue
    const {s}=CAST[name]
    for(const fine of [false,true])yield {name:name+(fine?'+':''),box:{p:[0,0,0],s},parts:make(fine).parts,shade:{reach:fine?.7:1.4,strength:.9}}
  }
}
