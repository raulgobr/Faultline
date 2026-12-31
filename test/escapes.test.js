import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {district} from '../src/game/district.js'
import {frontsOf} from '../src/game/close-bays.js'
import {offerCloseUps} from '../src/game/close-ups.js'
import {modelList} from '../src/game/model-file.js'
import {fitBay} from '../src/game/front-fittings.js'

const bytes=readFileSync(new URL('../src/assets/models/escapes.bin',import.meta.url))
const shapes=new Map(modelList(new Uint8Array(bytes)).list.shapes.map(s=>[s.name,s]))
const city=district({expanded:true})
const homes=city.towers.filter(b=>b.residential&&b.rows.length>4)
const hung=(b,kind)=>b.rows.map(r=>r.tiles.flatMap(t=>t.parts.filter(a=>a.hang===kind)))
const ours=/^(escape|cooler|downpipe|window|wall|frontBalcony)/

test('the models that hang on fronts stay within their budget',()=>{
  assert.ok(bytes.length<700*1024,bytes.length+' bytes')
  for(const {name,length} of shapes.values())assert.ok(length/3<30000,name+' has '+length/3+' triangles')
  assert.ok(shapes.get('frontBalcony').length/3<2500)
  assert.ok(shapes.get('wallFlag').length/3<1000)
})

test('a fire escape has a landing on every storey above the street, and a flight on all but the last',()=>{
  const b=homes.find(b=>hung(b,'escape').some(parts=>parts.length)),storeys=hung(b,'escape')
  assert.equal(storeys[0].length,0)
  const flights=storeys.slice(1).map(parts=>parts.filter(a=>a.s.y<.07&&a.s.z>.5&&a.s.x<.4).length)
  assert.ok(flights.slice(0,-1).every(n=>n===11))
  assert.equal(flights.at(-1),0)
})

test('every close-up that hangs on a front has a model, and the wall stays behind it',()=>{
  const used=new Set(),towers=homes.slice(0,14).concat(city.towers.filter(b=>!b.residential).slice(0,14))
  const bays=function*(){for(const b of towers)for(const row of b.rows)for(const tile of row.tiles)if(tile.wall)yield* frontsOf(b,row,tile)}
  for(const {site,usual} of bays())assert.ok(fitBay(site,usual)===null,'models are used before they are loaded')
  offerCloseUps(shapes.keys())
  for(const {site,usual} of bays()){
    const parts=fitBay(site,usual)
    if(!parts)continue
    for(const a of parts){
      if(ours.test(a.shape))used.add(a.shape)
      assert.ok([a.p.x,a.p.y,a.p.z,a.s.x,a.s.y,a.s.z].every(Number.isFinite),a.shape)
    }
    assert.ok(parts.some(a=>a.mat>=10&&a.mat<16),'bay '+site.at+' lost its wall')
    assert.ok(!parts.some(a=>a.hang==='escape'||a.hang==='cooler'||a.hang==='pipe'),'plain parts are left beside the model')
  }
  assert.ok(used.size>12,[...used].join())
  for(const name of used)assert.ok(shapes.has(name),name+' is missing in escapes.bin')
})

test('balconies and pipes leave with the tile that carries them',()=>{
  const b=homes.find(b=>hung(b,'balcony').some(parts=>parts.length))
  assert.ok(b,'no house has balconies')
  for(const row of b.rows)for(const tile of row.tiles)for(const a of tile.parts)if(a.hang){
    assert.ok(a.p.distanceTo(tile.p)<7,a.hang+' hangs too far from its tile')
    if(a.hang==='balcony')assert.ok(a.cosmetic&&a.detail)
  }
})
