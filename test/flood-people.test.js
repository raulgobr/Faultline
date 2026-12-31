import test from 'node:test'
import assert from 'node:assert/strict'
import {STREET,flat,town} from './helpers/flood-town.js'

test('whoever the wave drives into the houses is back in the street when the water has gone',t=>{
  const {arena,player,flood,comeTo,drain,run}=town(t,{people:true})
  run(1)
  const {crowd}=arena,close=a=>flat(a.p,player.eye)<160
  const known=crowd.people.filter(a=>a.role==='civilian'&&!a.indoor&&a.transient===undefined&&close(a))
  const awake=()=>known.filter(a=>crowd.people.includes(a))
  assert.ok(known.length>100,`${known.length} people around`)
  comeTo(STREET,60,-.5)
  run(16)
  const out=awake().length
  assert.ok(out<known.length*.4,`${out} of ${known.length} are still outside`)
  // Nobody steps out of a house into deep water, not even for a bang.
  crowd.event('blast',player.eye.clone().setY(1),3)
  run(2)
  assert.ok(awake().length<=out,`${awake().length} after ${out}`)
  drain()
  assert.ok(!flood.active)
  // The player looks up the street, then down.
  for(const z of [-1,1]){
    player.dir.set(0,0,z)
    run(4)
  }
  const back=awake()
  t.diagnostic(`${known.length} people, ${out} outside in the flood, ${back.length} afterwards`)
  assert.ok(back.length>known.length*.8,`${back.length} of ${known.length} are back`)
  assert.equal(back.filter(a=>a.airborne).length,0)
  // The cars drive again as well, and hit somebody at a crossing in every second run.
  assert.ok(back.filter(a=>a.dead).length<=3)
  assert.ok(back.filter(a=>a.speed>.3).length>back.length*.5,'they walk on')
  assert.equal(new Set(crowd.people).size,crowd.people.length,'nobody is there twice')
})
