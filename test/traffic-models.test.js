import {test} from 'node:test'
import assert from 'node:assert/strict'
import {MAT,UP,vec} from '../src/game/common.js'
import {traffic,updateCar,crumple,detachPanels} from '../src/game/traffic.js'

const cars=traffic()
function take(kind,moving=true){
  const i=cars.findIndex(c=>c.kind===kind&&!!c.speed===moving)
  assert.ok(i>=0)
  const car=cars.splice(i,1)[0]
  car.body={}
  car.q.identity()
  return car
}
const view=(c,d)=>updateCar(c,c.p.clone().add(vec(d)),1/60)

test('Road traffic retains its own glazing, paint and working lamps without fitting unseen interiors',()=>{
  for(const kind of ['car','suv','cab','tanker']){
    const c=take(kind)
    c.velocity=0
    view(c,145)
    assert.ok(!c.trimParts&&!c.inside&&!c.spokes.length)
    assert.ok(c.outline.length<=4&&c.roadParts.length<=18)
    assert.ok(c.outline.some(a=>a.mat===MAT.GLASS)&&c.outline.some(a=>a.color===c.paint))
    assert.ok(c.roadParts.every(a=>c.bodyParts.includes(a)))
    assert.ok(c.outline.every(a=>c.roadParts.includes(a)))
    assert.ok(c.lights.every(a=>c.roadParts.includes(a)&&a.color===0xff4924))
    if(kind==='cab')assert.ok(c.outline.some(a=>a.mat===MAT.GLOW))
    if(kind==='tanker')assert.ok(c.outline.some(a=>a.shape==='drum'))
    c.velocity=c.speed
    view(c,80)
    assert.ok(c.lights.every(a=>a.color===0xcb2812))
    view(c,10)
    assert.ok(c.parts===c.full&&c.parts.length>120)
    if(kind!=='tanker'){
      const windows=c.parts.find(a=>a.cabin)
      assert.ok(c.cabin.every(a=>a.cabin===windows.cabin))
      assert.ok(c.cabin.some(a=>a.shape==='face'))
      assert.ok(c.parts.some(a=>a.mat===MAT.SIGN&&a.param===36+c.serial%12))
    }
  }
  const parked=take('suv',false)
  view(parked,8)
  assert.ok(!parked.cabin.some(a=>a.shape==='face'))
})

test('Fine trim releases beyond the second band and fits a moving axle at its current steering lock',()=>{
  const c=take('cab')
  const wheel=c.steering[0],tyre=wheel.parts[0]
  c.turn={travel:2,radius:7,left:true}
  for(let i=0;i<20;i++)view(c,150)
  assert.ok(wheel.angle>.25&&!c.trimParts)
  const expected=tyre.q.clone()
  for(let pass=0;pass<2;pass++){
    view(c,16)
    const spoke=wheel.parts.find(a=>a.shape==='box')
    assert.ok(c.spokes.length===20&&c.parts.includes(spoke))
    assert.ok(tyre.q.angleTo(expected)<1e-6)
    const axle=UP.clone().applyQuaternion(tyre.q)
    assert.ok(Math.abs(vec(1).applyQuaternion(spoke.q).dot(axle))>.9999)
    const trim=c.full,inside=c.cabin
    view(c,73)
    assert.ok(c.parts===c.bodyParts&&c.trimParts===trim&&c.inside===inside)
    view(c,130)
    assert.ok(!c.inside&&!c.trimParts&&!c.spokes.length)
    assert.ok(wheel.parts[0]===tyre&&!wheel.parts.includes(spoke)&&!wheel.joints.some(j=>j.a===spoke))
  }
})

test('A remote first impact and panel detachment remain unique after a return from long range',()=>{
  const c=take('car'),other=take('car')
  const neighbor=other.full.find(a=>a.shape==='bonnet')
  const original=neighbor.p.clone(),rail=other.hulls[0].s.clone()
  assert.ok(!c.trimParts)
  crumple(c,c.p.clone().add(vec(.27,-.11,-2.27)),vec(0,0,1),.6)
  const hood=c.full.find(a=>a.shape==='bonnet')
  assert.ok(hood.p.distanceTo(original)>.05)
  assert.ok(neighbor.p.distanceTo(original)===0&&other.hulls[0].s.distanceTo(rail)===0)
  view(c,150)
  view(c,5)
  assert.ok(c.parts.includes(hood)&&!other.parts.includes(hood))
  assert.ok(c.roadParts.every(a=>c.parts.includes(a)))
  assert.ok(detachPanels(c).includes(hood))
  view(c,190)
  view(c,9)
  assert.ok(!c.parts.some(a=>a.loose)&&other.full.includes(neighbor))
  assert.ok(c.spokes[0].q!==other.spokes[0].q)
})
