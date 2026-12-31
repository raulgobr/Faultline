import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {modelList} from '../src/game/model-file.js'
import {vehicleShapes} from '../src/game/automotive.js'
import {ambulanceShapes,showRoom} from '../src/game/ambulance.js'
import {patrolShapes} from '../src/game/automotive-patrol.js'
import {furnish} from '../src/game/cabin-parts.js'
import {Litter,gearShapes,newBag} from '../src/game/medic-gear.js'
import {buildUnit} from '../src/game/fleet.js'

const {shapes}=modelList(new Uint8Array(readFileSync(new URL('../src/assets/models/ambulance.bin',import.meta.url)))).list
const close=new Map(shapes.map(s=>[s.name.slice(0,-1),s]))
// Triangles of the close-ups of this set that a list of parts asks for.
const triangles=parts=>parts.reduce((sum,a)=>sum+(close.get(a.shape)?.length??0)/3,0)

test('Every close-up of the ambulance set is the twin of a shape of the game',()=>{
  const known=vehicleShapes()
  for(const {name} of shapes){
    assert.ok(name.endsWith('+'),name)
    assert.ok(known[name.slice(0,-1)],name)
  }
})
test('A close-up keeps the box of its part, so that it lands in the same place',()=>{
  const boxes={...ambulanceShapes(),...gearShapes(),...patrolShapes()}
  let checked=0
  for(const [name,{size}] of close){
    if(name==='ledModule'||name==='lampLens')continue
    boxes[name].box.s.forEach((x,k)=>assert.ok(Math.abs(x-size[k])<.002,name+' '+k))
    checked++
  }
  assert.ok(checked>35)
})
test('Emergency vehicles are rich nearby and stay within their budget',()=>{
  const patrol=triangles(buildUnit('patrol').parts)
  assert.ok(patrol>8000&&patrol<40000,'patrol kit '+patrol)
  const litter=new Litter()
  assert.ok(triangles([...litter.deck.parts,...litter.legs.parts])<30000)
  assert.ok(triangles(newBag().parts)<12000)
})
test('The room of the ambulance is only drawn while a rear door stands open',()=>{
  const van=buildUnit('ambulance')
  showRoom(van)
  const shut=triangles(van.full)
  van.rear[0].rotation.setFromAxisAngle({x:0,y:1,z:0},1)
  showRoom(van)
  const open=triangles(van.full)
  assert.ok(shut>50000&&shut<125000,'shut '+shut)
  assert.ok(open>shut+20000&&open<170000,'open '+open)
  van.rear[0].rotation.set(0,0,0,1)
  showRoom(van)
  assert.equal(triangles(van.full),shut)
})
test('Behind the panes of a patrol car sits an officer until the crew steps out',()=>{
  const car=buildUnit('patrol'),drawn=[],rooms={parts:(...call)=>drawn.push(call)},number=car.inside[0].cabin
  assert.ok(number>=15000&&number<16384)
  assert.ok(car.full.some(a=>a.shape==='saloonGlass'&&a.cabin===number))
  assert.ok(car.inside.at(-1).rider)
  const count=extra=>{
    drawn.length=0
    furnish(rooms,car.inside,{...car,...extra},null,null)
    return drawn[0][5]
  }
  const all=car.inside.length
  assert.equal(count({hp:9}),all)
  assert.equal(count({hp:9,crew:[{cells:[7]}]}),all-1)
  assert.equal(count({hp:9,crew:[{cells:[]}]}),all,'back in the car')
  assert.equal(count({hp:9,crew:null,offDuty:true}),all-1,'parked for the player')
  assert.equal(count({hp:0}),all-1)
})
test('The flashing lamps of both vehicles are fields of diodes in the picture',()=>{
  for(const [kind,count] of [['ambulance',16],['patrol',12]]){
    const {strobes}=buildUnit(kind)
    assert.equal(strobes.length,count,kind)
    assert.ok(strobes.every(({a})=>a.shape==='ledModule'),kind)
  }
})
