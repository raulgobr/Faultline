import {test} from 'node:test'
import assert from 'node:assert/strict'
import {vec,seeded} from '../src/game/common.js'
import {makeTower} from '../src/game/district.js'
import {Physics,stepSize} from '../src/game/physics.js'
import {Arena} from '../src/game/arena.js'
import {advanceRound} from '../src/game/autocannon.js'
import {SoftwareRenderer} from '../src/game/software.js'
import {breakTile,shear,weakestJoint} from '../src/game/structure.js'

await Physics.ready()

function range(t){
  const b=makeTower(0,0,5,5,7,1,seeded(10),12)
  b.kind='tower'
  const row=b.rows[1],tile=row.tiles[14]
  const post=tile.parts.find(a=>a.pillar)
  const a={physics:new Physics(),changed:new Set(),revision:0,emit(){},
    award(){},wound(b){this.changed.add(b)},rebuild:Arena.prototype.rebuild}
  t.after(()=>a.physics.dispose())
  a.physics.rebuild(b)
  const axis=vec(-1)
  const target=post.p.clone().add(vec(post.s.x*.5,0,.14))
  const read=()=>a.physics.ray(target.clone().add(vec(1)),axis)
  const fire=dir=>{
    const p=target.clone().addScaledVector(dir,-1.34)
    const v=dir.clone().multiplyScalar(371)
    v.y+=9.81*stepSize
    assert.ok(!advanceRound(a,{v,p,life:1.26},stepSize))
    assert.equal(a.physics.targets.size+1,a.physics.scene.colliders.len())
    return tile.parts.filter(t=>t.pitting)
  }
  return {a,b,row,tile,post,target,axis,read,fire}
}

test('R028 perpendicular shots deepen the actual column face and leave the third-round break threshold intact',t=>{
  const {a,b,row,tile,post,axis,read,fire}=range(t)
  assert.ok(read().part===post)
  const first=fire(axis)
  const d1=read().dist
  assert.ok(first.length>=8&&row.pitted&&tile.alive)
  assert.ok(d1>1.03&&d1<1.10)
  assert.ok(first[0].p.x<post.p.x+post.s.x*.5-.02)
  assert.ok(first.every(m=>m.cosmetic&&m.detail))
  const next=fire(axis)
  const d2=read().dist
  assert.ok(next.length>first.length&&tile.alive)
  assert.ok(next[0].pit.a>first[0].pit.a&&next[0].pit.depth>first[0].pit.depth)
  assert.ok(d2>d1+.015&&d2<1.24)
  assert.ok(tile.parts.every(p=>p.s.x>0&&p.s.y>0&&p.s.z>0))
  assert.ok(tile.parts.filter(p=>p.cutFrom===post).length<=24)
  assert.ok(read().tile===tile&&read().part.pillar)
  fire(axis)
  assert.ok(!tile.alive&&row.scar===1&&tile.boreHits===3)
  assert.ok(a.physics.ray(post.p.clone().add(vec(1,0,.14)),axis)?.tile!==tile)
  assert.ok(b.boreRevision===2)
})

test('R028 compatibility drawing discards stale upper-floor trim as soon as the first round pits a pillar',t=>{
  const {b,post,axis,fire}=range(t)
  const parts=[],trim=new WeakMap()
  for(const row of b.rows)trim.set(row,row.tiles.flatMap(t=>t.parts))
  const view={eye:vec(2,6,16),detailRange:48,trimRange:36,trim,box(){},project(){},
    visible(){return true},part(a){parts.push(a)}}
  SoftwareRenderer.prototype.tower.call(view,b)
  assert.ok(parts.includes(post))
  parts.length=0
  const marks=fire(axis)
  SoftwareRenderer.prototype.tower.call(view,b)
  assert.ok(!parts.includes(post)&&parts.some(p=>p.cutFrom===post))
  assert.ok(marks.length>0&&marks.every(p=>parts.includes(p)))
})

test('R028 grazing rounds expose an elongated channel aligned with their tangential motion',t=>{
  const {b,tile,fire,read}=range(t)
  const dir=vec(-.36,.91,-.16).normalize()
  const first=fire(dir),pit=first[0].pit
  const tangent=dir.clone().addScaledVector(pit.normal,-dir.dot(pit.normal)).normalize()
  const major=vec(1).applyQuaternion(pit.q)
  assert.ok(major.dot(tangent)>.99&&pit.a/pit.b>1.8)
  assert.ok(pit.depth<.065&&read().dist>1.02)
  const second=fire(dir)
  assert.ok(tile.boreHits===2&&tile.alive&&second.length>first.length)
  assert.ok(second.some(m=>m.pit.depth>pit.depth))
  // The cut surfaces and chips stay attached when the bay begins to rotate.
  const seam=b.rows[0]
  for(const t of seam.tiles)breakTile(seam,t)
  const s=shear(b,weakestJoint(b),vec(14))
  const attached=s.parts.filter(p=>p.pitting)
  assert.ok(attached.length===second.length)
  assert.ok(attached[0].p.clone().add(s.center).distanceTo(second[0].p)<1e-5)
})
