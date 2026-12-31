import assert from 'node:assert/strict'
import test from 'node:test'
import {district} from '../src/game/district.js'
import {LampField} from '../src/render/lamp-field.js'
import {RenderContext} from '../src/render/gl.js'
import {fakeGL} from './helpers/webgl.js'

// The lights in the ground of the airfield, as the renderer sees them at night.
test('the lights of the runway shine in their colours, light nothing else, and go out in a crater or without mains',()=>{
  const {beacons}=district({areas:['airport']}),holes=new Set(),mains={on:true,version:0,lit:()=>mains.on}
  assert.ok(beacons.length>=100&&beacons.length<=220,beacons.length+' lights')
  assert.ok([-280,280].every(x=>beacons.some(({p})=>Math.abs(p.x-x)<4&&Math.abs(p.z-740)<30)),'an end of the runway is dark')
  const field=new LampField(new RenderContext(fakeGL()))
  const frame={arena:{city:{props:[],beacons},lamps:[],streetHeight:p=>holes.has(p)?-1.2:0},look:{night:1},power:mains}
  const run=()=>{for(let i=0;i<30;i++)field.update(frame)
    return beacons.map((_,i)=>field.list[i*4+3])}
  assert.deepEqual(run(),beacons.map(b=>b.tone))
  assert.deepEqual([...new Set(run())].sort(),[3,4,5,6,7],'white, amber, green, blue and red')
  assert.ok(field.table.every(a=>a===0),'they cost light in every cell around them')
  holes.add(beacons[5].p)
  assert.equal(run()[5],0,'one hangs over a crater')
  mains.on=false
  mains.version++
  assert.ok(run().every(a=>a===0),'the runway shines without the power station')
})
