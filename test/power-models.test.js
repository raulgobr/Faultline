import test from 'node:test'
import assert from 'node:assert/strict'
import {BOX,piece} from '../src/game/areas/power-models.js'
import {district} from '../src/game/district.js'
import {frontsOf} from '../src/game/close-bays.js'
import {geometry} from '../src/game/geometry.js'
import {vec,rot} from '../src/game/common.js'
import {BAYS,MODELS,TWINS} from '../tools/models/power.mjs'
import {bakedFile,bakedShapes} from './helpers/models.js'

const baked=bakedShapes(),triangles=name=>baked.get(name).length/3
const WALLS=new Set(['pwSheet','pwGlazed','pwGlazedOpen'])
const near=(a,b)=>Math.abs(a-b)<1e-6

test('every machine of the station is baked for near and far, within the budget',()=>{
  assert.deepEqual(Object.keys(BOX).sort(),[...Object.keys(MODELS),...Object.keys(BAYS)].sort())
  for(const name of Object.keys(MODELS)){
    assert.ok(baked.has(name)&&baked.has(name+'+'),name+' is not baked')
    assert.ok(triangles(name)<=2500,name+' is too heavy from afar')
    assert.ok(triangles(name+'+')<=60000,name+' is too heavy near by')
    assert.ok(triangles(name+'+')>triangles(name),name+' gains nothing near by')
  }
  for(const name of Object.keys(BAYS))assert.ok(baked.has(name)&&triangles(name)<=8000,name)
  for(const name of Object.keys(TWINS))assert.ok(baked.has(name+'+'),name+' has no close-up')
  assert.ok(bakedFile('power').length<=700*1024)
})
test('a piece stands where it is put, turned and stretched',()=>{
  const a=piece('pwCage',0x123456,{at:vec(10,2,3),q:rot(0,Math.PI/2),k:[1,1.3,1]}),[p,s]=BOX.pwCage
  assert.equal(a.shape,'pwCage')
  assert.ok(near(a.p.x,10)&&near(a.p.y,2+p[1]*1.3)&&near(a.p.z,3))
  assert.ok(near(a.s.x,s[0])&&near(a.s.y,s[1]*1.3)&&near(a.s.z,s[2]))
  assert.equal(BOX.pwCage[1][1],s[1],'the table stays as it was')
})
test('near by every bay of the halls shows one wall, until something hits it',()=>{
  const known=new Set([...Object.keys(geometry()),...baked.keys()])
  const halls=district({areas:['power']}).towers.filter(b=>b.rows.some(r=>r.skin?.close))
  assert.ok(halls.length>3)
  let bays=0
  for(const b of halls)for(const row of b.rows)for(const tile of row.tiles)for(const {parts} of frontsOf(b,row,tile)){
    bays++
    assert.ok(parts,'a bay of storey '+row.f+' has no close-up')
    assert.equal(parts.filter(a=>WALLS.has(a.shape)).length,1)
    for(const a of parts)assert.ok(known.has(a.shape),a.shape+' is not built')
  }
  assert.ok(bays>100)
  const row=halls[0].rows[1],tile=row.tiles.find(t=>t.parts.some(a=>a.skin&&!a.joint))
  tile.parts.find(a=>a.skin&&!a.joint).glassEdge=1
  assert.ok(frontsOf(halls[0],row,tile).every(front=>front.parts===null),'a torn sheet is drawn as it is')
})
