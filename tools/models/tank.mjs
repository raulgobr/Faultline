// The battle tank: hull, skirts, turret, gun and everything that turns.
// src/game/fleet-tank.js puts the shapes together again.
import {FINISH as F} from '../../src/game/finishes.js'
import {belts,farBelts,wheels,skirtShapes} from './tank-gear.mjs'
import {hull,tub} from './tank-hull.mjs'
import {turret,roof,stowage} from './tank-turret.mjs'
import {mantlet,barrel} from './tank-gun.mjs'

// Boxes of the parts in the frame of the tank. fleet-tank.js has the same.
import {boxes} from '../../src/game/tank-boxes.js'

function* pair(name,make,against=()=>[],{reach=.35,edge=0,strength=1}={}){
  for(const close of [false,true]){
    const pile=make(close)
    yield {name:name+(close?'+':''),box:boxes[name],parts:pile.parts,against:close?against():[],
      shade:close?{reach,strength}:{reach:.5,strength:.7},edge:close?edge:undefined}
  }
}
const mesh=pile=>pile.parts.map(([,m])=>m)
export default function*(){
  // Every piece darkens the others that touch it.
  const plain={hull:mesh(hull(false)),tub:mesh(tub(false)),turret:mesh(turret(false,false)),gun:mesh(mantlet(false))}
  yield* pair('tankTub',tub,()=>plain.hull,{reach:.5})
  yield* pair('tankHull',hull,()=>plain.turret,{reach:.4,edge:1.9})
  yield* pair('tankTurret',c=>turret(c,false),()=>plain.hull)
  yield* pair('tankTurretOdd',c=>turret(c,true),()=>plain.hull)
  yield* pair('tankRoof',roof,()=>plain.turret)
  yield* pair('tankStowage',stowage)
  yield* pair('tankMantlet',mantlet,()=>plain.turret)
  yield* pair('tankBarrel',barrel,()=>[])
  yield* skirtShapes(plain.hull)
  yield* wheels()
  yield* belts()
  yield farBelts()
}
