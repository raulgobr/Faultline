import {test} from 'node:test'
import assert from 'node:assert/strict'
import {vec} from '../src/game/common.js'
import {BEAM,BEAMS,LightList} from '../src/game/effects-lights.js'
import {Lights} from '../src/render/lights.js'

const context=()=>({lightBuffer:{},upload(){}})
const down=vec(0,-1,0)
const patrol=(kind='patrol')=>({kind,hp:10,p:vec(0,.8,0),s:vec(2,1.5,5)})
const gather=(lit,units=[],time=0)=>{
  const lights=new Lights(context()),lightCount=lit.finish()
  lights.gather({lit,lights:lit.lights,lightCount,flashes:lit.flashes},{time,response:{units}},false)
  return lights
}
const list=(night=1)=>{const l=new LightList();l.begin(vec(0,2,0),night);return l}

test('Beams follow the bulbs in the block of lights and keep their direction',()=>{
  const lit=list()
  lit.add(vec(0,3,-5),40,[1,.5,.2],1)
  lit.beam(vec(1,30,2),down,900,[1,1,1],.99,120,.002)
  const lights=gather(lit)
  assert.deepEqual([...lights.info],[2,0,1,1])
  assert.ok(lights.beam[3]<-1,'a bulb shines all around')
  assert.deepEqual([...lights.beam.subarray(4,8)].map(v=>+v.toFixed(3)),[0,-1,0,.99])
  assert.deepEqual([...lights.place.subarray(4,8)],[1,30,2,120])
  assert.ok(Math.abs(lights.power[7]-.002)<1e-6,'how far the air shows it')
})
test('Many lights at once leave the beams their places, and a beam never owns the shadow map',()=>{
  const lit=list()
  for(let i=0;i<60;i++)lit.add(vec(i*.3,2,-4),30+i,[1,1,1],0)
  for(let i=0;i<BEAMS+5;i++)lit.beam(vec(i,20,0),down,500,[1,1,1],.98,80)
  const {info,beam}=gather(lit)
  assert.equal(lit.beamCount,BEAMS)
  assert.equal(info[0],32)
  assert.equal(info[2],32-BEAMS)
  for(let i=0;i<32;i++)assert.equal(beam[i*4+3]<-1,i<info[2])
  assert.equal(lit.beams.length,BEAM*BEAMS)
})
test('Without beams the list of lights is what it always was',()=>{
  const lit=list(0)
  for(let i=0;i<60;i++)lit.add(vec(i*.3,2,-4),30+i,[1,1,1],0)
  assert.deepEqual([...gather(lit).info],[32,0,32,0])
})
test('A flash reaches further at night than by day',()=>{
  const reach=night=>{
    const lit=list(night)
    lit.add(vec(0,3,-5),40,[1,.5,.2],1)
    lit.finish()
    return lit.lights[3]
  }
  assert.ok(reach(0)<35&&reach(1)>2.5*reach(0)&&reach(1)<=220)
})
test('An ambulance flashes after dark only, a patrol car always',()=>{
  const shine=(kind,night)=>gather(list(night),[patrol(kind)]).info[0]
  assert.equal(shine('patrol',0),1)
  assert.equal(shine('patrol',1),1)
  assert.equal(shine('ambulance',0),0)
  assert.equal(shine('ambulance',1),1)
})
