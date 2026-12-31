import {fighterPieces} from '../../src/game/fighter-mesh.js'
import * as frame from './jet-frame.mjs'
import * as engine from './jet-engine.mjs'
import * as cockpit from './jet-cockpit.mjs'
import * as stores from './jet-stores.mjs'
import * as gear from './jet-gear.mjs'
import {merge} from '../../src/game/automotive-mesh.js'

// The close-up of the jet: node tools/models/bake.mjs jet. A name with + takes the
// place of the piece of fighter-mesh.js that has the same name without it.
const pieces=fighterPieces()
const near=(name,bag,shade)=>({name:name+'+',box:pieces[name].box,parts:bag.parts,shade})
// The left one of a pair, turned around like its plain shape.
const other=(name,bag,shade)=>({name:name+'L+',box:pieces[name+'L'].box,parts:bag.parts.map(([f,m])=>[f,m.mirrored()]),shade})
const whole=(...bags)=>[merge(...bags.flatMap(b=>b.parts.map(([,m])=>m)))]
const SKIN={reach:.35,strength:.9},SMALL={reach:.16,strength:.9},DEEP={reach:.75,strength:1}

const fresh=(name,bag,shade=SMALL,suffix='')=>({name:name+suffix,box:pieces[name].box,parts:bag.parts,shade})
const turned=(name,bag,shade=SMALL,suffix='')=>({name:name+suffix,box:pieces[name].box,parts:bag.parts.map(([f,m])=>[f,m.mirrored()]),shade})

function* models(){
  const top=frame.topSkin(),sides=frame.sideSkin(),under=frame.underSkin()
  yield near('jetNose',frame.radome(),SMALL)
  yield near('jetProbe',frame.probe(),SMALL)
  yield {...near('jetTop',top,SKIN),against:whole(sides)}
  yield {...near('jetSides',sides,SKIN),against:whole(top,under)}
  yield {...near('jetUnder',under,SKIN),against:whole(sides)}
  yield near('jetFinTop',frame.finTop(),SMALL)
  yield near('jetPods',stores.pods(),SKIN)
  yield near('jetMouth',engine.lip(),SKIN)
  yield near('jetDark',engine.inside(),DEEP)
  yield near('jetPetals',engine.petals(),SMALL)
  yield near('jetBow',cockpit.frame(),SMALL)
  yield near('jetSeams',frame.seams(),false)
  yield near('jetMarks',frame.marks(),false)
  yield near('jetRudder',frame.rudderPiece(),SMALL)
  for(const [name,make] of [['jetFlap',frame.flapPiece],['jetTail',frame.tailPiece]])for(const [end,side] of [['Top',1],['Low',-1]]){
    yield near(name+end,make(side),SMALL)
    yield other(name+end,make(side),SMALL)
  }
  yield near('dartBody',stores.dartBody(),SMALL)
  yield near('dartFins',stores.dartFins(),SMALL)
  yield near('dartBands',stores.dartBands(),false)
  for(const [suffix,fine] of [['',false],['+',true]]){
    yield {...fresh('jetSeat',cockpit.furniture(fine),{reach:.3,strength:.9},suffix),against:whole(cockpit.pilot(false))}
    yield fresh('jetPilot',cockpit.pilot(fine),{reach:.22,strength:.9},suffix)
    yield fresh('jetLegNose',gear.noseLeg(fine),{reach:.25,strength:.9},suffix)
    const leg=gear.mainLeg(fine)
    yield fresh('jetLegMain',leg,{reach:.25,strength:.9},suffix)
    yield turned('jetLegMainL',leg,{reach:.25,strength:.9},suffix)
    yield fresh('jetRocket',stores.rocket(fine),SMALL,suffix)
    yield fresh('jetBomb',stores.bomb(fine),SMALL,suffix)
  }
}
// JET_FAST=1 leaves the shade out, for a first look.
export default function*(){
  for(const model of models())yield process.env.JET_FAST?{...model,shade:false}:model
}
