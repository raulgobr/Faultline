import test from 'node:test'
import assert from 'node:assert/strict'
import {district} from '../src/game/district.js'
import {MAT as M} from '../src/game/common.js'
import {geometry} from '../src/game/geometry.js'
import {modelList} from '../src/game/model-file.js'
import {bakedFile,bakedSets,bakedShapes} from './helpers/models.js'
import {castShape,dressed,isTank} from '../src/game/roof-looks.js'
import {exterior} from '../src/game/tower-parts.js'

const city=district({areas:true})
const models=new Map([...bakedShapes()].filter(([,s])=>s.set==='roofs'))
const triangles=parts=>parts.reduce((sum,a)=>sum+(models.get(a.shape)?.length??36)/3,0)
const looks=city.towers.map(b=>[b,dressed(b.crown)])

test('every roof model has a close-up within its budget',()=>{
  for(const [name,m] of models){
    if(name.endsWith('+'))continue
    const close=models.get(name+'+')
    assert.ok(close,name)
    assert.ok(close.length>=m.length,name)
    assert.ok(close.length/3<12500,name+' '+close.length/3)
  }
})
// A gun barrel once lay on the stands of the water tanks: both had one name.
test('no other set has a model with the name of a roof piece',()=>{
  const others=bakedSets().filter(set=>set!=='roofs').flatMap(set=>modelList(bakedFile(set)).list.shapes.map(s=>s.name))
  const mine=new Set(modelList(bakedFile('roofs')).list.shapes.map(s=>s.name))
  assert.deepEqual(others.filter(name=>mine.has(name)),[])
})
test('a dressed roof is drawn with shapes that exist',()=>{
  const known=new Set([...Object.keys(geometry()),...bakedShapes().keys()]),missing=new Set()
  for(const [,parts] of looks)for(const a of parts)if(!known.has(a.shape))missing.add(a.shape)
  assert.deepEqual([...missing],[])
})
test('roofs need fewer parts than the boxes of 0.12 did, and stay in budget from above',()=>{
  // Version 0.14.0 added four districts, which 0.12 had no boxes for.
  const later=new Set(['concourse','cargo','meridian','highmoor','quarry'])
  const parts=city.towers.reduce((sum,b)=>sum+(later.has(b.area)?0:b.crown.length),0)
  assert.ok(parts<16626*.8,'parts '+parts)
  // Over the middle of the city at high quality: models, then boxes for models.
  let sum=0
  for(const [b,near] of looks){
    const d=Math.hypot(b.x,b.z)
    sum+=triangles(d<165?near:exterior({...b,rows:[]},d>330))
  }
  // The four new districts stand far off and add 1 to 2 per cent of boxes.
  assert.ok(sum<1.05e6,'triangles '+Math.round(sum))
})
test('dressing leaves the parts that carry the physics alone',()=>{
  const b=city.towers.find(b=>b.crown.some(isTank)&&b.head),before=b.crown.map(a=>[a,a.shape,a.s.x])
  dressed(b.crown)
  assert.ok(before.every(([a,shape,x],i)=>b.crown[i]===a&&a.shape===shape&&a.s.x===x))
  assert.equal(b.crown.filter(a=>a.look?.startsWith('rim')).every(a=>a.shape==='box'),true)
  assert.equal(b.crown.filter(isTank).length,1)
  assert.equal(b.crown.filter(a=>a.pillar&&a.tankAssembly).length,4)
})
test('a parapet that lost a bay keeps whole lengths of stone',()=>{
  const b=city.towers.find(b=>b.residential&&!b.landmark&&b.crown.some(a=>a.look==='rimStone'))
  const rim=b.crown.find(a=>a.look==='rimStone'&&a.s.x>a.s.z),short={...rim,p:rim.p.clone(),s:rim.s.clone()}
  short.s.x-=5.2
  short.p.x+=2.6
  const count=parts=>dressed(parts).filter(a=>a.shape==='parapetStone')
  assert.equal(count([rim]).length-count([short]).length,1)
  assert.ok(count([short]).every(a=>Math.abs(a.s.x-count([rim])[0].s.x)<.2))
})
test('furniture stands inside the parapets and beside the plant',()=>{
  const names=new Set(['chimney','skylight','coolingTower','roofDeck','solarRow','ductRun','roofVents','roofDishes'])
  let count=0
  for(const b of city.towers){
    const plant=b.crown.filter(a=>a.look==='plant'&&a.p.y-a.s.y/2<b.top+.3)
    for(const a of b.crown)if(names.has(a.shape)){
      count++
      const turned=Math.abs(a.q.y)>.5&&Math.abs(a.q.y)<.9,hx=(turned?a.s.z:a.s.x)/2,hz=(turned?a.s.x:a.s.z)/2
      assert.ok(Math.abs(a.p.x-b.x)+hx<b.w/2-.3&&Math.abs(a.p.z-b.z)+hz<b.d/2-.3,a.shape+' on '+b.index)
      assert.ok(Math.abs(a.p.y-a.s.y/2-b.top)<.32,a.shape+' floats on '+b.index)
      assert.ok(plant.every(c=>Math.abs(a.p.x-c.p.x)>=hx+c.s.x/2||Math.abs(a.p.z-c.p.z)>=hz+c.s.z/2),a.shape+' in plant '+b.index)
      assert.ok(a.cosmetic)
    }
  }
  assert.ok(count>400,'pieces '+count)
})
test('from afar the tank is a plain drum, and light falls through its stand',()=>{
  const b=city.towers.find(b=>b.crown.some(isTank)&&b.rows.length)
  assert.ok(exterior(b,true).some(a=>a.shape==='drum'&&a.mat===M.WOOD))
  assert.ok(exterior(b,false).some(a=>a.shape==='barrel'&&a.mat===M.WOOD))
  assert.equal(castShape({shape:'roofStand'}),'roofStand')
  assert.equal(castShape({shape:'roofPath'}),null)
  assert.equal(castShape({shape:'box'}),'box')
})
