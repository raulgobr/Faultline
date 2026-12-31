import * as cutter from './boats-cutter.mjs'
import * as top from './boats-cutter-top.mjs'
import * as tugHull from './boats-tug-hull.mjs'
import * as tug from './boats-tug.mjs'

// Close-ups and normal versions of the harbour cutter and of the harbour
// tug: `node tools/models/bake.mjs boats` writes them. The landing craft and the motor boat are in the set `landing`.
function* versions(name,box,make){
  yield {name,box,parts:make(false).parts,shade:{reach:.8,strength:1}}
  yield {name:name+'+',box,parts:make(true).parts,shade:{reach:.6,strength:1}}
}
// The boxes are those of the parts in src/game/tug-model.js. Those of plating and
// deck lie inside the oval of the hull, so that their plain shadow does not show.
const TUG=[
  ['tugBow',[4,1.2,0],[8,.3,4.2],tugHull.bow],['tugStern',[-4,1.2,0],[8,.3,4.2],tugHull.stern],
  ['tugForedeck',[4,2.2,0],[8,.3,4.2],tugHull.foredeck],['tugAftdeck',[-4,2.2,0],[8,.3,4.2],tugHull.aftdeck],
  ['tugHouse',[2.4,3.6,0],[8.6,2.5,4.6],tug.house],['tugWheelhouse',[3.4,6,0],[3.9,2.3,3.7],tug.wheelhouse],
  ['tugFunnel',[-1.2,5.9,0],[1.5,3.2,1.5],tug.funnel],['tugMast',[3.2,9.2,0],[.16,4.2,.16],tug.mast],
  ['tugWinch',[-6,3,0],[1.6,1.4,2.2],tug.winch]
]
export default function*(){
  for(const [name,p,s,make] of TUG)yield* versions(name,{p,s},make)
  yield* versions('cutterKeel',cutter.BOX.keel,cutter.keel)
  yield* versions('cutterSide',cutter.BOX.side,cutter.side)
  yield* versions('cutterDeck',cutter.BOX.side,cutter.deck)
  for(const [name,key] of [['cutterAft','aft'],['cutterFore','fore'],['cutterBridge','bridge'],['cutterFunnel','funnel'],['cutterMast','mast'],
    ['cutterTender','tender'],['cutterDavit','davit'],['cutterMount','mount'],['cutterGun','gun'],['cutterBarrel','barrel']])yield* versions(name,top.BOX[key],top[key])
  for(const [name,box] of Object.entries(top.LINES))yield* versions(name,box,fine=>top.mooring(name,fine))
}
export const tints={cutterKeel:0x6e2a22,cutterDeck:0x5a625f,cutterFunnel:0x2b5592,cutterAft:0xe4e0d4,cutterFore:0xe4e0d4,cutterBridge:0xe4e0d4,cutterMount:0x8d9493,cutterGun:0x8d9493,
  tugBow:0x23282b,tugStern:0x23282b,tugForedeck:0x5c4a40,tugAftdeck:0x5c4a40,tugHouse:0xb9512c,tugWheelhouse:0xe4e0d4,tugFunnel:0x23282b,tugMast:0xe4e0d4,tugWinch:0x5b5f5e}
