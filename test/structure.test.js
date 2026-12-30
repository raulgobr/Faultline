import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Arena } from '../src/game/arena.js'
import { Physics,stepSize } from '../src/game/physics.js'
import { makeTower } from '../src/game/district.js'
import { H,rot,seeded,vec } from '../src/game/common.js'
import {
  breakTile,detachUnsupported,weakestJoint,shear,topple,fallImpact,braceImpact,pointVelocity,fragments
} from '../src/game/structure.js'

await Physics.ready()

function block(x=0,n=5,levels=18) {
  return makeTower(x,0,n,n,levels,1,seeded(10),12)
}

function cantilever(floor) {
  const b = block()
  const row = b.rows[floor]
  for (const tile of row.tiles) if (tile.i>2) breakTile(row,tile)
  return b
}

function fallToContact(b,other) {
  const s = shear(b,weakestJoint(b),vec(b.w/2,30,0))
  const speed = s.spin
  for (let i=0;i<420;i++) {
    topple(s,stepSize)
    assert.ok(Number.isFinite(s.p.y+s.velocity.y+s.angle))
    // The entire stump here is intact. No moving corner may enter it.
    for (const x of [-.5,.5]) for (const z of [-.5,.5]) {
      const corner = vec(x*s.s.x,-.5*s.s.y,z*s.s.z).applyQuaternion(s.q).add(s.p)
      if (Math.abs(corner.x)<b.w*.5 && Math.abs(corner.z)<b.d*.5) {
        assert.ok(corner.y>=b.top-1e-5)
      }
    }
    const contact = fallImpact(s,[b,other])
    if (contact) {
      assert.ok(contact.other===other)
      assert.ok(s.spin>speed)
      return {s,contact}
    }
  }
  assert.fail('The section never contacted its neighbor')
}

test('disconnected bays fall, but a severed stack is retained for progressive collapse',()=>{
  const b = block()
  const roof = b.rows.at(-1), under = b.rows.at(-2), broken = []
  const cut = (row,i,j)=>{
    const tile = row.tiles[i*b.nz+j]
    if (breakTile(row,tile)) broken.push(tile)
  }
  cut(under,2,2)
  cut(roof,1,2)
  cut(roof,2,1)
  cut(roof,2,3)
  detachUnsupported(b,broken)
  assert.ok(roof.tiles[12].alive,'the slab still has one attachment')
  cut(roof,3,2)
  detachUnsupported(b,broken)
  assert.equal(roof.tiles[12].alive,false)
  assert.equal(broken.length,6)
  const seam = b.rows[3]
  for (const t of seam.tiles) cut(seam,t.i,t.j)
  detachUnsupported(b,broken)
  const joint = weakestJoint(b)
  assert.ok(joint.row===seam)
  assert.equal(b.rows[4].scar,0)
  const s = shear(b,joint,vec(0,14,0))
  assert.equal(s.layers.length,14)
  assert.ok(s.pancake)
  assert.equal(b.top,b.base+H*3)
  topple(s,stepSize)
  assert.ok(Math.abs(s.velocity.y+9.81*stepSize)<1e-6)
})

test('the same eccentric loss buckles loaded columns before unloaded ones',()=>{
  const low = weakestJoint(cantilever(2))
  const high = weakestJoint(cantilever(10))
  assert.equal(weakestJoint(cantilever(17)),null)
  assert.ok(low.dir.x>.95)
  assert.ok(low.failure>high.failure)
  assert.ok(low.delay<high.delay)
  assert.ok(low.delay>0)
})

