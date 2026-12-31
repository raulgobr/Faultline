import test from 'node:test'
import assert from 'node:assert/strict'
import {quat,vec} from '../src/game/common.js'
import {placeFleet} from '../src/game/fleet-view.js'
import {vesselParts} from '../src/game/vessels.js'
import {hullBoxes} from '../src/game/fleet-motion.js'
import {holeIn} from '../src/game/boat-damage.js'
import {tugHalf,tugParts,tugPlate} from '../src/game/tug-model.js'
import {bakedShapes} from './helpers/models.js'

const cutter=()=>vesselParts({kind:'cutter',yaw:-Math.PI/2,alongZ:true})

test('every part of the cutter is a baked model in few instances, with a close-up',()=>{
  const parts=cutter(),shapes=bakedShapes()
  assert.ok(parts.length<=16,`${parts.length} instances`)
  for(const {shape} of parts)assert.ok(shapes.has(shape)&&shapes.has(shape+'+'),shape)
})

test('the cutter still stops shots with the boxes it had before its close-up',()=>{
  // Two hull shells of four blocks each, house, wheelhouse, funnel, tender, gun ring.
  const boxes=hullBoxes(cutter()),others=boxes.slice(8)
  assert.equal(boxes.length,14)
  const lo=Math.min(...others.map(({p,s})=>p.x-s.x*.5)),house=others.filter(({p})=>Math.abs(p.y-3.35)<1e-6)
  assert.ok(Math.abs(lo+12.8)<1e-6)
  assert.deepEqual([house[0].p.x-house[0].s.x*.5,house[1].p.x+house[1].s.x*.5].map(x=>+x.toFixed(3)),[-8.7,3.9])
})

test('the barrel of the deck gun turns by itself, and the mooring lines stay ashore',()=>{
  const parts=cutter(),gun=parts.filter(a=>a.gun)
  assert.deepEqual(gun.map(a=>[a.shape,!!a.box]),[['cutterGun',false],['cutterBarrel',true]])
  assert.deepEqual(parts.filter(a=>a.rope).map(a=>[a.shape,a.solid]),[['cutterLineBow',false],['cutterLineStern',false],['cutterLineSpring',false]])
})

test('a boat beside the camera casts a shadow: its parts reach the depth pass without the far-shore material',()=>{
  // The depth pass drops MAT.FAR, and every part of a boat is made of it.
  const shadow=[],picture=[],batch=(list,close)=>({place:model=>list.push({model,close:!!close}),...(close?{}:{close:batch(list,true)})})
  const scene={eye:{x:0,y:2,z:0},moving:batch(picture),shadowObjects:batch(shadow),tracks:{follow:()=>0},closeTo:()=>true,visible:()=>true,model:parts=>parts}
  const parts=cutter(),boat={p:vec(6,0,0),q:quat(),radius:16,parts,craft:'cutter',course:true}
  placeFleet(scene,{boats:[boat],landings:[],hulks:[]},null,true)
  assert.equal(boat.near,true)
  assert.ok(picture.some(({model,close})=>close&&model===parts),'the close-up is drawn')
  const cast=shadow.flatMap(({model})=>model)
  assert.ok(cast.length>8&&cast.every(a=>a.mat===undefined),`${cast.length} parts cast a shadow`)
  assert.ok(!cast.some(a=>a.shape.startsWith('cutterLine')))
})

test('the harbour tug wears baked models over the oval hull it always had',()=>{
  const parts=tugParts().filter(a=>a.p.x>-12),shapes=bakedShapes(),models=parts.filter(a=>a.shape.startsWith('tug'))
  assert.ok(models.length>=9&&parts.length<=14,`${models.length} models in ${parts.length} instances`)
  for(const {shape} of models)assert.ok(shapes.has(shape)&&shapes.has(shape+'+'),shape)
  // What floats and takes the holes is still the pair of plain hulls inside.
  const hulls=parts.filter(a=>a.hull)
  assert.deepEqual(hulls.map(a=>[a.shape,a.s.x,a.s.z,a.solid]),[['drum',20,7.1,true],['drum',20.3,7.4,false]])
  // House, wheelhouse, funnel and winch stop shots and tear off whole.
  assert.deepEqual(models.filter(a=>a.solid).map(a=>a.shape),['tugHouse','tugWheelhouse','tugFunnel','tugWinch'])
  assert.ok(models.every(a=>a.box===a.s))
  // Plating and deck go with their end of a hull that breaks amidships.
  assert.deepEqual(models.filter(a=>a.shell).map(a=>Math.sign(a.p.x)),[1,-1,1,-1])
})

test('no plain piece of a broken tug sticks out of its plating, and holes lie on it',()=>{
  const inside=(x,z,out)=>Math.abs(z)<=3.55*Math.sqrt(Math.max(0,1-(x/10)**2))+out
  const [hull,belt]=tugParts().filter(a=>a.amid===0)
  for(const side of [1,-1]){
    const steps=tugHalf(hull,side)
    assert.ok(steps.every(a=>a.solid&&a.shape==='box'&&a.p.x*side>0))
    for(const {p,s} of steps)assert.ok(inside(Math.abs(p.x)+s.x*.5,s.z*.5,.001),`step at ${p.x}`)
    assert.ok(tugHalf(belt,side).every(a=>!a.solid&&a.p.x*side>0&&inside(a.p.x,a.p.z,.01)))
  }
  const at=vec(5,1,2.6),normal=tugPlate(hull,at,vec(0,0,1))
  assert.ok(inside(at.x,at.z,.05)&&!inside(at.x,at.z,.01)&&normal.z>.9)
})

test('a hole at the rail of the stone barge stays below its deck',()=>{
  const boat={p:vec(),q:quat(),index:2,marks:0,parts:tugParts()}
  holeIn(null,boat,vec(-36,2.3,5.2),vec(0,.6,.8))
  // The dark spot, without the bent plates around it, which may reach the edge.
  const [spot,...more]=boat.parts.filter(a=>a.mark&&a.shape==='rock')
  assert.ok(spot&&!more.length&&spot.p.z>5.2)
  assert.ok(spot.p.y+spot.s.y*.5<=2.3,`up to ${spot.p.y+spot.s.y*.5}`)
})
