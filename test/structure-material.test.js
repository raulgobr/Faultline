import test from 'node:test'
import assert from 'node:assert/strict'
import {existsSync,readFileSync} from 'node:fs'
import {geometry} from '../src/game/geometry.js'
import {brokenSlab} from '../src/game/crush.js'
import {PBR_LAYERS,materialCommon} from '../src/render/materials/common.js'
import {materialSource} from '../src/render/materials/index.js'
import {structureGLSL} from '../src/render/materials/structure.js'
import {TILE_METRES} from '../src/render/materials/structure-common.js'
import {declarations} from './helpers/glsl.js'

const VERTEX=8
// Position, normal and texture coordinates of every vertex.
function vertices(data){
  const out=[]
  for(let i=0;i<data.length;i+=VERTEX)out.push({p:data.slice(i,i+3),n:data.slice(i+3,i+6),uv:data.slice(i+6,i+8)})
  return out
}
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2]
// The table of facet directions as the shader has it.
const sides=structureGLSL.match(/lumpSides\[16\]=vec3\[16\]\(([^]*?)\);/)[1].match(/vec3\([^)]*\)/g).map(v=>{
  const n=v.slice(5,-1).split(',').map(Number)
  return n.length===1?[n[0],n[0],n[0]]:n
})
const mirrored=v=>v.map(Math.abs)
const close=(a,b)=>a.every((v,i)=>Math.abs(v-b[i])<1e-4)

test('every photograph has a width in metres, the one its manifest states',()=>{
  assert.deepEqual(Object.keys(TILE_METRES).sort(),[...PBR_LAYERS].sort())
  assert.ok(Object.values(TILE_METRES).every(m=>m>0))
  const url=new URL('../public/art/pbr/manifest.json',import.meta.url)
  if(!existsSync(url))return
  const {layers}=JSON.parse(readFileSync(url,'utf8'))
  for(const {name,metres} of layers)assert.equal(TILE_METRES[name],metres,name)
})

test('lumps have exactly the facets that the shader looks for',()=>{
  for(const [shape,from,to,slack] of [['rock',0,6,.4539],['glass',6,16,.4619]]){
    const table=sides.slice(from,to).map(mirrored)
    for(const {p,n} of vertices(geometry()[shape])){
      assert.ok(table.some(side=>close(side,mirrored(n))),shape+' facet')
      // The outline test allows a little slack, so no facet cuts itself.
      const reach=dot(p,n)
      assert.ok(reach<slack&&reach>slack-.002,`${shape} ${reach}`)
    }
  }
})

test('a broken slab tells its rim and its upper face apart',()=>{
  for(const seed of [8377,5579,3]){
    const list=vertices(brokenSlab(seed))
    assert.ok(list.some(v=>v.uv[0]===1)&&list.some(v=>v.uv[0]===0))
    for(const {p,uv} of list){
      assert.equal(uv[0],p[0]===0&&p[2]===0?1:0)
      assert.equal(uv[1],p[1]>0?1:0)
    }
  }
})

test('all material files share one set of global names without a clash',()=>{
  // Two constants with one name only fail inside the graphics driver.
  const seen=new Set()
  for(const {kind,name,signature} of declarations(materialCommon+materialSource)){
    if(kind==='prototype')continue
    const key=kind==='function'?`${name}(${signature})`:name
    assert.ok(!seen.has(key),key+' is declared twice')
    seen.add(key)
  }
})
