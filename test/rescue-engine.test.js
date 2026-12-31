import test from 'node:test'
import assert from 'node:assert/strict'
import {MAT,vec} from '../src/game/common.js'
import {buildUnit,updateUnit} from '../src/game/fleet.js'
import {ENGINE} from '../src/game/fleet-engine.js'
import {bakedShapes} from './helpers/models.js'

const baked=bakedShapes(),triangles=name=>(baked.get(name)?.length??0)/3
const own=u=>u.full.filter(a=>a.shape.startsWith('engine'))

test('the fire engine is a few rich models, and each has the box that the game scales it by',()=>{
  const u=buildUnit('engine'),parts=own(u)
  assert.equal(new Set(parts.map(a=>a.shape)).size,Object.keys(ENGINE).length)
  assert.ok(u.full.length<40,'parts '+u.full.length)
  for(const [name,[,s]] of Object.entries(ENGINE))for(const level of name==='engineGlass'?['']:['','+']){
    const shape=baked.get(name+level)
    assert.ok(shape,name+level+' is not in the file')
    assert.ok(shape.size.every((x,k)=>Math.abs(x-s[k])<.001),name+level+' was baked for another box')
  }
})
test('the fire engine keeps to its budget of triangles, near and far',()=>{
  const names=Object.keys(ENGINE),sum=level=>names.reduce((n,name)=>n+triangles(name+level),0)
  assert.ok(sum('+')<78000,'close up '+sum('+'))
  assert.ok(sum('')<14500,'beyond '+sum(''))
})
test('red lamps take turns, and none of them shines on a wreck',()=>{
  const u=buildUnit('engine'),lit=()=>u.strobes.map(({a})=>a.mat===MAT.GLOW),seen=new Set()
  u.hp=1
  for(let i=0;i<40;i++){
    updateUnit(u,1/60,i/60)
    const [left,right]=lit()
    assert.ok(!(left&&right),'both sides at once')
    seen.add(left?'left':right?'right':'none')
  }
  assert.deepEqual([...seen].sort(),['left','none','right'])
  u.hp=0
  for(let i=0;i<20;i++){updateUnit(u,1/60,i/30);assert.ok(lit().every(on=>!on))}
})
test('the tail lamps can be told from the flashers, for braking',()=>{
  const u=buildUnit('engine'),stop=u.full.filter(a=>a.mat===MAT.GLOW&&a.p.z>u.s.z*.42&&!u.strobes.some(s=>s.a===a)&&(a.color>>16&255)>2*(a.color>>8&255))
  assert.deepEqual(stop.map(a=>a.shape),['engineStops'])
})
test('the ladder rises on its turntable and the monitor goes with it',()=>{
  const u=buildUnit('engine'),at=name=>u.full.find(a=>a.shape===name).p.clone()
  u.hp=1
  const ladder=at('engineLadder'),tip=at('engineMonitor'),body=at('engineBody')
  for(let i=0;i<120;i++)updateUnit(u,1/30,i/30,vec(0,.8,-1).normalize())
  assert.ok(u.ladderPitch>.3)
  assert.ok(at('engineLadder').y>ladder.y+.8&&at('engineMonitor').y>tip.y+2)
  assert.ok(at('engineBody').distanceTo(body)<1e-9)
})
