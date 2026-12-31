import test from 'node:test'
import assert from 'node:assert/strict'
import {bossRun,vec} from './helpers/boss.js'
import {bakedShapes} from './helpers/models.js'
import {BOXES,BURNT,WORN} from '../src/game/boss-mesh.js'
import {MAT} from '../src/game/common.js'

const shapes=[...bakedShapes().values()].filter(s=>s.set==='boss')
const names=new Set(shapes.map(s=>s.name))
// A machine shows two wings, two chin guns and four legs.
const times=name=>/^go(Thigh|Shin|Foot|Cylinder|Piston)/.test(name)?4:/^go(Wing|Chin|GrilleHeat)/.test(name)?2:1

test('every mesh of the machine is in its baked file',()=>{
  assert.ok(names.size)
  for(const name of Object.keys(BOXES))assert.ok(names.has(name),name)
  for(const name of names)assert.ok(BOXES[name.replace('+','')],name)
})

test('it stays within its triangles, far away and close by',()=>{
  let far=0,close=0
  for(const shape of shapes){
    const {name,length}=shape
    if(name.endsWith('+'))continue
    far+=length/3*times(name)
    close+=(shapes.find(s=>s.name===name+'+')??shape).length/3*times(name)
  }
  assert.ok(far>5000&&far<=20000,'far '+far)
  assert.ok(close>90000&&close<=150000,'close '+close)
})

test('its parts are few and keep to the boxes of their meshes',t=>{
  const run=bossRun(t)
  run.ashore(0,62)
  const parts=run.boss.model.bodies.flatMap(o=>o.parts)
  assert.ok(parts.length<=75,'parts '+parts.length)
  for(const a of parts){
    if(!BOXES[a.shape]||/Cylinder|Piston/.test(a.shape))continue
    assert.ok(a.s.distanceTo(vec(...BOXES[a.shape].s))<1e-6,a.shape)
  }
})

test('the paint of a burnt machine is burnt once',t=>{
  const run=bossRun(t),{boss,arena}=run
  run.ashore(0,62)
  const painted=boss.model.bodies.flatMap(o=>o.parts).filter(a=>a.mat===MAT.METAL)
  const before=painted.map(a=>a.param)
  assert.ok(before.every(p=>p<=WORN.BODY&&p>WORN.BODY-BURNT))
  boss.hp=1
  arena.response.damage(boss.model.hull,boss.model.hull.p.clone(),200,vec(0,0,1))
  assert.ok(run.until(()=>run.heard('bossFall').some(e=>e.size===3),40),'it never blew up')
  painted.forEach((a,i)=>assert.ok(a.param===before[i]||a.param===before[i]-BURNT,a.shape))
  assert.ok(painted.some((a,i)=>a.param===before[i]-BURNT))
})
