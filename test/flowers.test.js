import {test} from 'node:test'
import assert from 'node:assert/strict'
import {vec,seeded} from '../src/game/common.js'
import {geometry} from '../src/game/geometry.js'
import {planter} from '../src/game/street-furniture.js'

test('Planters carry blossoms with petals, not lumps, and only close by',()=>{
  const box=planter(seeded(5)),heads=box.detail.filter(a=>a.shape==='blossom')
  assert.ok(heads.length>=12&&!box.parts.some(a=>a.shape==='blossom'))
  assert.equal(new Set(heads.map(a=>a.color)).size<=3,true,'one kind of plant')
  const top=Math.max(...box.parts.map(a=>a.p.y+a.s.y*.5))
  for(const a of heads){
    assert.ok(a.p.y>.7&&a.p.y<top+.12,'among the leaves')
    assert.ok(a.s.x<.14&&a.s.y<.1)
  }
})

test('A blossom is a dome of florets whose petals face away from its middle',()=>{
  const mesh=geometry().blossom
  assert.ok(mesh.every(Number.isFinite)&&mesh.length/24<=240)
  let outside=0,petals=0
  for(let i=0;i<mesh.length;i+=48){
    const p=vec(...mesh.slice(i+16,i+19)),n=vec(...mesh.slice(i+3,i+6))
    assert.ok(Math.abs(n.length()-1)<.01)
    petals++
    if(n.dot(p.add(vec(0,.5,0)))>0)outside++
  }
  assert.ok(petals>60&&outside>=petals*.45)
})
