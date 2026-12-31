import test from 'node:test'
import assert from 'node:assert/strict'
import {buildUnit} from '../src/game/fleet.js'
import {HELI,LAMP,BEAM} from '../src/game/helicopter-shapes.js'
import {bakedShapes} from './helpers/models.js'

// Close up at most 80,000 triangles, beyond that at most 8,000.
const CLOSE=80000,BEYOND=8000
const shapes=bakedShapes()
const size=name=>shapes.get(name)?.length/3

test('every piece of the helicopter is baked with its close-up',()=>{
  for(const name of Object.keys(HELI))for(const each of [name,name+'+'])assert.ok(shapes.has(each),each)
})
test('the parts of the helicopter fill the boxes the modeller has used',()=>{
  const u=buildUnit('helicopter'),half=u.s.y*.5
  for(const a of new Set([...u.full,...u.distant])){
    if(!HELI[a.shape]||a.shape==='heliBlade')continue
    const [p,s]=HELI[a.shape]
    assert.ok(Math.abs(a.s.x-s[0])+Math.abs(a.s.y-s[1])+Math.abs(a.s.z-s[2])<1e-6,a.shape+' size')
    assert.ok(Math.abs(a.p.x-p[0])+Math.abs(a.p.y+half-p[1])+Math.abs(a.p.z-p[2])<1e-6,a.shape+' place')
  }
  assert.ok(u.full.length<30,u.full.length+' parts')
})
test('a helicopter stays within its triangles near and far',()=>{
  const u=buildUnit('helicopter')
  const sum=(list,end)=>list.reduce((n,a)=>n+(HELI[a.shape]?size(a.shape+end):0),0)
  const near=sum(u.full,'+')+size('heliGlass+'),far=sum(u.full,'')+size('heliGlass')
  assert.ok(near<=CLOSE,near+' close up')
  assert.ok(far<=BEYOND,far+' beyond')
  assert.ok(near>CLOSE/2,'enough of it to look at')
})
test('the crew leaves early, the blades stay one part each',()=>{
  const u=buildUnit('helicopter')
  assert.equal(u.blades.length,4)
  for(const pieces of u.blades)assert.equal(pieces.length,1)
  assert.ok(u.pilot.length>0)
  for(const {a} of u.pilot)assert.ok(u.full.includes(a)&&!u.distant.includes(a))
  for(const pieces of u.blades)assert.ok(u.plain.includes(pieces[0]),'the simple renderer turns the same blades')
})
test('the beam starts just in front of the lamp',()=>{
  const lamp=buildUnit('helicopter').full.find(a=>a.shape==='drum'&&Math.abs(a.p.x-LAMP.p[0])<.01)
  assert.ok(lamp)
  assert.ok(BEAM[2]<lamp.p.z&&BEAM[2]>lamp.p.z-.3)
  assert.ok(Math.abs(BEAM[1]-lamp.p.y)<.01)
})
