import assert from 'node:assert/strict'
import test from 'node:test'
import {district} from '../src/game/district.js'
import {geometry} from '../src/game/geometry.js'
import {BAKED,airportPieces} from '../src/game/areas/airport-mesh.js'
import {CORNER,openModels} from '../src/game/model-file.js'
import {bakedFile,bakedShapes} from './helpers/models.js'

// The baked models of Breakwater Field and the things that are put together from them.
const baked=bakedShapes(),plain=geometry(),city=district({areas:['airport']})
const triangles=(name,near)=>{
  const model=near&&baked.get(name+'+')||baked.get(name),mesh=plain[name]
  return model?model.length/3:mesh?.triangles??(mesh?.length??288)/24
}
const cost=(o,near)=>o.members.flatMap(m=>m.parts).reduce((n,a)=>n+triangles(a.shape??'box',near),0)
const named=name=>city.structures.filter(o=>o.craft===name||o.name===name)

test('every shape that only exists baked is in the file',()=>{
  for(const name of Object.keys(BAKED))assert.equal(baked.get(name)?.set,'airport',name)
})
test('all parts of the airport name a known shape',()=>{
  const unknown=new Set()
  for(const o of city.structures)for(const m of o.members)for(const a of m.parts)
    if(a.shape&&!plain[a.shape]&&!baked.has(a.shape))unknown.add(a.shape)
  assert.deepEqual([...unknown],[])
})
test('normals have length one and corners stay close to the box of their part',async()=>{
  const {shapes,corners}=await openModels(bakedFile('airport')),view=new DataView(corners.buffer,corners.byteOffset,corners.byteLength)
  for(const s of shapes){
    let worst=0
    for(let i=0;i<s.count;i++){
      const n=view.getInt32((s.at+i)*CORNER+8,true),l=Math.hypot((n<<22>>22)/511,(n<<12>>22)/511,(n<<2>>22)/511)
      worst=Math.max(worst,Math.abs(l-1))
    }
    assert.ok(worst<.02,s.name+' has a crooked normal')
    assert.ok(s.range<=8,s.name+' reaches '+s.range)
  }
})
test('aircraft and hangars keep to their triangles, near and far',()=>{
  const limits={airliner:[88e3,17e3],freighter:[95e3,24e3],kite:[31e3,8e3],'HANGAR 1':[140e3,27e3],'FLYING CLUB':[125e3,27e3]}
  for(const [name,[near,far]] of Object.entries(limits)){
    const list=named(name)
    assert.ok(list.length,name)
    for(const o of list){
      assert.ok(cost(o,true)<=near,`${name} near ${cost(o,true)}`)
      assert.ok(cost(o,false)<=far,`${name} far ${cost(o,false)}`)
    }
  }
})
test('a model fills the box that its part is given',()=>{
  const pieces=airportPieces()
  for(const [name,[x,y,z,w,h,d]] of Object.entries(BAKED)){
    const {p,s}=pieces[name].box
    assert.deepEqual([p.x,p.y,p.z,s.x,s.y,s.z],[x,y,z,w,h,d],name)
  }
})
