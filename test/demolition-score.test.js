import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Arena} from '../src/game/arena.js'
import {Physics,stepSize} from '../src/game/physics.js'
import {Score} from '../src/game/score.js'
import {OUT,SERIES} from '../src/game/pay.js'
import {breakTile,chipSection,shear,weakestJoint} from '../src/game/structure.js'
import {makeTower} from '../src/game/district.js'
import {FORWARD,seeded,vec} from '../src/game/common.js'

await Physics.ready()

test('G005 one pulse cuts the actual front post, holding reaches the rear support',t=>{
  const a=new Arena()
  t.after(()=>a.dispose())
  const b=a.city.towers.find(o=>o.x===28&&o.z===28)
  const row=b.rows[1],front=row.tiles[3*b.nz-1],rear=row.tiles[2*b.nz]
  const post=front.parts.find(p=>p.pillar&&p.s.x===.68)
  const origin=post.p.clone().add(vec(0,0,6)),dir=FORWARD
  const hit=a.physics.ray(origin,dir)
  assert.ok(hit.tile===front&&hit.part===post)
  const pulse=()=>a.step(stepSize,{origin,dir,weapon:1,fire:true})
  pulse()
  assert.ok(!front.alive&&rear.alive&&row.scar===1)
  assert.ok(!b.failure)
  for(let k=0;k<60&&rear.alive;k++)pulse()
  assert.ok(!rear.alive)
  assert.ok(row.tiles.filter(tile=>!tile.alive).every(tile=>tile.i===front.i))
  assert.ok(b.rows.every(r=>r===row||!r.scar))
  assert.equal(a.score.counts.tower,0)
})

test('G005 each pulse through an angled released section consumes one bay',()=>{
  const b=makeTower(0,0,5,5,10,1,seeded(10),12)
  for(const t of b.rows[0].tiles)breakTile(b.rows[0],t)
  const s=shear(b,weakestJoint(b),vec(9))
  s.q.setFromAxisAngle(s.axis,.51)
  const row=s.layers[3],head=row.tiles[14]
  const p=head.p.clone().sub(s.center).applyQuaternion(s.q).add(s.p)
  const dir=FORWARD.clone().applyQuaternion(s.q)
  for(let i=0;i<5;i++){
    const cut=chipSection(s,p,2.6,dir)
    assert.ok(cut.length===1&&cut[0]===row.tiles[14-i])
  }
  assert.equal(chipSection(s,p,2.6,dir).length,0)
  assert.ok(s.layers.every(r=>r===row||r.scar===0))
})

test('G013 a delayed wall strike inherits its source after combo expiry and never duplicates floor credit',t=>{
  const a=new Arena()
  t.after(()=>a.dispose())
  const [b,other,third]=[28,-28,-84].map(x=>a.city.towers.find(o=>o.x===x&&o.z===28))
  const sever=(b,f)=>{
    const row=b.rows[f]
    for(const tile of row.tiles)breakTile(row,tile)
    a.wound(b,row.tiles,row.tiles[0].p,'cut')
    a.collapse(b)
    return a.falling.at(-1)
  }
  const s=sever(b,5),chain=s.chain
  const points=chain.points,first=b.floorsAtStart-5
  assert.ok(points>0&&chain.buildings===1&&chain.floors===first&&!a.score.chain)
  const separate=sever(third,3).chain
  assert.ok(separate!==chain&&separate.id!==chain.id)
  a.score.tick(4.2)
  assert.equal(a.score.multiplier,1)
  const at=vec(other.x+other.w*.5,5,other.z)
  s.p.copy(at).add(vec(s.s.x*.5,s.s.y*.5))
  s.velocity.set(-31,-3,0)
  s.spin=0
  a.crash(s,at,other,vec(1))
  assert.ok(other.failure?.chain===chain)
  assert.ok(!a.score.chain)
  a.collapse(other)
  const floors=first+other.floorsAtStart-other.rows.length
  assert.ok(a.score.chain===chain&&chain.buildings===2)
  assert.ok(chain.points>points&&chain.floors===floors)
  assert.ok(a.score.counts.floors===floors+separate.floors)
  assert.equal(a.score.bestChain,2)
  a.score.destroy(other,100,chain)
  a.score.destroy(b,100,chain)
  assert.equal(chain.floors,floors)
  const total=chain.points
  a.score.add(200,'vehicle')
  assert.equal(chain.points,total)
  a.score.tick(3.6)
  assert.ok(!a.score.comboTime&&a.score.chainTime>0)
  a.score.tick(1)
  assert.ok(!a.score.chainTime)
})

test('G027 repeated surface hits build a smaller combo than equal-time structural cuts',()=>{
  const chips=new Score(),frames=new Score()
  for(let i=0;i<12;i++){
    chips.add(75)
    frames.add(75,'structure')
    chips.tick(.1)
    frames.tick(.1)
  }
  assert.equal(chips.progress,frames.progress*.25)
  assert.ok(chips.multiplier<frames.multiplier&&chips.total<frames.total)
  assert.equal(frames.counts.tower+chips.counts.tower,0)
  for(let i=0;i<90;i++)frames.add(125,'structure')
  assert.equal(frames.multiplier,SERIES.most)
  frames.tick(3.5)
  assert.ok(frames.progress===0&&frames.multiplier===1)
})

test('whoever gets out is counted once, for a small bonus and without a step of the series',()=>{
  const s=new Score(),person={role:'civilian'},driver={role:'civilian'},house={kind:'tower'}
  let arrived=0
  s.onEvacuated=p=>{assert.ok(p===person);arrived=s.evacuated}
  assert.ok(s.evacuate(person,house))
  assert.ok(!s.evacuate(person,house)&&!s.evacuate({dead:true},house))
  assert.ok(arrived===1&&s.total===OUT&&s.progress===0)
  s.onEvacuated=null
  assert.ok(s.evacuate(driver,{w:2,d:4})&&s.evacuated===2&&s.total===OUT,'a driver counts and pays nothing')
  s.ended=true
  assert.ok(!s.evacuate({},house)&&s.evacuated===2)
})
