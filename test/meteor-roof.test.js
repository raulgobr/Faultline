import {test} from 'node:test'
import assert from 'node:assert/strict'
import {MAX_RUBBLE} from '../src/game/debris.js'
import {Arena} from '../src/game/arena.js'
import {Physics,stepSize} from '../src/game/physics.js'
import {makeTower} from '../src/game/district.js'
import {address} from '../src/game/boroughs.js'
import {MAT,seeded,vec} from '../src/game/common.js'
import {Score} from '../src/game/score.js'
import {meteorSight} from '../src/game/sighting.js'

await Physics.ready()

const down=vec(0,-1),lead={kind:'meteor',first:true}
function fixture(t,height=32,style=4,index=8){
  const b=makeTower(28,28,6,6,height,style,seeded(10),index)
  address(b)
  const events=[],physics=new Physics()
  t.after(()=>physics.dispose())
  const a=Object.assign(Object.create(Arena.prototype),{
    city:{expanded:false,towers:[b],fixed:[],props:[]},physics,score:new Score(),objects:[],cars:[],
    active:new Set(),rubble:new Set(),changed:new Set(),ruins:[],falling:[],revision:0,bridges:[],
    emit(kind,p,size){events.push({kind,p,size})},random:seeded(19),time:1,strikes:[],heat:0,salvos:0,
    projectiles:[],meteors:[],cooldowns:[0,0,0,0,0]
  })
  a.setupColliders()
  const rod=b.crown.find(o=>o.shape==='rod'&&o.s.y>6&&o.q.w>.999)
  const total=()=>b.rows.reduce((n,r)=>n+r.scar,0)
  const pieces=()=>[...a.rubble].filter(o=>o.roofSpall)
  return {a,b,events,rod,total,pieces}
}

test('a live lead meteor aimed at a landmark mast hits the forecast point and damages the roof beneath the spire',t=>{
  const {a,b,rod,total,pieces,events}=fixture(t)
  const origin=rod.p.clone().add(vec(0,20))
  const hit=a.physics.ray(origin,down,80)
  assert.ok(hit?.obj===b&&hit.roof&&hit.p.y-b.top>75)
  const forecast=meteorSight(a,origin,down)
  assert.ok(forecast?.p.distanceTo(hit.p)<.025)
  a.trigger(origin,down,3,true)
  for(let i=0;i<78&&!a.strikes.length;i++){
    a.time+=stepSize
    a.advanceShots(stepSize)
  }
  assert.ok(a.strikes[0]?.p.distanceTo(forecast.p)<.01)
  assert.ok(total()>=22,`Only ${total()} bays broken below a direct lead hit ${(hit.p.y-b.top).toFixed(2)} m above the roof`)
  assert.ok(b.rows.at(-2).scar>0&&b.rows[0].scar===0)
  assert.ok(!b.crown.includes(rod)&&!b.crown.some(p=>p.shape==='drum'))
  assert.ok(!a.physics.ray(origin,down,40))
  const parts=pieces()
  assert.ok(parts.some(o=>o.parts[0].shape==='rod'&&o.p.distanceTo(hit.p)<5))
  assert.ok(parts.some(o=>o.parts[0].shape==='drum'&&o.parts[0].mat===MAT.LOUVER))
  assert.ok(parts.length<=12&&parts.every(o=>o.originTower===b&&o.body.isDynamic()))
  assert.ok(parts.some(o=>Math.abs(o.body.linvel().x)>1))
  assert.ok(events.some(e=>e.kind==='blast'&&e.p.distanceTo(hit.p)<.05))
  // What stood on the roof goes first, and its dust is above the roof.
  assert.ok(events.some(e=>e.kind==='dust'&&e.p.y>b.top-2&&e.p.y<hit.p.y))
})

test('a secondary meteor into a high metal collar breaks supported bays while an ordinary blast stays local',t=>{
  for(const meteor of [false,true]){
    const {a,b,total,pieces}=fixture(t,30)
    const collar=b.crown.filter(o=>o.shape==='drum'&&o.mat===MAT.LOUVER).at(-1)
    const origin=collar.p.clone().add(vec(0,0,11)),dir=vec(0,0,-1)
    const hit=a.physics.ray(origin,dir,12)
    assert.ok(hit?.part===collar&&hit.p.y-b.top>40)
    a.blast(hit.p,13,dir,hit,null,meteor?{kind:'meteor',first:false}:null)
    if(!meteor){
      assert.equal(total(),1)
      continue
    }
    assert.ok(total()>=10,`Secondary meteor broke only ${total()} bays`)
    assert.ok(!a.physics.ray(origin,dir,12)&&!b.crown.includes(collar))
    assert.ok(pieces().some(o=>o.parts[0].shape==='drum'&&o.p.distanceTo(hit.p)<2))
    assert.ok(a.score.total>0&&b.rows[0].scar===0)
  }
})

