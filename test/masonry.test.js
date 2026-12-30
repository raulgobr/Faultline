import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Arena} from '../src/game/arena.js'
import {Physics} from '../src/game/physics.js'
import {ID,MAT,UP,vec,seeded} from '../src/game/common.js'
import {makeTower} from '../src/game/district.js'
import {breakTile,fragments,pruneRoof,shear,weakestJoint} from '../src/game/structure.js'
import {MAX_RUBBLE} from '../src/game/debris.js'
import {crushGroup} from '../src/game/crush.js'
import {roofTile} from '../src/game/roof-support.js'
import {bayLoad} from '../src/game/masonry.js'

await Physics.ready()
const tower=(style=1)=>makeTower(0,0,6,6,22,style,seeded(10),12)
function release(b){
  const row=b.rows[12]
  for(const t of row.tiles)breakTile(row,t)
  return shear(b,weakestJoint(b),vec(15))
}
const debris=s=>fragments(s).flatMap((g,i)=>crushGroup(s,g,i))

test('R057 loss of a cable anchor releases only its stay and clips copings at both sides of a hole',()=>{
  const b=tower(),row=b.rows.at(-1)
  const mast=b.crown.find(a=>a.shape==='rod'&&a.s.y>6&&a.q.w>.999)
  const wires=b.crown.filter(a=>a.shape==='rod'&&a.s.x<.05)
  const foot=wire=>wire.p.clone().addScaledVector(UP.clone().applyQuaternion(wire.q),wire.s.y*.5)
  const anchor=p=>roofTile(b,row,p)
  const cable=wires.find(a=>anchor(foot(a))!==anchor(mast.p))
  assert.ok(cable&&wires.length===3)
  breakTile(row,anchor(foot(cable)))
  const missing=row.tiles[2*b.nz]
  breakTile(row,missing)
  const released=pruneRoof(b,row)
  assert.ok(released.includes(cable)&&b.crown.includes(mast))
  for(const w of wires)assert.ok(b.crown.includes(w)===anchor(foot(w)).alive)
  const rails=b.crown.filter(a=>a.s.y===.75&&Math.abs(a.s.z-.32)<1e-6&&a.p.z<0)
  assert.ok(rails.length>=2)
  assert.ok(rails.every(a=>Math.abs(a.p.x-missing.p.x)>=(a.s.x+b.dx)*.5-1e-6))
  breakTile(row,anchor(mast.p))
  assert.ok(pruneRoof(b,row).includes(mast))
  assert.ok(!b.crown.some(a=>wires.includes(a)))
  assert.ok(!b.crown.some(a=>a.mat===MAT.GLOW&&a.p.x===mast.p.x))
  assert.equal(b.roofRevision,2)
})

test('R057 mast pieces fall physically and surviving compressor bays retain their fans',t=>{
  const a=new Arena()
  t.after(()=>a.dispose())
  const b=a.city.towers.find(b=>b.crown.some(p=>p.s.x===.24&&p.s.y>7&&p.q.w>.99))
  const mast=b.crown.find(p=>p.s.x===.24&&p.s.y>7&&p.q.w>.99)
  const row=b.rows.at(-1),tile=roofTile(b,row,mast.p)
  const aim=mast.p.clone().add(vec(0,0,4))
  const hit=a.physics.ray(aim,vec(0,0,-1),5)
  assert.ok(hit.obj===b&&hit.tile===tile&&hit.roof)
  a.cut(hit,vec(0,0,-1))
  assert.ok(!tile.alive)
  a.rebuild()
  const rods=[...a.rubble].filter(p=>p.roofSpall&&p.parts[0].shape==='rod'&&p.s.x===.24)
  assert.ok(rods.length>1&&rods.every(p=>p.body.isDynamic()&&p.s.y<5&&p.originTower===b))
  assert.ok(a.physics.ray(aim,vec(0,0,-1),5)?.obj!==b)
  const span=release(tower())
  const units=debris(span).filter(o=>o.parts.some(a=>a.mat===MAT.VENT))
  assert.ok(units.length&&units.every(o=>o.parts.some(a=>a.mat===MAT.LOUVER)))
  assert.ok(units.every(o=>o.s.y<4))
  const unit=units[0]
  unit.p.set(0,125,0)
  unit.crushed=true
  a.addRubble(unit,vec(0,-7),false)
  a.split(unit)
  const fan=[...a.rubble].find(o=>o.roofSpall&&o.parts.some(p=>p.mat===MAT.VENT))
  assert.ok(fan&&fan.parts.some(p=>p.mat===MAT.LOUVER)&&fan.body.isDynamic())
  assert.ok(fan.parts.every(a=>Math.abs(a.p.y)+a.s.y*.5<=fan.s.y*.5+1e-6))
})

test('R058 perforated, glass, stone and brick spans carry their actual remaining plate and frame loads',()=>{
  const glass=tower(),stone=tower(4),brick=tower(4),hole=tower()
  brick.residential=true
  const removed=[]
  for(let f=14;f<21;f++){
    const row=hole.rows[f]
    for(const i of [1,8,11]){
      removed.push(bayLoad(hole,row.tiles[i]))
      breakTile(row,row.tiles[i])
    }
  }
  const spans=[glass,stone,brick,hole].map(release)
  const [office,pier,house,partial]=spans
  assert.ok(pier.materialVolume>office.materialVolume&&pier.materialMass>office.materialMass)
  assert.ok(house.materialVolume>pier.materialVolume&&house.materialMass!==pier.materialMass)
  assert.ok(Math.abs(office.materialVolume-partial.materialVolume-removed.reduce((s,t)=>s+t.volume,0))<1e-7)
  assert.ok(Math.abs(office.materialMass-partial.materialMass-removed.reduce((s,t)=>s+t.mass,0))<1e-7)
  const total=[]
  for(const s of spans){
    const parts=debris(s)
    assert.ok(Math.abs(parts.reduce((v,o)=>v+o.masonry.volume,0)-s.materialVolume)<1e-7)
    total.push(parts.reduce((v,o)=>v+o.mass,0))
  }
  assert.ok(total[1]>total[0])
})

test('R059 a sleeping remote slab yields its volume to the nearest same-source body before a foreground load',t=>{
  const a=new Arena()
  t.after(()=>a.dispose())
  const [tower,second]=a.city.towers
  a.viewer=vec(0,70)
  const add=(x,source,volume=1)=>{
    const o={kind:'section',rubble:true,active:true,p:vec(x,70,0),q:ID,s:vec(.3,.3,.3),
      masonry:{tower:source,volume}}
    a.addRubble(o,vec(4,-3),false)
    return o
  }
  const near=add(2,tower,5),far=add(130,tower,21),next=add(129,tower,4),unique=add(166,second,42)
  far.resting=unique.resting=true
  for(let i=0;i<MAX_RUBBLE-4;i++)add(3+i*.3,tower)
  const volume=()=>[...a.rubble].reduce((v,o)=>v+o.masonry.volume,0)
  const total=volume()
  add(4,tower,11)
  assert.ok(a.rubble.size===MAX_RUBBLE&&!far.body&&near.body&&unique.body)
  assert.ok(next.masonry.volume===25&&unique.masonry.volume===42&&near.masonry.volume===5)
  assert.equal(volume(),total+11)
  for(let i=0;i<36;i++)add(6+i,tower)
  assert.ok(a.rubble.size===MAX_RUBBLE&&near.body&&unique.body)
  assert.equal(volume(),total+47)
  assert.equal(a.physics.targets.size+1,a.physics.scene.colliders.len())
})
