import {test} from 'node:test'
import assert from 'node:assert/strict'
import {vec,quat,ID,MAT,part,UP,seeded} from '../src/game/common.js'
import {breakTile,shear,weakestJoint,topple,fallImpact,braceImpact,chipSection,scrapeSections} from '../src/game/structure.js'
import {makeTower} from '../src/game/district.js'
import {Arena} from '../src/game/arena.js'

const dt=1/60

// A single surviving steel member, with its own local inertia and live
// collision hull. Use the same free rotation and gravity step as the game.
function beam(p,v,size=vec(1,6,1),angle=0,spin=0){
  const member=part(0,0,0,size.x,size.y,size.z,0x444444,MAT.CONCRETE)
  const hull={p:vec(),s:size,half:size.clone().multiplyScalar(.5),q:ID,offset:vec()}
  const b={kind:'falling',tower:{rows:[]},axis:vec(0,0,-1),dir:vec(1),p:p.clone(),s:size,
    q:quat(),angle:angle-spin*dt,spin,inertia:size.lengthSq()/12,free:true,velocity:vec(),age:0,
    parts:[member],hulls:[hull],body:{setNextKinematicTranslation(){},setNextKinematicRotation(){}}}
  topple(b,dt)
  b.p.copy(p)
  b.velocity.copy(v)
  return b
}

test('R001 a fast side scrape transfers its normal velocity without a breakup, while a closing blow shatters',()=>{
  const a=beam(vec(-.48,52),vec(1,-26)),b=beam(vec(.48,52),vec(-1,-4))
  const side=fallImpact(a,[],[b])
  assert.ok(side?.scrape&&side.closing===2&&side.slide===22)
  const sum=a.velocity.clone().add(b.velocity)
  scrapeSections(a,side)
  assert.ok(Math.abs(a.velocity.x-b.velocity.x)<.001)
  assert.ok(sum.distanceTo(a.velocity.clone().add(b.velocity))<1e-6)
  assert.ok(a.velocity.y===-26&&b.velocity.y===-4)
  assert.ok(a.p.distanceTo(b.p)>.96)

  function run(approach){
    const s=beam(vec(-.49,52),vec(approach,-26)),o=beam(vec(.49,52),vec(-approach,-4))
    const world={time:1,city:{towers:[]},falling:[s,o],emit(){},range(a){return a},
      crash(s,at,other,normal,speed){
        this.falling.length=0
        s.body=other.body=null
        this.speed=speed
      }}
    Arena.prototype.advanceFalls.call(world,dt)
    return world
  }
  assert.equal(run(.7).falling.length,2)
  const fast=run(8)
  assert.equal(fast.falling.length,0)
  assert.ok(Math.abs(fast.speed-16)<.001)
})

test('R001 a scrape before the first bearing preserves drift, then resumes rolling at the displaced position',()=>{
  const a=beam(vec(-.48,11),vec(1,-5)),b=beam(vec(.48,11),vec(-3,-5))
  const stump=makeTower(0,0,5,5,1,1,seeded(10),12)
  for(const s of [a,b]){
    s.free=false
    s.tower=stump
    s.center=s.p.clone()
    s.lever=1
    s.reach=.5
  }
  const contact=fallImpact(a,[],[b])
  assert.ok(contact?.scrape&&contact.closing===4)
  scrapeSections(a,contact)
  assert.ok(a.p.distanceTo(b.p)>.96)
  for(const s of [a,b]){
    const start=s.p.x,drift=s.velocity.x
    assert.ok(Math.abs(drift+1)<.015)
    let steps=0
    while(!s.foot&&steps<80){
      topple(s,dt)
      steps++
      assert.ok(Math.abs(s.p.x-start-drift*steps*dt)<1e-6)
      assert.ok(Math.abs(s.velocity.x-drift)<1e-6&&s.velocity.y<.01)
    }
    assert.ok(steps>10&&s.foot&&!s.free)
    const landed=s.p.clone()
    topple(s,dt)
    assert.ok(s.foot&&s.p.distanceTo(landed)<.02&&s.velocity.length()<1.2)
    assert.ok(!fallImpact(s,[]))
  }
})

test('R001 relative velocity includes rotation of a long member and excludes common translation',()=>{
  const rod=beam(vec(0,40),vec(0,-29),vec(1,30,1),.012,.81)
  const tip=beam(vec(1.05,53),vec(0,-29),vec(1,1,1))
  const away=fallImpact(tip,[],[rod])
  assert.ok(away&&!away.scrape&&away.closing>9)
  rod.spin=-.81
  const receding=fallImpact(tip,[],[rod])
  assert.ok(receding?.scrape&&receding.closing===0)
})

