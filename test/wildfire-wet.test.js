import test from 'node:test'
import assert from 'node:assert/strict'
import {Country} from '../src/render/country.js'

// The dark ground where flying boats and hoses have been.
test('wet ground goes to the graphics card when it changes, and nothing before the first fire',()=>{
  const calls=[],gl=new Proxy({},{get:(_,name)=>/^[A-Z]/.test(name)?name:(...a)=>{calls.push([name,...a]);return {}}})
  const sent=name=>calls.filter(a=>a[0]===name),land={wide:301,deep:184},fire={land,wet:undefined,revision:0}
  const country=Object.assign(Object.create(Country.prototype),{ctx:{gl}})
  country.soak(null)
  country.soak(fire)
  assert.equal(calls.length,0)
  fire.wet=new Uint8Array(land.wide*land.deep)
  country.soak(fire)
  country.soak(fire)
  assert.ok(country.soaked)
  assert.equal(sent('texSubImage2D').length,0)
  fire.revision++
  country.soak(fire)
  country.soak(fire)
  assert.equal(sent('texSubImage2D').length,1)
  assert.ok(sent('texSubImage2D')[0].at(-1)===fire.wet)
})
