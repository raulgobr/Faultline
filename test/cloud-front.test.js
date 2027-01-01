import test from 'node:test'
import assert from 'node:assert/strict'
import {vec} from '../src/game/common.js'
import {blast} from './helpers/meltdown.js'

test('the wave leaves cars alone that have left the city while it was on its way',async t=>{
  const {a,reactor,run,boom}=await blast(t,vec(330,40,-330))
  boom()
  const ahead=a.cars.filter(car=>!car.driven&&Math.hypot(car.p.x-reactor.p.x,car.p.z-reactor.p.z)>reactor.front+30)
  assert.ok(ahead.length>20,'cars ahead of the wave')
  // Every second one drives into a tunnel.
  const gone=ahead.filter((_,i)=>i%2)
  for(const car of gone)a.remove(car)
  run(8)
  assert.equal(reactor.state,'after')
  assert.equal(gone.filter(car=>car.body||a.cars.includes(car)||a.active.has(car)).length,0,'none of them comes back')
})
