import test from 'node:test'
import assert from 'node:assert/strict'
import {PITCH,SIDE} from '../src/game/common.js'
import {Towing} from '../src/game/flood-tow.js'
import {laneCentre,placeOnArc,planTurn} from '../src/game/road-course.js'
import {carOf} from '../src/game/traffic.js'
import {onLand} from '../src/game/world.js'
import {line,street} from './helpers/one-street.js'

for(const sign of [-1,1])test(`a car swept away mid-turn returns on the road at the ${sign<0?'north':'south'} quay`,()=>{
  const {arena,around}=street([])
  arena.trafficGrid.around=around
  const end=SIDE*PITCH,at=end-24,tow=new Towing(arena)
  const car=carOf(line(at*sign,sign,{serial:8}),arena.trafficGrid)
  car.p.x=laneCentre(car)
  const turn=planTurn(car,at,'x',end)
  assert.ok(turn?.left)
  // The arc passes the last crossing before the car changes streets.
  turn.committed=true
  turn.travel=turn.length-1
  placeOnArc(car)
  assert.ok(car.p.z*sign>end&&onLand(car.p.x,car.p.z))
  tow.keep(car)
  tow.begin([car],150)
  assert.equal(around.waiting.length,1)
  const [back]=around.waiting
  assert.ok(onLand(back.x,back.z),`returns over water at ${back.x}, ${back.z}`)
  assert.equal(back.x,laneCentre(car))
  assert.ok(back.z*sign>end-PITCH&&back.z*sign<end,'back in the incoming block')
})
