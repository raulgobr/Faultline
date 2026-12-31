import {test} from 'node:test'
import assert from 'node:assert/strict'
import {MAT} from '../src/game/common.js'
import {members} from '../src/game/viaduct.js'
import {PLATFORM,STATIONS} from '../src/game/viaduct-route.js'
import {BOX,EDGE,FLIGHTS,FOOT,RISE,STAIR} from '../src/game/station-shapes.js'
import {bakedMeshes,bakedShapes} from './helpers/models.js'

const baked=bakedShapes(),own=members().filter(m=>['platform','canopy','stairs'].includes(m.role))
const shapes=m=>m.parts.filter(a=>a.shape in BOX)

test('every piece of a station is baked twice, in the box that the part lists use',()=>{
  const used=new Set(own.flatMap(m=>shapes(m).map(a=>a.shape)))
  assert.deepEqual(Object.keys(BOX).filter(name=>!used.has(name)),[],'nobody puts these up')
  for(const [name,{s}] of Object.entries(BOX))for(const version of [name,name+'+']){
    const shape=baked.get(version)
    assert.equal(shape?.set,'stations',version+' is not baked')
    shape.size.forEach((x,k)=>assert.ok(Math.abs(x-s[k])<.001,`${version} was baked for another box`))
  }
})

test('bays are stretched by no more than the eye forgives',()=>{
  for(const m of own)for(const a of shapes(m)){
    const {s}=BOX[a.shape],now=[a.s.x,a.s.y,a.s.z]
    now.forEach((x,k)=>assert.ok(x/s[k]>.84&&x/s[k]<1.13,`${a.shape} in ${m.id} is ${(x/s[k]).toFixed(2)} times as long`))
  }
})

test('a member stays within its budget, near by and from afar',()=>{
  const cost=(m,close)=>m.parts.reduce((sum,a)=>sum+((baked.get(a.shape+close)??baked.get(a.shape))?.length??36)/3,0)
  for(const m of own){
    const near=cost(m,'+'),far=cost(m,'')
    assert.ok(near>9000&&near<72000,`${m.id} has ${near} triangles near by`)
    assert.ok(far<9500,`${m.id} has ${far} triangles from afar`)
  }
})

test('the baked corners have normals of length one',async()=>{
  for(const [name,mesh] of Object.entries(await bakedMeshes('stations'))){
    let broken=0
    for(let i=0;i<mesh.length;i+=8)if(!(Math.abs(Math.hypot(mesh[i+3],mesh[i+4],mesh[i+5])-1)<.01))broken++
    assert.equal(broken,0,name)
  }
})

test('stations keep their names, and only the booth is solid besides the old boxes',()=>{
  STATIONS.forEach((station,n)=>{
    const mine=own.filter(m=>m.id.slice(1).startsWith(n+'-')),solid=role=>mine.filter(m=>m.role===role).map(m=>m.hulls.length).sort()
    assert.deepEqual([solid('platform'),solid('canopy'),solid('stairs')],[[2,2,3],[1,1,1],[3,3]])
    for(const m of mine)for(const a of m.parts)if(a.mat===MAT.SIGN)assert.ok(a.param>=0,`${station.name}: a sign without words`)
    // Whoever walks along the platform gets past the booth.
    const [,,booth]=mine.find(m=>m.hulls.length===3&&m.role==='platform').hulls
    assert.ok(4.22-booth.s.x/2-EDGE>1.9)
  })
  assert.ok(Math.abs(FOOT+FLIGHTS*RISE-PLATFORM)<1e-9&&STAIR.run>0,'the flights end at the landing')
})
