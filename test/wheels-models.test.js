import {test} from 'node:test'
import assert from 'node:assert/strict'
import {MAT,vec} from '../src/game/common.js'
import {geometry} from '../src/game/geometry.js'
import {rimsOf,wheelParts} from '../src/game/automotive-wheels.js'
import {panel,styleOf} from '../src/game/automotive-parts.js'
import {buildUnit,updateUnit} from '../src/game/fleet.js'
import {traffic,updateCar} from '../src/game/traffic.js'
import {bakedShapes} from './helpers/models.js'

const plain=geometry(),baked=bakedShapes()
const triangles=name=>baked.get(name).length/3
const wheelOf=list=>list.filter(a=>a.rolling||a.mat===MAT.TIRE)

test('every wheel has a plain shape and a close-up within its budget',()=>{
  const sizes=[[.335,.215,{}],[.51,.27,{face:'steel',rim:.6}],[.578,.414,{face:'steel',rim:.6}],[.345,.22,{face:'steel',rim:.62}]]
  const faces=Object.values(rimsOf).flat().map(([face])=>[.335,.215,{face}])
  for(const [r,width,look] of [...sizes,...faces])for(const x of [-1,1])for(const z of [-2,2]){
    const {tyre,barrel,disc}=wheelParts(x,r,z,r,width,look),names=[tyre,barrel,disc].map(a=>a.shape)
    for(const name of names){
      assert.ok(plain[name]?.length,name+' has no plain shape')
      assert.ok(baked.has(name+'+'),name+' has no close-up')
      assert.ok(baked.get(name+'+').range<=(r>.45?1.9:.75),name+' reaches far out of its box')
    }
    const sum=names.reduce((n,name)=>n+triangles(name+'+'),0)
    assert.ok(sum>3000&&sum<(r>.45?6500:5600),names+' '+sum)
  }
})

test('cars of one kind stand on different rims, all four of a car on the same',()=>{
  for(const [kind,rims] of Object.entries(rimsOf)){
    const discs=styleOf(kind).trim.filter(a=>a.spoke),seen=new Set()
    assert.equal(discs.length,4)
    for(const {modelId} of traffic().filter(c=>c.kind===kind)){
      const four=discs.map(a=>panel(a,0,modelId))
      seen.add(four[0].shape.slice(0,-1)+four[0].color)
      assert.equal(new Set(four.map(a=>a.shape.slice(0,-1)+a.color)).size,1)
      assert.ok(four.every((a,i)=>a.shape.endsWith(discs[i].p.x>0?'R':'L')))
    }
    assert.equal(seen.size,rims.length,kind+' '+[...seen])
  }
})

test('the tread turns with the spokes, and the barrel with the brakes does not',()=>{
  const car=traffic().find(c=>c.kind==='car'&&c.speed)
  car.body={}
  car.velocity=5
  const view=()=>updateCar(car,car.p.clone().add(vec(3)),1/60)
  view()
  const [tyre,barrel,face]=['tyre','rim'].map(s=>car.parts.find(a=>a.shape===s)).concat(car.parts.find(a=>a.spoke))
  const before=[tyre,barrel,face].map(a=>a.q.clone())
  view()
  const turned=[tyre,barrel,face].map((a,i)=>a.q.angleTo(before[i])),angle=5/60/car.roll
  assert.ok(Math.abs(turned[0]-angle)<1e-6&&turned[1]===0&&Math.abs(turned[2]-angle)<1e-6,turned.join())
  const u=buildUnit('engine')
  u.speed=6
  const rear=u.full.filter(a=>a.mat===MAT.TIRE&&a.p.z>1),was=rear.map(a=>a.q.clone())
  updateUnit(u,1/60,0,null)
  assert.ok(rear.length>1&&rear.every((a,i)=>a.q.angleTo(was[i])>.1),'the rear tyres of a unit turn as well')
  assert.ok(wheelOf(u.full).length)
})
