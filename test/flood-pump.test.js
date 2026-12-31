import test from 'node:test'
import assert from 'node:assert/strict'
import {vec} from '../src/game/common.js'
import {Towing} from '../src/game/flood-tow.js'
import {advanceStations,loosen,openStations} from '../src/game/petrol.js'
import {carOf} from '../src/game/traffic.js'
import {line,street} from './helpers/one-street.js'

// One customer at a pump behind the player. The water carries the car away
// and another one comes to the same pump after the water goes down.
function forecourt(){
  const {arena,cars,around,run}=street([]),grid=arena.trafficGrid
  grid.around=around
  const car=carOf(line(110,1,{speed:0,listed:false}),grid)
  cars.push(car)
  const pump={role:'pump',p:car.p.clone().add(vec(2.4,0,0)),collider:{},mass:1}
  const station=pump.station={pieces:[pump],customers:[{p:car.p.clone()}]}
  arena.city={petrol:[station]}
  openStations(arena)
  const tow=new Towing(arena)
  tow.keep(car)
  arena.remove(car)
  tow.begin([],150)
  return {arena,station,pump,back(){
    run(15)
    assert.equal(cars.length,1)
    return cars[0]
  }}
}

test('ramming a customer who has come back after the flood still shears the pump',()=>{
  const {arena,station,pump,back}=forecourt(),car=back()
  assert.ok(car.station===station&&car.refuel?.pump===pump)
  loosen(arena,car)
  assert.ok(station.pushed.has(car))
  car.p.x+=1
  arena.activate=o=>{o.active=true}
  arena.kick=()=>{}
  advanceStations(arena)
  assert.ok(pump.active&&!station.pushed.size)
})

test('a pump torn loose while the driver waits is no longer in use',()=>{
  const {pump,back}=forecourt()
  pump.active=true
  const car=back()
  assert.ok(!car.station&&!car.refuel)
})
