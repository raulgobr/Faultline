import {wheel} from './terminal-kit.mjs'
import * as hall from './terminal-hall.mjs'
import * as front from './terminal-front.mjs'
import * as inside from './terminal-inside.mjs'
import * as bridge from './terminal-bridge.mjs'
import * as ramp from './terminal-ramp.mjs'
import * as loaders from './terminal-loaders.mjs'
import * as trucks from './terminal-trucks.mjs'
import * as kerb from './terminal-kerb.mjs'
import * as tower from './terminal-tower.mjs'

// The terminal of Breakwater Field, its tower, bridges and ramp: node
// tools/models/bake.mjs terminal. The names and frames are those of
// src/game/areas/airport-rich.js: models without a box of their own stand in
// the frame of their member or prop, one unit to the metre.
const METRE={p:[0,0,0],s:[1,1,1]}
// Shade in the corners costs room in the file, and on a large flat panel it spreads as
// grime from the corners over all of it. So only small-boned things that people stand
// beside have it.
const SHADED=new Set(['hallSeats','bridgeLegs','rampCart','rampTractor','rampPusher','rampStairs','rampLoader','rampPower','rampFuelCab','rampTender',
  'rampTenderBody','kerbBench'].map(name=>name+'+'))
const RISE=4,vault=(wide,long)=>({p:[0,RISE/2,0],s:[wide,RISE,long]})
const empty=()=>({parts:[]})
// Tyres are barrels whose axle is y.
const wheelOf=()=>wheel(.33,.26,{nuts:8,n:30}).at({roll:Math.PI/2})
const list=[
  ...['Box','Rod','Drum','Barrel','Ring','Cone'].map(name=>['ramp'+name+'+',empty,{shade:false}]),
  ['rampWheel+',wheelOf,{box:{p:[0,0,0],s:[.66,.26,.66]}}],
  ['hallRoof+',hall.roof,{box:vault(12.42,12.46)}],['hallCeiling+',hall.ceiling,{box:vault(11.98,12.2)}],
  ['hallColumn+',hall.column],['hallTitle+',hall.title],['hallBoard+',hall.board],
  ['hallFront+',front.front],['hallDoor+',front.door],['hallGallery+',front.gallery],
  ['hallDesk+',inside.desk],['hallSeats+',inside.seats],['hallTrolleys+',()=>inside.trolleys()],
  ['bridgePost+',bridge.post],['bridgeInner+',bridge.inner],['bridgeOuter+',bridge.outer],['bridgeLegs+',bridge.legs],
  ['bridgeCab+',bridge.cab],['bridgePassage+',bridge.passage],
  ['rampCart+',ramp.cart],['rampBag+',ramp.bag,{box:{p:[0,0,0],s:[.58,.42,.54]}}],['rampTractor+',ramp.tractor],['rampPusher+',ramp.pusher],
  ['rampStairs+',loaders.stairs],['rampLoader+',loaders.loader],['rampFreight+',loaders.freight],['rampPower+',loaders.power],
  ['rampFuelCab+',trucks.fuelCab],['rampFuelTank+',trucks.fuelTank],['rampTender+',trucks.tender],['rampTenderBody+',trucks.tenderBody],['kerbMast+',trucks.mast],
  ['kerbBench+',kerb.bench],['kerbShelter+',kerb.shelter],['kerbTaxi+',kerb.taxi],['kerbBarrier+',kerb.barrier],['kerbBoard+',kerb.board],['kerbCone+',kerb.cone],
  ['towerFoot+',tower.foot],['towerShaft+',tower.shaft],['towerCollar+',tower.collar],['towerCab+',tower.cab],['towerRoof+',tower.roof],['towerMast+',tower.mast]
]
export default function*(){
  const only=process.env.ONLY?.split(',')
  for(const [name,make,options={}] of list)if(!only||only.some(n=>name.startsWith(n))){
    yield {name,box:METRE,parts:make().parts,shade:SHADED.has(name)&&{reach:.5,strength:.7},...options}
  }
}
