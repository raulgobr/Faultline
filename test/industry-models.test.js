import test from 'node:test'
import assert from 'node:assert/strict'
import {statSync} from 'node:fs'
import {district} from '../src/game/district.js'
import {BOX,airy,works} from '../src/game/areas/works-models.js'
import {MAT,rot,vec} from '../src/game/common.js'
import {CORNER,openModels} from '../src/game/model-file.js'
import {bakedFile,bakedShapes} from './helpers/models.js'

const names=Object.keys(BOX),shapes=bakedShapes()
// What Cinder Point is made of, without what the rest of the city has.
const own=key=>{
  const before=district()[key].length
  return district({areas:['refinery']})[key].slice(before)
}
test('every model of the works is baked twice, and the finer one has more to it',()=>{
  for(const name of names){
    const plain=shapes.get(name),close=shapes.get(name+'+')
    assert.equal(plain?.set,'industry',name)
    assert.equal(close?.set,'industry',name+'+')
    assert.ok(close.length>plain.length,name+'+ is not finer')
    assert.ok(plain.length/3<=6500&&close.length/3<=22000,name+' has too many triangles')
  }
  assert.ok(statSync(new URL('../src/assets/models/industry.bin',import.meta.url)).size<700*1024)
})
test('no corner of a model has a broken normal',async()=>{
  const set=await openModels(bakedFile('industry')),view=new DataView(set.corners.buffer,set.corners.byteOffset,set.corners.byteLength)
  let bad=0
  for(let at=0;at<view.byteLength;at+=CORNER){
    const n=view.getInt32(at+8,true),long=Math.hypot(...[22,12,2].map(k=>(n<<k>>22)/511))
    if(!(Math.abs(long-1)<.02))bad++
  }
  assert.equal(bad,0)
})
test('a model stands where it was drawn, or where it is put',()=>{
  const a=works('worksCage',0xffffff,{at:vec(10,2,5),q:rot(0,Math.PI/2),k:[1,2,1]}),[p,s]=BOX.worksCage
  assert.ok(a.p.distanceTo(vec(10+p[2],2+p[1]*2,5))<1e-6)
  assert.ok(Math.abs(a.s.y-s[1]*2)<1e-6&&a.mat===MAT.METAL)
})
test('the canvas fallback draws no walls where there is only a railing',()=>{
  for(const name of ['worksRail','chainFence','tankStair','ballTrim'])assert.ok(airy(name),name)
  for(const name of ['tankWall8','rackPipes','worksHeater','exchanger'])assert.ok(!airy(name),name)
})
test('the models replace thousands of single parts, and every one of them is used',()=>{
  const structures=own('structures').flatMap(s=>s.members.flatMap(m=>m.parts)),loose=own('props').flatMap(o=>o.parts),all=[...structures,...loose,...own('fixed')]
  // Before, the district had 8,816 parts, and 7,240 of them were seen from far away.
  assert.ok(all.length<6600,all.length+' parts')
  const used=new Set(all.map(a=>a.shape))
  for(const name of names)assert.ok(used.has(name),name+' stands nowhere')
})
