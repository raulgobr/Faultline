import {test} from 'node:test'
import assert from 'node:assert/strict'
import {FrameBudget} from '../src/game/performance.js'
import {SceneBatches} from '../src/game/render-scene.js'
import {district} from '../src/game/district.js'
import {Player} from '../src/game/player.js'
import {rot} from '../src/game/common.js'

test('FPS is measured from real render intervals, falls under load, then restores detail gradually',()=>{
  const b=new FrameBudget()
  for(let i=0;i<60;i++)b.sample(1/60)
  assert.equal(b.fps,60)
  assert.equal(b.level,0)
  b.sample(.28)
  for(let i=0;i<20;i++)b.sample(1/60)
  assert.equal(b.level,0,'isolated spike should not lower quality')
  b.clearSamples()
  for(let i=0;i<35;i++)b.sample(1/18)
  assert.equal(b.fps,18)
  assert.ok(b.settings('high').scale<1)
  assert.equal(b.settings('high').detail,0)
  const low=b.level
  b.clearSamples()
  for(let i=0;i<240;i++)b.sample(1/60)
  assert.equal(b.level,low-1)
  for(let i=0;i<1500;i++)b.sample(1/60)
  assert.equal(b.level,0)
  assert.equal(b.settings('low').detail,0)
  for(let i=0;i<65;i++)b.sample(1/20,false)
  assert.equal(b.level,0)
  assert.equal(b.fps,20)
})

test('camera culling preserves all buildings for simulation and reuses unchanged batches',()=>{
  const player=new Player()
  const city=district()
  for(const b of city.towers)b.shapeCache=new Map()
  const arena={city,objects:[],falling:[],revision:0}
  const camera={position:player.eye,quaternion:player.q,fov:72,aspect:16/9}
  const batches=new SceneBatches()
  batches.setup(arena)
  batches.update(arena,camera,'high',true)
  const towers=batches.towers
  assert.ok(towers.some(e=>e.lod===-1))
  assert.ok(towers.some(e=>e.lod===0))
  assert.ok(towers.some(e=>e.lod===2))
  const nearby=towers.find(e=>e.lod===0),far=towers.find(e=>e.lod===2)
  const cached=far.batches[2],near=nearby.batches[0]
  const before=city.towers.length
  nearby.b.shapeCache=new Map()
  arena.revision++
  batches.update(arena,camera,'high',true)
  assert.notEqual(near,nearby.batches[0])
  assert.equal(cached,far.batches[2])
  const prior=towers.filter(e=>e.lod===-1)
  camera.quaternion=rot(0,Math.PI)
  batches.update(arena,camera,'high',false)
  assert.ok(prior.some(e=>e.lod>=0))
  assert.equal(city.towers.length,before)
})
