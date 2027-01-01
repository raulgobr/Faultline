import {PITCH} from '../common.js'
import {halls} from './meridian-halls.js'
import {towers} from './meridian-towers.js'
import {blocks} from './meridian-blocks.js'
import {streets} from './meridian-streets.js'

// Meridian, the new town across the eastern channel: twenty lots of 97 by 97 m
// between broad streets, four from the water (west) to the east and five from
// north to south. The towers are in meridian-towers*.js, what stands in the
// streets in meridian-streets.js, the public halls in meridian-halls*.js.
//
// The axis of the town runs along z=0: the steps at the channel, the needle, the
// park and the terraced tower. Low halls stand at the water, so that the towers
// behind them are seen from the bay.
//
//   z      x=1008        1120          1232          1344
//  -224    sail          station *     net           gardens
//  -112    opera *       galleria *    helix         stack
//     0    steps *       needle        park *        terraces
//   112    arena *       museum *      twins         wedge
//   224    courts        exchange      arcades       market *
//
// Lots with a star belong to the halls and squares.
export const PLAN=[
  ['sail','station','net','gardens'],
  ['opera','galleria','helix','stack'],
  ['steps','needle','park','terraces'],
  ['arena','museum','twins','wedge'],
  ['courts','exchange','arcades','market']
]
export const HALLS=['station','opera','galleria','steps','park','arena','museum','market']
const COLUMNS=[18,20,22,24],ROWS=[-4,-2,0,2,4]

// The lots by name: the rectangle inside the kerbs {x0,x1,z0,z1} as in plots.js,
// `street` tells on which sides (west, south, east, north) a street runs, and x,z
// is the middle. The outer 4.6 m are pavement with the lamps of the streets.
export function lotsByName(kit){
  const lots={}
  PLAN.forEach((row,j)=>row.forEach((name,i)=>{
    const x=COLUMNS[i]*PITCH,z=ROWS[j]*PITCH,lot=kit.lots.find(l=>x>l.x0&&x<l.x1&&z>l.z0&&z<l.z1)
    lots[name]={...lot,name,x,z}
  }))
  return lots
}

export function meridian(kit){
  const lots=lotsByName(kit)
  kit.place(kit.area.name,(kit.area.left+kit.area.right)*28,(kit.area.top+kit.area.bottom)*28)
  towers(kit,lots)
  blocks(kit,lots)
  streets(kit,lots)
  halls(kit,Object.fromEntries(HALLS.map(name=>[name,lots[name]])))
}
