import {BOX} from '../../src/game/areas/power-models.js'
import {model} from '../../src/game/areas/power-shapes.js'
import * as lattice from './power-lattice.mjs'
import * as yard from './power-yard.mjs'
import * as hall from './power-hall.mjs'
import * as works from './power-works.mjs'
import * as gas from './power-gas.mjs'

// Dynamo Flats. Shapes that power-shapes.js draws get a close-up only, the machines
// of power-models.js a version for each distance.
export const TWINS={pylonFoot:lattice.pylonFoot,pylonWaist:lattice.pylonWaist,pylonHead:lattice.pylonHead,yardColumn:lattice.yardColumn,
  yardBeam:lattice.yardBeam,trestle:lattice.trestle,boom:lattice.boom,insulator:yard.insulator}
// Bays are only ever drawn near by, so they have no version for the distance.
export const BAYS={pwSheet:hall.sheetBay,pwGlazed:()=>hall.glazedBay(),pwGlazedOpen:()=>hall.glazedBay(true),pwGrille:hall.grille,pwDownpipe:hall.downpipe,
  pwWallLadder:hall.wallLadder,pwTrays:hall.trays,pwPlinth:hall.plinthBay,pwRoller:hall.rollerBay,pwDoor:hall.doorBay}
export const MODELS={pwTrafo:yard.trafo,pwTurret:yard.turret,pwCap:yard.cap,pwBreaker:yard.breaker,pwIsolator:yard.isolator,
  pwBelt:works.belt,pwSill:works.sill,pwCage:works.cage,pwLeg:works.leg,pwShoe:works.shoe,pwMain:works.main,pwRack:works.rack,pwSteam:works.steam,
  pwGas:gas.gas,pwIntake:gas.intake,pwStack:gas.stack,pwHoop:gas.hoop,pwDeck:gas.deck,pwRods:gas.rods,pwFence:gas.fence}
export default function*(){
  for(const [name,build] of Object.entries(TWINS)){
    const {p,s}=model(name)
    yield {name:name+'+',box:{p:p.toArray(),s:s.toArray()},parts:build(),shade:{reach:.35,strength:.8}}
  }
  for(const [name,build] of Object.entries(BAYS)){
    const [p,s]=BOX[name]
    yield {name,box:{p,s},parts:build(),shade:{reach:.4,strength:.85}}
  }
  for(const [name,build] of Object.entries(MODELS)){
    const [p,s]=BOX[name]
    for(const close of [false,true])yield {name:name+(close?'+':''),box:{p,s},parts:build(close),shade:close?{reach:.5,strength:.9}:{reach:.8,strength:.8}}
  }
}
