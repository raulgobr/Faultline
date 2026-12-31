import {BOX} from '../../src/game/areas/works-models.js'
import * as rack from './industry-rack.mjs'
import * as tank from './industry-tank.mjs'
import * as vessel from './industry-vessel.mjs'
import * as machine from './industry-machine.mjs'
import * as yard from './industry-yard.mjs'

// Cinder Point: every model once as it is seen from afar and once,
// with a + behind its name, for a few metres. Their boxes are those of the game.
const MODELS={
  rackBent:rack.bent,rackHead:rack.head,rackPipes:rack.bundle,rackTop:rack.upper,rackTruss:rack.truss,worksValve:rack.valve,
  worksRail:rack.rail,worksRound:rack.round,worksRim:rack.rim,worksDeck:rack.deck,worksCage:rack.cage,worksFlight:rack.flight,
  tankWall8:tank.wall({R:17,H:15,half:Math.PI/8,floating:true}),tankWall4:tank.wall({R:7,H:15,half:Math.PI/4,floating:false}),
  tankStair:tank.stair,tankFoot:tank.fittings,tankRiser:tank.risers,tankFloat:tank.floating,tankCone:tank.cone,
  ballLegs:vessel.legs,ballTrim:vessel.ball,bulletTrim:vessel.bullet,columnTrim:vessel.column,columnRiser:vessel.riser,columnSkirt:vessel.skirt,
  worksPump:machine.pump,exchanger:machine.exchanger,fireMonitor:machine.monitor,hydrantPost:machine.hydrant,oilDrum:machine.drum,worksPallet:machine.pallet,
  worksCrate:machine.crate,pipeStock:machine.stock,chainFence:machine.netting,mastPole:machine.mast,mastFoot:machine.mastFoot,mastLamps:machine.lamps,
  tankCar:yard.wagon,loadArm:yard.arm,loadMeters:yard.meters,worksHeater:yard.heater,steelMast:yard.lattice,
  rackPortal:yard.portal,rackCanopy:yard.canopy,rackWalk:yard.walk,flareTip:yard.tip
}
export default function*(){
  for(const [name,build] of Object.entries(MODELS)){
    const [p,s]=BOX[name]
    for(const close of [false,true])yield {name:name+(close?'+':''),box:{p,s},parts:build(close),shade:close?{reach:.5,strength:.9}:{reach:.8,strength:.8},...build.open&&{open:true}}
  }
}