test('R002 a fast corner cannot jump completely through a thin upright between fixed steps',()=>{
  const a=beam(vec(.23,43),vec(31),vec(.16,2,.16))
  const b=beam(vec(0,43),vec(),vec(.12,2,.6))
  const hit=fallImpact(a,[],[b])
  assert.ok(hit&&!hit.scrape&&hit.closing>30&&hit.normal.x<-.99)
  assert.ok(Math.abs(hit.at.x+.06)<.002)
  a.p.z=.41
  assert.ok(!fallImpact(a,[],[b]))
})

test('R002 a rotating beam passes through a cut in a moving structure but hits its projecting column',()=>{
  const b=makeTower(0,0,5,5,5,4,seeded(10),12)
  const row=b.rows[0]
  for(const t of row.tiles)breakTile(row,t)
  const s=shear(b,weakestJoint(b),vec(12))
  s.free=true
  s.angle=.31
  topple(s,dt)
  s.p.set(0,52,0)
  const world=p=>p.clone().sub(s.center).applyQuaternion(s.q).add(s.p)
  const roof=s.layers.at(-1),tile=roof.tiles[12]
  const probe=beam(world(tile.slab.p),vec(0,-12),vec(.22,8,.22),s.angle)
  assert.ok(fallImpact(probe,[],[s]))
  const start=world(s.layers[0].tiles[12].p)
  const up=UP.clone().applyQuaternion(s.q)
  for(let f=0;f<s.layers.length;f++){
    const cut=chipSection(s,start,1,up)
    assert.ok(cut.length===1&&cut[0]===s.layers[f].tiles[12])
  }
  for(let n=0;n<12;n++){
    probe.p.copy(start).addScaledVector(up,n*1.35)
    assert.ok(!fallImpact(probe,[],[s]))
  }
  const pillar=s.layers[1].tiles[14].parts.find(a=>a.pillar)
  const corner=beam(world(pillar.p).add(vec(0,0,pillar.s.z*.5+.021)),vec(0,0,-11),vec(.12,1,.12),s.angle)
  const hit=fallImpact(corner,[],[s])
  assert.ok(hit?.opposite.pillar&&hit.closing>10)
  corner.p.z+=.14
  assert.ok(!fallImpact(corner,[],[s]))
})

function bridge(){
  const b=makeTower(0,0,5,5,18,1,seeded(10),12)
  const other=makeTower(56,0,6,6,25,1,seeded(10),13)
  const row=b.rows[10]
  for(const t of row.tiles)if(t.i>2)breakTile(row,t)
  const s=shear(b,weakestJoint(b),vec(b.w/2,30,0))
  for(let i=0;i<420;i++){
    topple(s,dt)
    const hit=fallImpact(s,[other])
    if(hit){
      braceImpact(s,hit)
      assert.ok(s.hanging)
      return s
    }
  }
  assert.fail('span did not reach the bearing')
}

test('R003 losing bearing area progressively tilts the span before the last support disappears',()=>{
  const s=bridge(),h=s.hanging
  const anchors=h.anchors.filter(a=>a.tile.alive)
  assert.ok(anchors.length>=4)
  const y=s.p.y
  const cut=i=>breakTile(anchors[i].row,anchors[i].tile)
  cut(0)
  for(let i=0;i<24;i++)topple(s,dt)
  assert.ok(s.hanging&&s.slip>.01&&s.p.y<y)
  const early=s.slip,capacity=h.end.reserve
  cut(1)
  for(let i=0;i<24;i++)topple(s,dt)
  assert.ok(s.hanging&&s.slip>early&&h.end.reserve<capacity)
  for(let i=2;i<anchors.length-1;i++)cut(i)
  for(let i=0;i<100&&s.hanging;i++)topple(s,dt)
  assert.ok(!s.hanging&&s.released&&anchors.at(-1).tile.alive)
})

test('R003 partial column damage and off-centre support loss change the bearing reaction',()=>{
  const s=bridge(),h=s.hanging
  const outer=h.anchors[0],area=h.end.area
  outer.tile.boreHits=1
  topple(s,dt)
  assert.ok(s.hanging&&h.end.reserve<1&&s.slip>0)
  const initial=h.end.z
  breakTile(outer.row,outer.tile)
  topple(s,dt)
  assert.ok(h.end.z!==initial&&h.end.reserve<h.end.area/area)
})
