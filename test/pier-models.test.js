import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {CORNER,openModels} from '../src/game/model-file.js'
import {geometry} from '../src/game/geometry.js'
import {nearParts,offerCloseUps} from '../src/game/close-ups.js'
import {Batch} from '../src/game/batches.js'
import {district} from '../src/game/district.js'
import {MODELS} from '../src/game/areas/pier-models.js'
import {bakedFile} from './helpers/models.js'

const set=await openModels(bakedFile('pier')),shapes=new Map(set.shapes.map(s=>[s.name,s]))
const bare=district({areas:false}),city=district({areas:['pier']})
const props=city.props.slice(bare.props.length),members=city.structures.filter(s=>s.area==='pier').flatMap(s=>s.members)
const lists=[...props.flatMap(o=>[o.parts,o.streetDetail]),...members.map(m=>m.parts)].filter(list=>list?.closeUp)
const triangles=parts=>parts.reduce((n,a)=>n+((shapes.get(a.shape+'+')??shapes.get(a.shape))?.length??0)/3,0)

test('every model of the pier is baked, and every close-up has a plain shape or a list',()=>{
  const plain=geometry()
  for(const name of Object.keys(MODELS))assert.ok(shapes.has(name),name+' is not baked')
  for(const name of shapes.keys())assert.ok(MODELS[name]||name.endsWith('+')&&plain[name.slice(0,-1)],name+' belongs to nothing')
})
test('the file stays small and every model has whole normals',()=>{
  assert.ok(readFileSync(new URL('../src/assets/models/pier.bin',import.meta.url)).length<=700*1024)
  const view=new DataView(set.corners.buffer,set.corners.byteOffset,set.corners.byteLength),ten=(n,at)=>(n<<22-at>>22)/511
  let bent=0
  for(let o=0;o<view.byteLength;o+=CORNER){
    const n=view.getInt32(o+8,true)
    if(Math.abs(Math.hypot(ten(n,0),ten(n,10),ten(n,20))-1)>.02)bent++
  }
  assert.equal(bent,0)
})
test('close-ups of props and members are drawn from their own list only once the models are there',()=>{
  assert.ok(lists.length>100)
  for(const list of lists)assert.ok(nearParts(list)===list)
  offerCloseUps(shapes.keys())
  for(const list of lists){
    const near=nearParts(list)
    assert.ok(near===list.closeUp.parts&&near!==list)
    for(const a of near)assert.ok(shapes.has(a.shape)||shapes.has(a.shape+'+')||geometry()[a.shape],a.shape)
  }
  // Wreckage is cut from copies, which are plain again.
  const [list]=lists,copy=list.filter(()=>true)
  assert.ok(nearParts(copy)===copy)
})
test('a thing of the pier has at most sixty thousand triangles',()=>{
  for(const list of lists)assert.ok(triangles(nearParts(list))<=60000,list.closeUp.model+' has '+triangles(nearParts(list)))
})
test('a prop shows its close-up where it stood',()=>{
  const o=props.find(o=>o.parts.closeUp?.model==='fairStall'),near=nearParts(o.parts)
  const lowest=list=>Math.min(...list.map(a=>a.p.y-a.s.y*.5))
  assert.ok(Math.abs(lowest(near)+o.s.y*.5)<.05)
  const batch=new Batch()
  batch.close.parts(o.parts,o.p,o.q)
  assert.ok([...batch.shapes.keys()].includes('fairStall'))
})
