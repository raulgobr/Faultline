import {test} from 'node:test'
import assert from 'node:assert/strict'
import {vec} from '../src/game/common.js'
import {DustFeed} from '../src/game/dust-feed.js'
import {Soot} from '../src/game/blaze-soot.js'
import {holder} from './helpers/holder.js'
import {boxes,smallArena,smallEffects,smallRenderer,smallView} from './helpers/scene.js'

test('no part of the renderer keeps a finished city in memory, also when its dust still hung in the air',()=>{
  const {renderer}=smallRenderer(),dust=new DustFeed(),arena=smallArena({time:5,dust}),fx=smallEffects()
  for(let i=0;i<8;i++){
    dust.event('crushFront',vec(0,30,0),14,null,{width:28,depth:28,storeys:1,volume:250,speed:12})
    dust.step(.05,arena)
    arena.time+=.05
    renderer.render(arena,smallView(),fx,boxes(1,23))
  }
  assert.ok(renderer.dust.solids.arena===arena,'the dust has met the houses of this city')
  renderer.releaseRun()
  assert.ok(!renderer.dust.feed&&!renderer.geometry.tremor.loose)
  assert.equal(holder(renderer,arena),null)
})

test('closing on low quality releases open rooms and fire marks without a dust grid',()=>{
  const {renderer}=smallRenderer(),soot=new Soot(),arena=smallArena({blaze:{soot}}),b=arena.city.towers[0]
  soot.claim(b)
  renderer.render(arena,smallView({quality:'low'}))
  const {indoor,blazeMap}=renderer,slots=indoor.free.length
  indoor.update(new Set([{b,f:1,lamps:[],goods:[],version:1}]),arena.time)
  assert.ok(indoor.entries.size&&blazeMap.soot===soot&&!renderer.dust.solids)
  renderer.releaseRun()
  assert.ok(!indoor.entries.size&&!blazeMap.soot)
  assert.equal(indoor.free.length,slots)
  assert.equal(indoor.open[0],-9)
  assert.equal(holder(renderer,b),null)
})
