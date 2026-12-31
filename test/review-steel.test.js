import test from 'node:test'
import assert from 'node:assert/strict'
import {Arena} from '../src/game/arena.js'
import {Physics,stepSize as dt} from '../src/game/physics.js'
import {closeSystems,createSystems,hearSystems} from '../src/game/systems.js'
import {Player} from '../src/game/player.js'
import {engulf} from '../src/game/burial.js'
import {vec} from '../src/game/common.js'
import {waterTower,yard} from '../tools/steel-yard.mjs'

await Physics.ready()

// What a heap does with a piece that sticks out of it: it holds it, without a body.
const wedge=(arena,o)=>{
  engulf(arena,{volume:0,heap:false},{p:vec(o.p.x,o.p.y-6,o.p.z),s:vec(20,10,20)})
  assert.ok(arena.wedged.has(o)&&!o.body,'it is stuck')
}

test('a piece that a heap has held between its columns can be knocked loose',async t=>{
  const {a,s,run}=await yard(t,[waterTower(0,0)]),of=id=>s.list[0].ids.get(id)
  for(const id of ['leg1','leg3'])s.strike(of(id),500,of(id).p.clone(),vec(-1))
  const w=of('tank').wreck
  run(.1)
  assert.ok(w.parting?.size,'it still touches what carried it')
  wedge(a,w)
  a.activate(w)
  run(5)
  assert.ok(w.p.y<14,'it hangs in the air, y='+w.p.y)
})

test('a railway car that a heap has taken in is still there to be seen',t=>{
  const arena=new Arena('free',(...event)=>{if(arena?.listeners)hearSystems(arena,...event)},false,{areas:['rail']})
  createSystems(arena,new Player(arena))
  t.after(()=>{closeSystems(arena);arena.dispose()})
  const {train}=arena,[{cars:[car]}]=train.rakes,input={origin:vec(0,90,400),dir:vec(0,1,0)}
  const run=seconds=>{for(let i=0;i<seconds/dt;i++)arena.step(dt,input)}
  train.push(car,vec(8,1.5,0).multiplyScalar(car.mass),car.p.clone())
  run(9)
  wedge(arena,car)
  run(.2)
  assert.ok(train.wrecks.includes(car),'its coachwork is gone')
  arena.remove(car)
  run(.1)
  assert.ok(!train.wrecks.includes(car))
})
