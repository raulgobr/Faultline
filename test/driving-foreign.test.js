import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Arena} from '../src/game/arena.js'
import {vec} from '../src/game/common.js'
import {Physics,stepSize} from '../src/game/physics.js'

await Physics.ready()

test('a vehicle that somebody else moves is left alone by the traffic of the streets',()=>{
  const arena=new Arena('free',()=>{},false,{areas:[]})
  // Far enough away to be looked at only every few ticks, as on the apron.
  const car=arena.cars.find(c=>!c.speed&&!c.active&&c.serial!=null&&c.p.length()>150)
  assert.ok(car,'no parked car far away')
  Object.assign(car,{velocity:-1.6,turn:{travel:1,left:true,radius:5},v:null})
  const {x,z}=car.p
  for(let i=0;i<40;i++)arena.step(stepSize,{origin:vec(0,2,96),dir:vec(0,0,-1)})
  assert.equal(car.p.x,x)
  assert.equal(car.p.z,z)
  arena.dispose()
})
