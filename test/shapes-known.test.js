import test from 'node:test'
import assert from 'node:assert/strict'
import {geometry} from '../src/game/geometry.js'
import {district} from '../src/game/district.js'
import {bakedShapes} from './helpers/models.js'

// The renderer has no fallback: one part with the name of a shape that was
// never built stops every picture.
test('every part of the city and of its new shores names a shape that is built',()=>{
  const known=new Set([...Object.keys(geometry()),...bakedShapes().keys()]),city=district({areas:true}),missing=new Set()
  const see=(parts,from)=>{for(const a of parts??[])if(a&&!known.has(a.shape))missing.add(a.shape+' in '+from)}
  see(city.fixed,'the ground')
  for(const o of city.props)for(const list of [o.parts,o.streetDetail,o.detail])see(list,o.kind)
  for(const b of city.towers){
    for(const row of b.rows)for(const tile of row.tiles)see(tile.parts,'tower '+b.index)
    see(b.crown,'the roof of tower '+b.index)
  }
  for(const s of city.structures)for(const m of s.members??[])see(m.parts,s.name??s.kind)
  assert.deepEqual([...missing],[])
})