test('exposed rims and the beacon above a spire stop a grazing ray and vanish with their supports',t=>{
  const {a,b}=fixture(t)
  const light=b.crown.find(o=>o.cosmetic&&o.shape==='ball'&&o.mat===MAT.GLOW)
  const rim=b.crown.find(o=>o.cosmetic&&o.shape==='drum'&&o.mat===MAT.GLOW)
  const origins=[light,rim].map(o=>o.p.clone().add(vec(o.s.x*.49,0,9)))
  const dir=vec(0,0,-1)
  const [cap,ring]=origins.map(o=>a.physics.ray(o,dir,12))
  assert.ok(cap?.part===light&&ring?.part===rim)
  a.blast(cap.p,17,down,cap,null,lead)
  assert.ok(origins.every(o=>!a.physics.ray(o,dir,12)))
  assert.ok(!b.crown.some(o=>o.p.y>b.top+43))
})

test('a strike on the outer edge of a stepped roof punches through there, keeping the opposite bearing',t=>{
  const {a,b,pieces}=fixture(t)
  const right=vec(b.x+11.8,b.top+50,b.z+2.25)
  const left=vec(b.x-11.8,b.top+50,b.z+2.25)
  const hit=a.physics.ray(right,down,55)
  const before=a.physics.ray(left,down,55)
  assert.ok(hit?.obj===b&&hit.roof&&before?.obj===b&&before.roof)
  a.blast(hit.p,13,down,hit,null,{kind:'meteor',first:false})
  const after=a.physics.ray(left,down,55)
  assert.ok(!hit.tile.alive&&!a.physics.ray(right,down,55))
  assert.ok(before.tile.alive&&after?.obj===b&&after.p.distanceTo(before.p)<.01)
  assert.ok(pieces().some(o=>o.p.distanceTo(hit.p)<4))
  assert.ok(b.rows.slice(0,-6).every(r=>!r.scar))
})

test('a normal rooftop compressor and a tall broadcast antenna transfer the hit into their own upper storeys',t=>{
  for(const machine of [true,false]){
    const {a,b,rod,pieces,total}=fixture(t,24)
    const target=machine?b.crown.find(o=>o.mat===MAT.VENT):rod
    const origin=target.p.clone().add(vec(machine?.59:0,32))
    const hit=a.physics.ray(origin,down,40)
    assert.ok(hit?.roof&&hit.obj===b&&(machine?hit.part===target:hit.p.y>b.top+10))
    a.blast(hit.p,17,down,hit,null,lead)
    assert.ok(!hit.tile.alive&&!b.crown.includes(target))
    assert.ok(b.rows.at(-3).scar&&total()>24)
    assert.ok(b.rows.slice(0,-7).every(row=>!row.scar))
    assert.ok(pieces().some(o=>o.parts[0].shape===target.shape&&o.p.distanceTo(hit.p)<4))
    assert.ok(!a.physics.ray(origin,down,origin.y-b.top+1))
  }
})

test('successive opposite strikes retain only setback decks with sufficient original bearing area',t=>{
  const {a,b}=fixture(t)
  const decks=b.crown.filter(o=>o.mat===MAT.DECO)
  for(const x of [11.8,-11.8]){
    const origin=vec(b.x+x,b.top+50,b.z+.1)
    const hit=a.physics.ray(origin,down,55)
    assert.ok(hit?.obj===b&&hit.roof)
    a.blast(hit.p,13,down,hit,null,{kind:'meteor',first:false})
    for(const deck of decks){
      const bearing=b.crown.filter(o=>o.mat===MAT.DECO&&o.p.y===deck.p.y)
      const fraction=bearing.reduce((s,o)=>s+o.s.x*o.s.z,0)/(deck.s.x*deck.s.z)
      assert.ok(!fraction||fraction>=.25,`Unsupported stage with only ${(100*fraction).toFixed(1)}% of its bearing`)
    }
  }
})

test('a full live salvo visibly shortens a city landmark without leaving a frozen spire or duplicating tower credit',t=>{
  const events=[]
  const a=new Arena('free',(kind,p)=>{if(kind==='blast')events.push(p)})
  t.after(()=>a.dispose())
  const b=a.city.towers.find(o=>o.landmark&&o.crown.some(k=>k.shape==='rod'&&k.s.y>18))
  assert.ok(b)
  const original=b.rows.length,top=b.top
  const origin=vec(b.x,top+88,b.z)
  const predicted=meteorSight(a,origin,down)
  assert.ok(predicted?.p.y>top+60)
  let first,spall
  for(let i=0;i<195;i++){
    a.step(stepSize,{origin,dir:down,fire:i===0,weapon:3})
    if(!first&&events.length){
      first=events[0]
      spall=[...a.rubble].find(o=>o.roofSpall&&o.originTower===b&&o.p.y>top+55)
    }
    assert.ok(a.rubble.size<=MAX_RUBBLE)
  }
  assert.ok(first?.distanceTo(predicted.p)<.03&&events.length>=5)
  assert.ok(spall&&spall.p.y<first.y-4)
  assert.ok(!b.crown.length&&!a.physics.ray(origin,down,48))
  assert.ok(b.rows.length<original&&b.rows.length>0&&a.score.counts.tower===1,
    `Rows remaining ${b.rows.length} of ${original} with ${a.score.counts.tower} towers scored`)
  assert.ok(!a.meteors.length&&!a.projectiles.length)
})
