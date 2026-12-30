import {test} from 'node:test'
import assert from 'node:assert/strict'
import {FrameBudget} from '../src/game/performance.js'
import {SceneBatches} from '../src/game/render-scene.js'
import {district} from '../src/game/district.js'
import {Player} from '../src/game/player.js'
import {rot} from '../src/game/common.js'

test('FPS is measured from real render intervals, falls under load, then restores detail gradually',()=>{
  const b=new FrameBudget(),now=()=>b.settings('auto')
  const run=(n,seconds,adaptive=true)=>{for(let i=0;i<n;i++){b.sample(seconds,adaptive);now()}}
  now()
  run(60,1/60)
  assert.equal(b.fps,60)
  assert.equal(b.level,0)
  b.sample(.28)
  run(20,1/60)
  assert.equal(b.level,0,'isolated spike should not lower quality')
  b.clearSamples()
  run(20,1/18)
  assert.equal(b.fps,18)
  assert.ok(now().scale<1)
  assert.equal(now().quality,'high')
  run(20,1/18)
  assert.equal(now().quality,'medium')
  const low=b.level
  run(60*40,1/60)
  assert.ok(b.level<low&&b.level>0)
  run(60*400,1/60)
  assert.equal(b.level,0)
  assert.equal(b.settings('low').detail,0)
  run(65,1/20,false)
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
