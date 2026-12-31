import {BOXES} from '../../src/game/boss-mesh.js'
import {foot} from './boss-foot.mjs'
import {cylinder,piston,shin,shinPlates,thigh,thighPlates} from './boss-leg.mjs'
import {hull,hullBeacons,hullLamps,hullPlates} from './boss-hull.mjs'
import {deck,deckPlates,funnelGlow} from './boss-deck.mjs'
import {chin,gun,wing} from './boss-gun.mjs'
import {head,headPlates,lensGlass,visor} from './boss-head.mjs'
import {Body,F,flat,oblong} from './boss-kit.mjs'

// Goliath, the walking machine: every body in a close-up and in a version for the
// distance. The small things that glow look the same from everywhere.
const flatGlow=(w,h,way)=>()=>{const b=new Body(true);b.add(F.OWN,way(flat(oblong(w,h)).map(v=>{v[6]=.5;v[7]=.5})));return b}
const twins={goHull:hull,goHullPlates:hullPlates,goDeck:deck,goDeckPlates:deckPlates,goGun:gun,goWing:wing,goChin:chin,
  goHead:head,goHeadPlates:headPlates,goThigh:thigh,goThighPlates:thighPlates,goShin:shin,goShinPlates:shinPlates,goFoot:foot,goCylinder:cylinder,goPiston:piston}
const single={goHullLamps:hullLamps,goHullBeacons:hullBeacons,goFunnelGlow:funnelGlow,goLens:lensGlass,goVisor:visor,
  goHullGlow:flatGlow(3.8,1.4,m=>m.moved(0,-.15,8.13)),goGrilleHeat:flatGlow(4.2,2.24,m=>m.turned(1,-Math.PI/2).moved(.17,0,-2.4))}
export default function*(){
  const only=process.env.ONLY?.split(',')
  const wanted=name=>!only||only.includes(name)
  for(const [name,make] of Object.entries(twins)){
    if(!wanted(name))continue
    yield {name,box:BOXES[name],parts:make(false).parts,shade:{reach:1.4,strength:.9}}
    yield {name:name+'+',box:BOXES[name],parts:make(true).parts,shade:{reach:.9,strength:1}}
  }
  for(const [name,make] of Object.entries(single))if(wanted(name))yield {name,box:BOXES[name],parts:make().parts,shade:false}
}
