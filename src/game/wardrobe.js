import {seededChoice} from './common.js'
import {dressFor} from './crowd-trades.js'

const SKIN=[0x7d5a49,0xb08a74,0xcfa892,0xdfc1ae,0x966f5c,0x553d33]
const HAIR=[0x302a2b,0x533933,0x211c1a,0x795b43,0xac8c58,0x867c6f]
// Dark skin goes with dark hair, or with grey.
const DARK=new Set([SKIN[0],SKIN[4],SKIN[5]]),DARK_HAIR=[0x302a2b,0x2b211e,0x211c1a,0x3a2c26,0x1c1918,0x6d6762]
const COATS=[0x354968,0x273b4b,0xcdcbc4,0x94372c,0x46584b,0x201e24,0x92816d,0xbc843e,0x748e9f,0x57524c]
const PANTS=[0x283143,0x504d49,0x2d2929,0x63554a,0x485a73,0x1f2226]
export const UNIFORM={engine:0x493d32,patrol:0x20324c,apc:0x687052,truck:0x6d6a4c,ambulance:0x2f5a3c}

// Drawn from the simulation's random stream. Every route, delay and pace is
// picked after these values, so the number and order of draws never change.
// `trade` is what somebody does in one of the districts on the shores.
export function wardrobe(role,rng,trade=null){
  const pick=list=>seededChoice(rng,list)
  const suit=rng()<.24, uniform=UNIFORM[role], pants=uniform||pick(PANTS), skin=pick(SKIN)
  // Light shoes never go with a suit.
  const shoes=kind=>kind<.52?0x242326:kind<.68?0x4a3123:kind<.81?0x382a22:suit?0x242326:0xb6b4ae
  const style={skin,hair:pick(DARK.has(skin)?DARK_HAIR:HAIR),pants,coat:uniform||(suit?pants:pick(COATS)),
    shoe:uniform?0x242326:shoes(rng()),long:rng()<.3,short:!suit&&rng()<.29,
    guard:rng()<.41,suit,bag:!suit&&rng()<.27?pick(PANTS):0,
    size:.926+rng()*.161,width:uniform?.415:.356+rng()*.081,trade,haul:0,tint:0}
  return trade?dressFor(style):style
}