test('a bridge needs both bearing surfaces and stays still until one is destroyed',()=>{
  for (const removeFoot of [false,true]) {
    const b = cantilever(10), other = block(56,6,25)
    const {s,contact} = fallToContact(b,other)
    const chips = braceImpact(s,contact)
    assert.ok(chips.length>0)
    assert.ok(s.hanging.other===other)
    assert.equal(s.velocity.lengthSq(),0)
    const p = s.p.clone(), q = s.q.clone()
    for (let i=0;i<120;i++) topple(s,stepSize)
    assert.ok(s.p.equals(p) && s.q.equals(q))
    for (const {row,tile} of (removeFoot?s.foot:s.hanging).anchors) breakTile(row,tile)
    topple(s,stepSize)
    assert.ok(s.hanging===null)
    assert.ok(!s.q.equals(q))
  }
})

test('a heavy strike breaks into independently rotating sections with roof equipment',()=>{
  const b = cantilever(2), other = block(56,6,25)
  const {s,contact} = fallToContact(b,other)
  assert.ok(pointVelocity(s,contact.at).length()>10)
  assert.equal(braceImpact(s,contact),undefined)
  const pieces = fragments(s)
  assert.ok(pieces.length>=8 && pieces.length<=20)
  const base = pieces[0], top = pieces.at(-1)
  assert.ok(pointVelocity(s,top.p).distanceTo(pointVelocity(s,base.p))>5)
  const count = s.layers.reduce((n,row)=>n+row.tiles.reduce((n,t)=>n+(t.alive?t.parts.length+1:0),0),0)
  assert.equal(pieces.reduce((n,o)=>n+o.parts.length,0),count+s.crown.length)
})

function opening(t,height) {
  const events = []
  const a = new Arena('free',(kind,p,size)=>events.push({kind,p,size}))
  t.after(()=>a.dispose())
  const origin = vec(3,height,96), dir = vec(0,0,-1).applyQuaternion(rot(-.28,-.335))
  const run = (steps,fire=false,weapon=0)=>{
    for (let i=0;i<steps;i++) a.step(stepSize,{origin,dir,weapon,fire})
  }
  const b = a.physics.ray(origin,dir).obj
  run(36,true)
  run(60)
  const s = a.falling.find(o=>o.tower===b)
  assert.ok(s)
  assert.ok(events.some(e=>e.kind==='creak'))
  return {a,events,run,s,origin,dir}
}

test('two opening bolts create a shootable bridge, and destroying the support releases it',t=>{
  const {a,s,run,origin,dir} = opening(t,66)
  run(198)
  const contact = s.hanging
  assert.ok(contact)
  assert.ok(contact.other.rows.some(r=>r.scar))
  dir.copy(s.p).sub(origin).normalize()
  const before = a.physics.ray(origin,dir)
  assert.ok(before.obj===s)
  const live = ()=>s.layers.reduce((n,r)=>n+r.tiles.length-r.scar,0)
  const initial = live()
  run(1,true,1)
  run(2)
  assert.ok(live()<initial)
  const after = a.physics.ray(origin,dir)
  assert.ok(!after || after.dist>before.dist+1)
  assert.ok(s.hanging===contact)
  a.blast(contact.at,9.65,contact.normal.clone().negate())
  run(1)
  assert.ok(s.hanging===null)
  run(80)
  assert.ok(!a.falling.includes(s))
  assert.ok(s.body===null)
  assert.equal(a.physics.targets.size+1,a.physics.scene.colliders.len())
})

test('the lower opening shot transfers impact damage and momentum into the next tower',t=>{
  const {a,s,events,run} = opening(t,54)
  const neighbor = a.city.towers.find(b=>b.x===-28 && b.z===28)
  assert.ok(neighbor.rows.every(row=>!row.scar))
  let frames = 0
  while (a.falling.includes(s) && ++frames<270) run(1)
  assert.ok(!a.falling.includes(s))
  assert.ok(neighbor.rows.reduce((n,row)=>n+row.scar,0)>10)
  assert.ok(events.some(e=>e.kind==='impact' && e.size>12))
  assert.ok(a.objects.some(o=>o.kind==='section' && o.body.isDynamic() && o.body.linvel().x<0))
  assert.equal(a.physics.targets.size+1,a.physics.scene.colliders.len())
})
