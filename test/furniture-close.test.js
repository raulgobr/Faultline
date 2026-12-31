import test from 'node:test'
import assert from 'node:assert/strict'
import {district} from '../src/game/district.js'
import {floorPlan} from '../src/game/floor-plan.js'
import {furnishStorey} from '../src/game/furnish.js'
import {closeUps,offerCloseUps} from '../src/game/close-ups.js'
import {NearRooms} from '../src/game/room-close.js'
import {Batch} from '../src/game/batches.js'
import {H,vec} from '../src/game/common.js'
import {bakedShapes,bakedFile} from './helpers/models.js'

const {towers}=district()
const storey=(b,f)=>({b,f,...furnishStorey(b,f,floorPlan(b))})
const HIGH=2,eyeIn=({b,f},x=b.x,z=b.z)=>vec(x,b.base+f*H+1.65,z)
const count=(batch,test)=>[...batch.shapes].reduce((n,[name,list])=>n+(test(name)?list.count:0),0)
// With the names of all baked models on offer, as after loading.
const withModels=run=>{
  closeUps.clear()
  offerCloseUps([...bakedShapes().keys()])
  try{return run()}finally{closeUps.clear()}
}

test('almost everything that asks for a close-up of its own has one in the file',()=>{
  const baked=bakedShapes(),missing=new Set(),used=new Set()
  for(let i=0;i<towers.length;i+=5)for(const f of [0,1,2])if(f<towers[i].rows.length)for(const a of storey(towers[i],f).parts)for(const name of [a.rich,a.within])if(name){
    used.add(name)
    if(!baked.has(name+'+'))missing.add(name)
  }
  assert.ok(used.size>=20,used.size+' kinds in use')
  assert.ok(missing.size<=2,'not baked: '+[...missing].join(' '))
})
test('the close-ups of furniture stay within their budget',()=>{
  const mine=[...bakedShapes()].filter(([name,s])=>s.set==='furniture'&&name.endsWith('+'))
  assert.ok(mine.length>=40)
  for(const [name,s] of mine)assert.ok(s.length/3<=24000,name+' has '+s.length/3+' triangles')
  assert.ok(bakedFile('furniture').length<1_050_000)
})
test('near furniture is drawn as close-ups, and only while someone is there',()=>withModels(()=>{
  const s=storey(towers[21],3),near=new NearRooms(),batch=new Batch(),eye=eyeIn(s),far=eyeIn(s,s.b.x+300)
  assert.ok(near.stale(s,eye,HIGH))
  near.fill(batch.reset(),s,eye,HIGH)
  assert.ok(count(batch,name=>name.endsWith('+'))>10)
  assert.ok(count(batch,name=>!name.endsWith('+'))>10,'the rest stays plain')
  assert.ok(!near.stale(s,eye,HIGH),'nothing to do while he stands still')
  assert.ok(near.stale(s,far,HIGH),'he left')
  near.fill(batch.reset(),s,far,HIGH)
  assert.equal(count(batch,name=>name.endsWith('+')),0)
  assert.equal(count(batch,()=>true),s.parts.length)
  assert.ok(!near.stale(s,far,HIGH))
}))
test('without baked models a storey is packed once, with all its parts',()=>{
  closeUps.clear()
  const s=storey(towers[21],3),near=new NearRooms(),batch=new Batch(),eye=eyeIn(s)
  near.fill(batch,s,eye,HIGH)
  assert.equal(count(batch,()=>true),s.parts.length)
  assert.ok(!near.stale(s,eye,HIGH))
})
test('a close-up takes the place of the parts it contains, and of no others',()=>withModels(()=>{
  const at=(x,extra={})=>({shape:'box',p:vec(x,1,0),s:vec(1,1,1),q:{x:0,y:0,z:0,w:1},color:0,mat:0,param:0,...extra})
  const parts=[at(0),at(.1,{shape:'potted',rich:'plantFig'}),at(.2,{shape:'leaf',within:'plantFig'}),at(.3),at(.4,{rich:'noSuchModel'}),at(.5,{within:'noSuchModel'})]
  const s={b:{x:0,z:0,w:20,d:20,base:0},f:0,parts},batch=new Batch()
  new NearRooms().fill(batch,s,vec(0,1.65,0),HIGH)
  assert.equal(batch.shapes.get('plantFig+').count,1)
  assert.equal(count(batch,name=>name==='leaf'),0)
  assert.equal(batch.shapes.get('box').count,4)
}))
