import {test} from 'node:test'
import assert from 'node:assert/strict'
import {statSync} from 'node:fs'
import {floraShapes,crownShape,species,speciesNames,tree,twigUV} from '../src/game/flora.js'
import {seeded,MAT as M} from '../src/game/common.js'

const shapes=floraShapes()
function box(mesh){
  const lo=[9,9,9],hi=[-9,-9,-9]
  for(let i=0;i<mesh.length;i+=8)for(let k=0;k<3;k++){
    lo[k]=Math.min(lo[k],mesh[i+k])
    hi[k]=Math.max(hi[k],mesh[i+k])
  }
  return {lo,hi}
}

test('every species has a wood mesh and three crowns with finite data and unit normals',()=>{
  assert.ok(speciesNames.length>=4&&speciesNames.length<=6)
  assert.equal(Object.keys(shapes).length,speciesNames.length*4)
  for(const mesh of Object.values(shapes)){
    assert.ok(mesh.length>0&&mesh.length%24===0&&mesh.every(Number.isFinite))
    for(let i=0;i<mesh.length;i+=8)assert.ok(Math.abs(Math.hypot(mesh[i+3],mesh[i+4],mesh[i+5])-1)<.01)
  }
})

test('a crown keeps its outline and its atlas row at every distance while the triangles fall',()=>{
  for(const name of speciesNames){
    const near=shapes[name+'Crown0'],{row}=species[name]
    const a=box(near)
    let budget=near.length
    for(const level of [1,2]){
      const mesh=shapes[crownShape(name+'Crown0',level)],b=box(mesh)
      assert.ok(mesh.length<budget*.5,name+' level '+level+' is not lighter')
      budget=mesh.length
      for(let k=0;k<3;k++)assert.ok(Math.abs(b.lo[k]-a.lo[k])<.17&&Math.abs(b.hi[k]-a.hi[k])<.17,name+' level '+level)
    }
    for(const level of [0,1,2]){
      const mesh=shapes[name+'Crown'+level]
      const low=twigUV(row,0,0,0)[1],high=twigUV(row,0,0,1)[1]
      for(let i=0;i<mesh.length;i+=8)assert.ok(mesh[i+7]>low-1e-6&&mesh[i+7]<high+1e-6)
    }
  }
})

test('outer leaves face away from the middle of the crown so that light wraps round it',()=>{
  for(const name of speciesNames){
    const mesh=shapes[name+'Crown0']
    let outward=0,count=0
    for(let i=0;i<mesh.length;i+=8){
      const x=mesh[i],z=mesh[i+2],r=Math.hypot(x,z)
      if(r<.28)continue
      count++
      if((x*mesh[i+3]+z*mesh[i+5])/r>0)outward++
    }
    assert.ok(count>200&&outward/count>.93,name+' '+(outward/count).toFixed(2))
  }
})

test('a tree is two instances, is repeatable and always takes 26 numbers from the district stream',()=>{
  const seen=new Set()
  for(let seed=1;seed<80;seed++){
    let used=0
    const rng=seeded(seed*7919),parts=tree(()=>(used++,rng()),1)
    assert.equal(used,26)
    assert.equal(parts.length,2)
    assert.ok(parts[0].mat===M.BARK&&parts[1].mat===M.TREE)
    assert.ok(shapes[parts[0].shape]&&shapes[parts[1].shape])
    const again=tree(seeded(seed*7919),1)
    assert.ok(again[1].shape===parts[1].shape&&again[1].p.equals(parts[1].p))
    // The stem starts at the pavement and the leaves clear a walking adult.
    assert.ok(Math.abs(parts[0].p.y-parts[0].s.y*.5)<.35)
    assert.ok(parts[1].p.y-parts[1].s.y*.5>1.9,parts[1].shape)
    seen.add(parts[1].shape)
  }
  assert.equal(seen.size,speciesNames.length)
})

// 0.13 draws single leaves at arm's length, so the atlas has four times the pixels.
test('the twig atlas stays small enough for the single offline file',()=>{
  assert.ok(statSync(new URL('../public/art/canopy.webp',import.meta.url)).size<1200000)
})
