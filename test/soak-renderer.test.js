import {test} from 'node:test'
import assert from 'node:assert/strict'
import {vec} from '../src/game/common.js'
import {DustFeed} from '../src/game/dust-feed.js'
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
  assert.equal(holder(renderer,arena),null)
})
