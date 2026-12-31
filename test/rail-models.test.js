import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {modelList,openModels,CORNER} from '../src/game/model-file.js'
import {BOX} from '../src/game/rail-shapes.js'
import {carShell} from '../src/game/train-model.js'
import {members} from '../src/game/viaduct.js'

// The baked pieces of the elevated railway.
const bytes=new Uint8Array(readFileSync(new URL('../src/assets/models/rail.bin',import.meta.url)))
const {shapes}=modelList(bytes).list,known=new Map(shapes.map(a=>[a.name,a]))
const plain=new Set(['box','rod','drum','ball','trim','barrel'])
const cost=(parts,close)=>parts.reduce((sum,{shape})=>sum+((close&&known.get(shape+'+')||known.get(shape))?.length??0)/3,0)

test('every piece is there from afar and from near by, in the box that part lists use',()=>{
  for(const [name,{s}] of Object.entries(BOX))for(const twin of [name,name+'+']){
    const a=known.get(twin)
    assert.ok(a,twin+' has not been baked')
    s.forEach((x,k)=>assert.ok(Math.abs(a.size[k]-x)<.001,`${twin} was baked for another box`))
  }
  for(const a of known.values())assert.ok(BOX[a.name.replace('+','')],a.name+' is not used')
  assert.ok(bytes.length<1e6,`${bytes.length} bytes`)
})

test('no corner has a broken normal or lies far from its piece',async()=>{
  const {shapes:all,corners}=await openModels(bytes),view=new DataView(corners.buffer,corners.byteOffset,corners.byteLength)
  const ten=(v,at)=>(v<<22-at>>22)/511
  for(const {name,at,count,range} of all){
    assert.ok(range<3.5,`${name} reaches ${range} boxes far`)
    for(let i=0;i<count;i+=7){
      const n=view.getInt32((at+i)*CORNER+8,true),l=Math.hypot(ten(n,0),ten(n,10),ten(n,20))
      assert.ok(Math.abs(l-1)<.02,`${name}: a normal of length ${l}`)
    }
  }
})

test('cars and spans keep to their budgets, and all of their shapes exist',()=>{
  for(const glow of [false,true]){
    const {shell,leaves,front,rear}=carShell(0,glow),car=[...shell,...leaves[0],...leaves[1],...front,...rear]
    for(const a of car)assert.ok(plain.has(a.shape)||known.has(a.shape),a.shape+' is unknown')
    assert.ok(cost(car,true)<90000,`${cost(car,true)} triangles for a car near by`)
    assert.ok(cost(car,false)<6500,`${cost(car,false)} triangles for a car further away`)
  }
  for(const m of members())if(m.role==='span'){
    const bays=m.parts.filter(a=>a.shape==='viaDeck').length
    assert.ok(cost(m.parts,true)<16000*bays&&cost(m.parts,false)<1000*bays,`${m.id} is too rich`)
  }
})
