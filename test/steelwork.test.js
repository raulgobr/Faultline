import test from 'node:test'
import assert from 'node:assert/strict'
import {yard,stack,waterTower,vec} from '../tools/steel-yard.mjs'

const member=(s,id)=>s.list[0].ids.get(id)
const lowest=w=>w.hulls.reduce((y,h)=>Math.min(y,h.p.clone().applyQuaternion(w.q).add(w.p).y),Infinity)

test('a resting structure is solid, has no bodies and is found by a ray',async t=>{
  const {a,s,run}=await yard(t,[stack(0,0)])
  const bodies=a.physics.scene.bodies.len()
  run(.5)
  const hit=a.physics.ray(vec(-30,20,0),vec(1),60)
  assert.ok(hit.obj===member(s,'ring2'))
  assert.equal(a.physics.scene.bodies.len(),bodies)
  assert.equal(a.active.size,0)
  assert.equal(s.wrecks.size,0)
})

test('one leg of four may go, with the second the tank comes down on that side',async t=>{
  const {a,s,run}=await yard(t,[waterTower(0,0)])
  assert.ok(s.strike(member(s,'leg1'),500,vec(4,6,-4),vec(-1)))
  run(1)
  assert.ok(member(s,'tank').standing)
  s.strike(member(s,'leg3'),500,vec(4,6,4),vec(-1))
  assert.ok(!member(s,'tank').standing)
  const w=member(s,'tank').wreck
  assert.ok(w.body.isDynamic())
  run(5)
  const now=[...s.wrecks].reduce((x,y)=>x.mass>y.mass?x:y)
  assert.ok(now.p.x>1,'it fell to the side of the missing legs, x='+now.p.x)
  assert.ok(now.p.y<10,'it is down, y='+now.p.y)
  assert.ok(member(s,'leg0').standing)
  assert.ok(a.score.counts.structure===1)
})

test('a stack that is cut falls over in one piece towards the side of the hit',async t=>{
  const {a,s,run}=await yard(t,[stack(0,0)])
  s.strike(member(s,'ring1'),2000,vec(3,11,0),vec(-1))
  assert.equal(s.wrecks.size,1)
  const [w]=s.wrecks
  assert.equal(w.members.length,5)
  assert.ok(member(s,'ring0').standing)
  assert.ok(a.physics.ray(vec(-20,9.4,0),vec(1),40)?.obj?.standing,'a stump of the ring that was cut still stands')
  // Slowly at first.
  run(.5)
  assert.ok(w.q.angleTo(w.structure.q)<.12)
  run(2)
  assert.ok(w.members.length===5||w.p.y<22,'whole until it lands')
  run(6)
  const far=[...s.wrecks].map(b=>b.p.x)
  assert.ok(Math.max(...far)>18,'its head lies far out, '+far.map(x=>x.toFixed(1)))
  for(const b of s.wrecks)assert.ok(lowest(b)>-1&&b.p.y<12,'on the ground, y='+b.p.y)
})
