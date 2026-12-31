import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {MAT as M} from '../src/game/common.js'
import {district} from '../src/game/district.js'
import {modelList} from '../src/game/model-file.js'
import {closeUps,offerCloseUps} from '../src/game/close-ups.js'
import {crownOf,frontsOf} from '../src/game/close-bays.js'

const file=readFileSync(new URL('../src/assets/models/hospital.bin',import.meta.url)),{shapes}=modelList(new Uint8Array(file)).list
const names=new Set(shapes.map(s=>s.name)),city=district()
const buildings=city.towers.filter(b=>b.closeKind),named=name=>buildings.find(b=>b.name===name)
const shown=b=>b.rows.flatMap(row=>row.tiles.filter(t=>t.wall).flatMap(t=>frontsOf(b,row,t)))
const ours=a=>/^(market|hospital)[A-Z]/.test(a.shape)

test('The models of hospitals and market halls stay within their budget',()=>{
  assert.ok(file.length<700*1024)
  for(const {name,length} of shapes){
    const most=name.startsWith('marketStall')?50000:name.endsWith('+')?12000:600
    assert.ok(length/3<=most,name)
  }
})

test('Every model that a front, a roof or a plain bay names is in the file',t=>{
  offerCloseUps(names)
  t.after(()=>closeUps.clear())
  assert.ok(buildings.length===4)
  const used=new Set()
  for(const b of buildings){
    for(const {parts} of shown(b)){
      assert.ok(parts,b.name)
      for(const a of parts)if(ours(a))used.add(a.shape)
    }
    for(const a of [...crownOf(b),...b.rows.flatMap(r=>r.tiles.flatMap(t=>t.parts))])if(ours(a))used.add(a.shape)
  }
  for(const name of used)assert.ok(names.has(name),name)
  for(const name of names)assert.ok(used.has(name),name)
})

test('Without baked models the usual parts stay, and close-ups never replace a wall',t=>{
  for(const b of buildings)assert.ok(shown(b).every(front=>front.parts===null))
  offerCloseUps(names)
  t.after(()=>closeUps.clear())
  for(const b of buildings)for(const {site,parts} of shown(b))assert.ok(parts.includes(site.pane))
})

test('Stalls and awnings of a market hall still stop a player and a bullet',()=>{
  for(const name of ['QUAY MARKET','HARBOR FOODS']){
    const parts=named(name).rows[0].tiles.flatMap(t=>t.parts)
    const racks=parts.filter(a=>a.holds==='stall'&&!a.cosmetic&&!a.detail),awnings=parts.filter(a=>a.shape==='marketAwning')
    assert.ok(racks.length>=2&&racks.every(a=>a.mat===M.WOOD&&a.s.y>.8))
    assert.ok(awnings.length>5&&awnings.every(a=>!a.cosmetic&&a.s.x>5))
  }
})
