import {test} from 'node:test'
import assert from 'node:assert/strict'
import {vec,quat} from '../src/game/common.js'
import {district} from '../src/game/district.js'
import {members,viaduct,BLOCK} from '../src/game/viaduct.js'
import {LENGTH,LOOP,PORTALS,SPANS,STATIONS,RAIL,UNDERSIDE,along,ahead,onLoop} from '../src/game/viaduct-route.js'
import {CROSS,ROAD} from '../src/game/world.js'

const {city,open}=(()=>{
  const open=district(),city=district({areas:['rail']})
  return {city,open}
})()
const steel=members()
// The eight corners of a box.
const corners=h=>[-1,1].flatMap(x=>[-1,1].flatMap(y=>[-1,1].map(z=>
  vec(h.s.x*x/2,h.s.y*y/2,h.s.z*z/2).applyQuaternion(h.q).add(h.p))))

test('the line is a closed loop without a kink',()=>{
  const a={},b={}
  for(let s=0;s<LENGTH;s+=.5){
    along(s,a);along(s+.5,b)
    const step=Math.hypot(b.x-a.x,b.z-a.z)
    assert.ok(Math.abs(step-.5)<.004,`a step of ${step} m at ${s}`)
    assert.ok(a.dx*b.dx+a.dz*b.dz>.999,`a kink at ${s}`)
  }
  along(0,a);along(LENGTH-1e-6,b)
  assert.ok(Math.hypot(a.x-b.x,a.z-b.z)<.001)
  assert.ok(Math.abs(ahead(LENGTH-5,3)-8)<1e-9&&Math.abs(onLoop(-2)-LENGTH+2)<1e-9)
  assert.ok(Math.abs(SPANS.reduce((sum,a)=>sum+a.length,0)-LENGTH)<1e-6)
})
