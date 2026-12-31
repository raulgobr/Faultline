import test from 'node:test'
import assert from 'node:assert/strict'
import {statSync} from 'node:fs'
import {EAST,boxOf,model} from '../src/game/areas/east-models.js'
import {district} from '../src/game/district.js'
import {vec} from '../src/game/common.js'
import {bakedShapes} from './helpers/models.js'

// Lit panes and bulbs look the same from near and far.
const alike=new Set(['marketBulbs','lampGlow','bulbStringLit','shopLamps'])

test('every model of the old quarter is baked, with a rich twin for close views',()=>{
  const shapes=bakedShapes()
  for(const name of Object.keys(EAST)){
    assert.ok(shapes.has(name),name)
    if(!alike.has(name))assert.ok(shapes.has(name+'+'),name+'+')
  }
})
test('the models stay within their budget',()=>{
  const shapes=bakedShapes(),size=statSync(new URL('../src/assets/models/east.bin',import.meta.url)).size
  assert.ok(size<700*1024,size+' bytes')
  for(const name of Object.keys(EAST)){
    // The longest is the string of lit bulbs, which has no lighter version.
    assert.ok(shapes.get(name).length/3<=800,name+' is drawn all over the quarter')
    if(!alike.has(name))assert.ok(shapes.get(name+'+').length/3<=9000,name+'+')
  }
})
test('a model stands where it is put and turns about its own origin',()=>{
  const {p,s}=boxOf('lampHead'),a=model('lampHead',0xffffff,0,{at:vec(3,2,1),sx:2})
  assert.deepEqual([a.shape,a.p.x,a.p.y,a.p.z],['lampHead',3+p[0]*2,2+p[1],1+p[2]])
  assert.deepEqual([a.s.x,a.s.y,a.s.z],[s[0]*2,s[1],s[2]])
})
test('the quarter needs fewer parts than the boxes it was built from',()=>{
  const city=district({areas:['oldtown']}),here=p=>p.x>462&&p.x<806&&Math.abs(p.z)<=176
  let parts=0
  for(const s of city.structures)for(const m of s.members)parts+=m.parts.length
  for(const b of city.towers)if(b.area==='oldtown'){
    parts+=b.crown.length
    for(const row of b.rows)for(const tile of row.tiles)parts+=tile.parts.length
  }
  for(const o of city.props)if(here(o.p))parts+=o.parts.length+(o.streetDetail?.length??0)
  assert.ok(parts<17000,parts+' parts, 27091 before the models')
})
