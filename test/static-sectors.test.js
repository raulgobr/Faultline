import {test} from 'node:test'
import assert from 'node:assert/strict'
import {SceneBatches} from '../src/game/render-scene.js'
import {Batch} from '../src/game/batches.js'
import {makeKit} from '../src/game/areas/kit.js'
import {AREAS} from '../src/game/world.js'
import {ID,rot,vec} from '../src/game/common.js'
import {boxes,smallArena,smallRenderer,smallView} from './helpers/scene.js'
import {floats} from './helpers/webgl.js'

const wood=(x,z,more={})=>{
  const batch=new Batch()
  batch.add('box',vec(x,2,z),vec(4,4,4))
  return {batch,center:vec(x,2,z),radius:5,reach:200,...more}
}
const arenaWith=(...sectors)=>smallArena({city:{towers:[],props:[],fixed:[]},systems:[{name:'forest',sectors:()=>sectors},{name:'mute'}]})
const camera=(position=vec(0,2,0),q=ID)=>({position,quaternion:q,fov:70,aspect:16/9})
const look=(scene,arena,cam=camera(),cast=true)=>{scene.update(arena,cam,'high',cast,{});return scene.sectors}
const start=arena=>{const scene=new SceneBatches();scene.setup(arena);return scene}

test('a sector is drawn when it is in the picture and nearer than its reach',()=>{
  const near=wood(0,-50),behind=wood(0,50),far=wood(0,-220),arena=arenaWith(far,near,behind),scene=start(arena)
  assert.ok(look(scene,arena).seen.length===1&&scene.sectors.seen[0]===near)
  const turned=look(scene,arena,camera(vec(0,2,0),rot(0,Math.PI))).seen
  assert.ok(turned.length===1&&turned[0]===behind)
  const closer=look(scene,arena,camera(vec(0,2,-30))).seen
  assert.ok(closer.length===2&&closer[0]===near&&closer[1]===far,'the near one first')
  near.hidden=true
  assert.equal(look(scene,arena,camera(vec(0,2,-30))).seen.length,1)
})
test('two sectors with one ball are levels of detail and never drawn together',()=>{
  const fine=wood(0,-50,{reach:40}),plain=wood(0,-50,{from:40}),arena=arenaWith(fine,plain),scene=start(arena)
  for(let z=140;z>-40;z-=1.7){
    const {seen}=look(scene,arena,camera(vec(0,2,z)))
    assert.ok(seen.length===1&&seen[0]===(z+50-5<40?fine:plain),'at '+z)
  }
})
test('a list may grow after the start, and a district can hand in sectors as well',()=>{
  const list=[wood(0,-50)],arena=arenaWith()
  arena.systems[0].sectors=()=>list
  const kit=makeKit(Object.assign(arena.city,{sectors:[]}),AREAS.find(a=>a.id==='pinewood'),{})
  kit.sector(wood(8,-60))
  const scene=start(arena)
  assert.equal(look(scene,arena).seen.length,2)
  list.push(wood(-8,-60))
  assert.equal(look(scene,arena).seen.length,3)
})
test('a shadow falls into the picture from outside of it, plain casters stand in for rich ones',()=>{
  const plain=new Batch(),behind=wood(0,50,{shadow:plain}),none=wood(0,-50),far=wood(0,-190,{shadow:true,shade:100})
  const arena=arenaWith(behind,none,far),scene=start(arena),{cast}=look(scene,arena)
  assert.ok(cast.length===1&&cast[0]===behind)
  look(scene,arena,camera(vec(0,2,-100)),false)
  assert.equal(cast.length,1,'the casters stay until the next shadow pass')
})
test('the card gets a sector once and again only what has been marked',()=>{
  const sector={batch:boxes(6),center:vec(5,1,-6),radius:12,reach:100,shadow:true},arena=arenaWith(sector),{gl,renderer}=smallRenderer()
  const view=()=>smallView({eye:vec(5,2,8)}),list=sector.batch.shapes.get('box')
  const drawn=()=>gl.draws.filter(d=>d.instances===6).length
  renderer.render(arena,view())
  assert.ok(drawn()>=3,'in the picture, in the near and in the wide shadow map')
  const buffer=renderer.geometry.lists.get(list).buffer
  arena.time+=.001
  list.array[16]=7                       // nobody has said so
  renderer.render(arena,view())
  assert.notEqual(floats(buffer)[16],7)
  list.mark(1,2)
  arena.time+=.001
  renderer.render(arena,view())
  assert.equal(floats(buffer)[16],7)
  assert.ok(renderer.geometry.lists.get(list).buffer===buffer&&!list.dirty)
  assert.deepEqual(gl.errors,[])
})
