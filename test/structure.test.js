import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Arena } from '../src/game/arena.js'
import { Physics,stepSize } from '../src/game/physics.js'
import { makeTower } from '../src/game/district.js'
import { H,rot,seeded,vec } from '../src/game/common.js'
import {breakTile,detachUnsupported,weakestJoint,shear,pointVelocity,fragments} from '../src/game/structure.js'
import {advanceBlocks} from '../src/game/crush-front.js'
import {frameOf} from '../src/game/block.js'
import {launch} from '../src/game/collapse.js'
import {Score} from '../src/game/score.js'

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
  assert.equal(b.top,b.base+H*3)
  assert.equal(advanceBlocks([s],{towers:[b],crest:1,level:()=>0},stepSize).length,0)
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

// Just enough of an arena to let one severed block fall on one stump.
function site(t,b){
  const events=[]
  const a=Object.assign(Object.create(Arena.prototype),{
    city:{towers:[b]},physics:new Physics(),score:new Score(),objects:[],active:new Set(),rubble:new Set(),
    changed:new Set(),ruins:[],ruinOwners:new Set(),settling:new Set(),falling:[],bridges:[],revision:0,ruinRevision:0,
    emit(kind,p,size,dir,obj){events.push({kind,p,size,dir,obj})},random:seeded(445),time:1
  })
  t.after(()=>a.physics.dispose())
  a.physics.rebuild(b)
  const run=n=>{for(let i=0;i<n;i++){a.time+=stepSize;a.advanceFalls(stepSize)}}
  return {a,events,run}
}

test('a block comes to rest on columns that can carry it and falls again once they are shot away',t=>{
  const b=block(0,5,12),{a,run}=site(t,b)
  for(const tile of b.rows[8].tiles)breakTile(b.rows[8],tile)
  const s=shear(b,weakestJoint(b),vec(20,30,0))
  s.p.y-=H-.04
  s.frame=frameOf(s)
  launch(a,s)
  run(90)
  assert.ok(s.hanging?.rest&&s.hanging.supports.length>12)
  assert.equal(s.velocity.lengthSq(),0)
  const p=s.p.clone(),q=s.q.clone()
  run(120)
  assert.ok(s.p.equals(p)&&s.q.equals(q)&&s.bays===75)
  for(const tile of b.rows.at(-1).tiles)if(tile.i>1)breakTile(b.rows.at(-1),tile)
  run(12)
  assert.ok(!s.hanging&&s.velocity.y<0&&!s.q.equals(q))
})

test('the storeys under a falling block are crushed one after the other, and the front tells about each',t=>{
  const b=block(0,5,16),{a,events,run}=site(t,b)
  // Only the corners and the middle are left, so the block goes straight down.
  const row=b.rows[8],left=tile=>tile.i%4===0&&tile.j%4===0||tile.i===2&&tile.j===2
  for(const tile of row.tiles)if(!left(tile))breakTile(row,tile)
  b.failure={joint:weakestJoint(b),source:vec(20,34,0),at:0}
  const heights=[],speeds=[]
  let falling=0
  for(let i=0;i<150;i++){
    run(1)
    falling=Math.max(falling,a.falling.length)
    heights.push(b.rows.length)
    speeds.push(Math.min(0,...a.falling.map(s=>s.velocity.y)))
  }
  assert.ok(falling>0)
  // It starts slowly on the buckling storey and never gains more than gravity.
  assert.ok(speeds[20]> -3&&Math.min(...speeds)< -9)
  for(let i=1;i<speeds.length;i++)assert.ok(speeds[i-1]-speeds[i]<9.82*stepSize+.35)
  for(let i=1;i<heights.length;i++)assert.ok(heights[i-1]-heights[i]<=2,'storeys go one by one')
  assert.ok(heights.at(-1)<8)
  const fronts=events.filter(e=>e.kind==='crushFront')
  assert.ok(fronts.length>1)
  for(let i=1;i<fronts.length;i++)assert.ok(fronts[i].p.y<fronts[i-1].p.y)
  for(const {size,dir,obj} of fronts){
    assert.ok(size===b.w*.5&&Number.isFinite(dir.x+dir.y+dir.z))
    assert.ok(obj.width===b.w&&obj.depth===b.d&&obj.storeys===1&&obj.volume>0&&obj.speed>=0)
  }
  assert.ok(events.some(e=>e.kind==='facadeBurst'&&Math.abs(e.dir.length()-1)<1e-6))
})

test('rigid pieces of a shattered block keep its spin, all of its parts and the roof equipment',()=>{
  const s=shear(cantilever(2),weakestJoint(cantilever(2)),vec(20,30,0))
  s.spin=.8
  s.velocity.set(0,-11,0)
  const pieces=fragments(s)
  assert.ok(pieces.length>=8&&pieces.length<=20)
  const base=pieces[0],top=pieces.at(-1)
  assert.ok(pointVelocity(s,top.p).distanceTo(pointVelocity(s,base.p))>5)
  const count=s.layers.reduce((n,row)=>n+row.tiles.reduce((n,t)=>n+(t.alive?t.parts.length+1:0),0),0)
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

test('a falling block can be cut open in the air, and nothing of it is left behind',t=>{
  const {a,s,run,origin,dir}=opening(t,66)
  run(30)
  dir.copy(s.p).sub(origin).normalize()
  const before=a.physics.ray(origin,dir)
  assert.ok(before.obj===s)
  const live=()=>s.layers.reduce((n,r)=>n+r.tiles.length-r.scar,0)
  const initial=live()
  run(1,true,1)
  run(2)
  assert.ok(live()<initial)
  dir.copy(s.p).sub(origin).normalize()
  const after=a.physics.ray(origin,dir)
  assert.ok(!after||after.obj!==s||after.dist>before.dist-1.5)
  run(330)
  assert.ok(!a.falling.includes(s)&&s.body===null)
  assert.equal(a.physics.targets.size+1,a.physics.scene.colliders.len())
})

test('the lower opening shot transfers impact damage and momentum into the next tower',t=>{
  const {a,s,events,run} = opening(t,54)
  const neighbor = a.city.towers.find(b=>b.x===-28 && b.z===28)
  assert.ok(neighbor.rows.every(row=>!row.scar))
  let frames = 0, slabs = 0
  while (a.falling.some(o=>o.tower===s.tower) && ++frames<360) {
    run(1)
    slabs = Math.max(slabs,a.objects.filter(o=>o.kind==='section' && o.body?.isDynamic() && o.body.linvel().x<0).length)
  }
  assert.ok(!a.falling.includes(s))
  assert.ok(neighbor.floorsAtStart>neighbor.rows.length || neighbor.rows.reduce((n,row)=>n+row.scar,0)>10)
  assert.ok(events.some(e=>e.kind==='impact' && e.size>12))
  assert.ok(slabs>0)
  assert.equal(a.physics.targets.size+1,a.physics.scene.colliders.len())
})
