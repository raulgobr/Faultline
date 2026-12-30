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

test('A blossom is a dome of florets with petals that can be seen from both sides',()=>{
  const mesh=geometry().blossom
  assert.ok(mesh.every(Number.isFinite)&&mesh.length/24<=240)
  const sides=new Map()
  for(let i=0;i<mesh.length;i+=24){
    const [a,b,c]=[0,8,16].map(k=>vec(...mesh.slice(i+k,i+k+3))),n=vec(...mesh.slice(i+3,i+6))
    // Light follows the normal, visibility the order of the corners.
    assert.ok(n.dot(b.clone().sub(a).cross(c.clone().sub(a)).normalize())>.3,'lit from the wrong side')
    const petal=a.add(b).add(c).toArray().map(x=>x.toFixed(3)).join()
    sides.set(petal,[...sides.get(petal)??[],n])
  }
  assert.equal(sides.size,110)
  for(const pair of sides.values())assert.ok(pair.length===2&&pair[0].dot(pair[1])<-.99)
})
