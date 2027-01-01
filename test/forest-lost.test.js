import test from 'node:test'
import assert from 'node:assert/strict'
import {vec} from '../src/game/common.js'
import {woodland} from './helpers/forest.js'

const HIDDEN=255
test('after a lost graphics context what has fallen does not stand again',async()=>{
  const w=await woodland(),{arena,forest,trees}=w
  const c=w.find(i=>forest.kindOf(i)==='spruce'&&trees.size[i]>18),p=w.foot(c).add(vec(3,1,3)),eye=p.clone().add(vec(0,3,40))
  const look=()=>forest.draw({eye},{quality:'high'},true),hidden=()=>{
    const list=[]
    for(const [i,tier] of forest.view.tier.entries())if(tier===HIDDEN)list.push(i)
    return list
  }
  forest.sectors()
  look()
  arena.blast(p,14)
  w.run(1,eye)
  look()
  // While they fall they are bodies with a picture of their own.
  const before=forest.view,falling=hidden()
  assert.ok(falling.length>0,'some are on their way down')
  forest.sectors()
  look()
  assert.ok(forest.view!==before)
  assert.deepEqual(hidden(),falling)
  // And then they lie, in the new picture as well.
  w.run(16,eye)
  look()
  assert.ok(falling.every(i=>!forest.poses.has(i)||forest.view.tier[i]!==HIDDEN))
  assert.ok(hidden().every(i=>!forest.poses.has(i)))
  const gone=hidden()
  forest.sectors()
  look()
  assert.deepEqual(hidden(),gone)
  arena.dispose()
})
