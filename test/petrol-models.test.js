import test from 'node:test'
import assert from 'node:assert/strict'
import {buildStation} from '../src/game/petrol-model.js'
import {PETROL} from '../src/game/petrol-shapes.js'
import {CORNER,openModels} from '../src/game/model-file.js'
import {bakedFile} from './helpers/models.js'

const stations=[['tide','block'],['kitti','block'],['red','strip']].map(([look,layout],i)=>buildStation({look,layout,seed:i+1}))
const all=stations.flatMap(s=>[...s.pieces.flatMap(o=>[...o.parts,...o.streetDetail]),...s.ground])
const set=await openModels(new Uint8Array(bakedFile('petrol'))),shapes=new Map(set.shapes.map(s=>[s.name,s]))

test('every model of a station is baked into the box that its part has',()=>{
  const used=new Set(all.map(a=>a.shape).filter(name=>name.startsWith('petrol')))
  assert.deepEqual([...used].sort(),Object.keys(PETROL).sort())
  for(const [name,[,size]] of Object.entries(PETROL)){
    assert.deepEqual(shapes.get(name)?.size,size,name)
    if(shapes.has(name+'+'))assert.deepEqual(shapes.get(name+'+').size,size,name+'+')
  }
})
test('close-ups are rich, everything beyond them stays light',()=>{
  const triangles=name=>(shapes.get(name)?.length??0)/3
  for(const [name,least] of [['petrolPump+',12000],['petrolColumn+',4000],['petrolDoor+',2500],['petrolWindow+',1500],['petrolBoard+',2500]]){
    assert.ok(triangles(name)>=least&&triangles(name)<=60000,`${name}: ${triangles(name)}`)
  }
  let far=0
  for(const s of stations[0].pieces)for(const a of s.parts)far+=triangles(a.shape)
  assert.ok(far<90000,`${far} triangles for a station from afar`)
  assert.ok(stations[0].ground.reduce((n,a)=>n+triangles(a.shape),0)<16000)
})
test('no corner has a broken place or normal',()=>{
  const v=new DataView(set.corners.buffer,set.corners.byteOffset,set.corners.byteLength),ten=(x,at)=>(x<<22-at>>22)/511
  for(const s of set.shapes)for(let i=0;i<s.count;i+=7){
    const n=v.getInt32((s.at+i)*CORNER+8,true)
    assert.ok(Math.abs(Math.hypot(ten(n,0),ten(n,10),ten(n,20))-1)<.02,s.name)
  }
  // Nothing hangs far out of its piece: hoses and handles do, walls do not.
  for(const s of set.shapes)assert.ok(s.range<24,`${s.name} reaches ${s.range}`)
})
test('a station is drawn from few parts',()=>{
  for(const s of stations)assert.ok(s.pieces.reduce((n,o)=>n+o.parts.length+o.streetDetail.length,0)<300)
})
