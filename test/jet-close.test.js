import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {CORNER,openModels} from '../src/game/model-file.js'
import {fighterPieces} from '../src/game/fighter-mesh.js'
import {buildMissile} from '../src/game/fighter-model.js'
import {buildUnit} from '../src/game/fleet.js'
import {buildAircraft,poseGear,seatPilot} from '../src/game/airframe.js'
import {closeUps,offerCloseUps} from '../src/game/close-ups.js'
import {shapeOf} from '../src/game/pilot-air-shots.js'

const file=readFileSync(new URL('../src/assets/models/jet.bin',import.meta.url))
const set=await openModels(new Uint8Array(file)),baked=new Map(set.shapes.map(s=>[s.name,s]))
const triangles=parts=>parts.reduce((n,a)=>n+(baked.get(a.shape+'+')?.length??0)/3,0)

test('every close-up of the jet has a plain twin with the same name',()=>{
  const plain=fighterPieces()
  assert.ok(baked.size>30)
  for(const name of baked.keys())assert.ok(plain[name.replace('+','')],name)
  for(const name of ['jetTop','jetSides','jetUnder','jetPods','jetPetals','dartBody','jetSeat','jetPilot','jetLegNose','jetLegMain','jetBomb'])assert.ok(baked.has(name+'+'),name)
})
test('the close-ups stay inside their budget',()=>{
  assert.ok(file.length<1e6,`${file.length} bytes`)
  const jet=buildUnit('fighter'),missile=buildMissile()
  assert.ok(triangles(jet.full)<=8e4,`jet ${triangles(jet.full)}`)
  assert.ok(triangles(missile.parts)<=3e3,`missile ${triangles(missile.parts)}`)
  // The parked one stands on three legs, which nobody sees in the air.
  assert.ok(triangles(buildAircraft('jet').full)<=1e5,`parked ${triangles(buildAircraft('jet').full)}`)
})
test('no corner of a baked model has a broken normal',()=>{
  const v=new DataView(set.corners.buffer,set.corners.byteOffset,set.corners.byteLength),ten=(x,at)=>(x<<22-at>>22)/511
  let bad=0
  for(let at=0;at<v.byteLength;at+=CORNER){
    const n=v.getInt32(at+8,true)
    if(Math.abs(Math.hypot(ten(n,0),ten(n,10),ten(n,20))-1)>.02)bad++
  }
  assert.equal(bad,0)
})
test('the pilot is one part that leaves its seat behind, and the legs fold away',()=>{
  const u=buildAircraft('jet'),named=name=>u.full.filter(a=>a.shape===name)
  assert.equal(named('jetPilot').length,1)
  assert.equal(named('jetSeat').length,1)
  assert.equal(u.gear.parts.length,3)
  poseGear(u,0)
  assert.ok(named('jetLegMain')[0].s.x<.01)
  poseGear(u,1)
  assert.ok(named('jetLegMain')[0].s.x>.5)
  seatPilot(u,false)
  assert.ok(named('jetPilot')[0].s.x<.01)
  assert.ok(named('jetSeat')[0].s.x>.1)
})
test('bombs and rockets become whole models once the file is there',()=>{
  const before=shapeOf({kind:'bomb'}).length
  offerCloseUps(baked.keys())
  assert.ok(closeUps.has('jetBomb'))
  assert.ok(before>1)
  assert.equal(shapeOf({kind:'bomb'}).length,1)
  assert.equal(shapeOf({kind:'rocket'})[0].shape,'jetRocket')
})
