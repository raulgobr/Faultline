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

test('the standing city stays on the card and damage rewrites only one tower',()=>{
  const player=new Player()
  const city=district()
  for(const b of city.towers)b.shapeCache=new Map()
  const arena={city,objects:[],falling:[],revision:0}
  const camera={position:player.eye,quaternion:player.q,fov:72,aspect:16/9}
  const batches=new SceneBatches()
  batches.setup(arena)
  const lists=()=>[batches.world,batches.shadowCity,batches.mounted].flatMap(b=>[...b.shapes.values()])
  const clean=()=>{for(const list of lists()){list.dirty=false;list.dirtyFrom=list.dirtyTo=-1}}
  batches.update(arena,camera,'high',true)
  const {towers}=batches,before=city.towers.length
  assert.ok([0,1,2].every(lod=>towers.some(e=>e.lod===lod)))
  // Nothing is culled, so a turn of the camera changes nothing.
  clean()
  camera.quaternion=rot(0,Math.PI)
  batches.update(arena,camera,'high',true)
  assert.ok(lists().every(list=>!list.dirty))
  // Bring down one bay of a near tower.
  const {b}=towers.find(e=>e.lod===0&&e.b.rows.length>4),x=b.x,z=b.z,r=Math.hypot(b.w,b.d)
  const old=new Map(lists().map(list=>[list,list.array.slice(0,list.count*16)]))
  b.rows[3].tiles.find(tile=>tile.wall).alive=false
  b.rows[3].scar=true
  b.shapeCache=new Map()
  arena.revision++
  batches.update(arena,camera,'high',true)
  let changed=0
  for(const list of lists()){
    const was=old.get(list)
    for(let i=0;i<list.count;i++){
      let same=i*16<was.length
      for(let k=i*16;same&&k<i*16+16;k++)same=was[k]===list.array[k]
      if(same)continue
      changed++
      assert.ok(list.dirty&&(list.dirtyFrom<0||i>=list.dirtyFrom&&i<list.dirtyTo),'a change was not reported')
      const a=list.array,k=i*16
      if(a[k+4])assert.ok(Math.hypot(a[k]-x,a[k+2]-z)<r,'another tower was rewritten')
    }
  }
  assert.ok(changed>0)
  assert.equal(city.towers.length,before)
})
