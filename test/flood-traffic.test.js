import test from 'node:test'
import assert from 'node:assert/strict'
import {STREET,flat,town} from './helpers/flood-town.js'

const NEAR=160
const drives=car=>car.speed>0&&!car.active&&!car.abandoned&&!!car.body

test('the traffic comes back after a flood, and the lost cars do not block the streets for good',t=>{
  const {arena,player,flood,comeTo,drain,run}=town(t,{areas:true})
  run(2)
  const here=()=>arena.cars.filter(car=>car.body&&flat(car.p,player.eye)<NEAR)
  const driving=()=>here().filter(drives).length,left=()=>here().filter(car=>car.abandoned).length
  const all=()=>arena.cars.filter(car=>!car.abandoned&&car.body).length+arena.trafficGrid.around.waiting.length
  const usual=driving(),known=all()
  assert.ok(usual>50,`${usual} cars drive around the player`)
  comeTo(STREET,60,-.5)
  run(16)
  drain()
  assert.ok(!flood.active)
  const lost=left()
  assert.ok(driving()<usual*.2&&lost>50,`${driving()} drive, ${lost} are left behind`)
  // The player looks up the street, then down.
  for(const z of [-1,1]){
    player.dir.set(0,0,z)
    run(40)
  }
  const half=driving()
  run(80)
  const back=driving(),still=left()
  t.diagnostic(`${usual} cars drove, ${half} after 80 s and ${back} after 160 s; ${lost} were left behind, ${still} still are`)
  // Nobody appears where the player looks, so half of the streets fill up slowly. In
  // eight runs 54 to 61 cars drove after 80 s and 91 to 106 after 160 s. Without the
  // tow there were 21 and 32.
  assert.ok(half>usual*.25,`${half} of ${usual} drive after 80 s`)
  assert.ok(back>usual*.45,`${back} of ${usual} drive again`)
  assert.ok(still<lost*.4,`${still} of ${lost} still stand where the water left them`)
  assert.ok(all()<known*1.08,`${all()} cars instead of ${known}`)
})
