import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Arena} from '../src/game/arena.js'
import {Crowd} from '../src/game/crowd.js'
import {makeTower} from '../src/game/district.js'
import {Score} from '../src/game/score.js'
import {breakTile} from '../src/game/structure.js'
import {vec,seeded,H} from '../src/game/common.js'

const dt=1/60,near=vec(28,28,47),far=vec(28,28,127)
function fixture(neighbor){
  const b=makeTower(28,28,5,5,14,0,seeded(916),6)
  const score=new Score()
  const arena={city:{towers:neighbor?[b,neighbor]:[b],props:[]},cars:[],ruins:[],score,
    physics:{ray:()=>null},response:{units:[],hidden:true},fx:{fires:[]}}
  const c=arena.crowd=new Crowd(arena)
  while(c.people.length)c.remove(c.people.length-1)
  c.refreshBins()
  const block=c.occupants.walls.get(b)
  const residents=block.levels.flat(1).flatMap(bay=>bay.people)
  const loseAbove=f=>{
    b.rows.length=f
    b.top=b.base+H*f
    b.crown=[]
    c.occupants.detach(b,c.time)
  }
  return {arena,b,c,score,block,residents,loseAbove}
}

test('EVA-01 a transient expiry before or during a fall preserves landing results at either viewpoint',()=>{
  for(const eye of [near,far])for(const f of [1,7]){
    const {b,c,score,block,loseAbove}=fixture()
    const bay=block.levels[f].find(bay=>bay.side===0&&bay.people.length)
    const resident=bay.people[0]
    c.takeCover(b,f,bay,resident,0)
    const actor=c.people[0]
    actor.transient=f===1?-.1:.4
    loseAbove(0)
    c.step(dt,eye)
    assert.ok(actor.airborne&&c.people.includes(actor))
    for(let i=0;i<200;i++){
      c.step(dt,eye)
      if(actor.airborne&&!actor.dead)assert.ok(c.people.includes(actor))
    }
    assert.ok(!actor.airborne&&actor.p.y<.3)
    assert.equal(actor.dead,f===7)
    assert.equal(score.fatalities.civilian,f===7?1:0)
    if(f===7)assert.equal(resident.status,'dead')
  }
})

test('EVA-01 a falling resident hits the next surviving slab after more floors break in flight',()=>{
  for(const drop of [1,3,9]){
    const {b,c,score,block}=fixture()
    const f=11
    const bay=block.levels[f].find(bay=>bay.side===0&&bay.people.length)
    c.takeCover(b,f,bay,bay.people[0],0)
    const a=c.people[0],slot=bay.tile.i*b.nz+bay.tile.j
    const open=k=>breakTile(b.rows[k],b.rows[k].tiles[slot])
    open(f-1)
    for(let i=0;i<12;i++)c.step(dt,near)
    assert.ok(a.airborne&&a.v.y<0)
    for(let k=2;k<=drop;k++)open(f-k)
    for(let i=0;i<196;i++)c.step(dt,near)
    assert.ok(!a.airborne&&a.indoor===b)
    assert.ok(Math.abs(a.p.y-(b.base+(f-drop)*H))<.01,`drop ${drop}, real y ${a.p.y}, expected y ${b.base+(f-drop)*H}, dead ${a.dead}`)
    assert.equal(a.dead,drop>=3,`fall of ${drop*H} m`)
    assert.equal(score.fatalities.civilian,drop>=3?1:0)
  }
})

test('EVA-01 a roof hit after takeoff drops a jumper onto the surviving slab below',()=>{
  const roof=makeTower(54.7,28,5,5,4,0,seeded(71),12)
  roof.kind='tower'
  const {arena,b,c,score,block}=fixture(roof)
  const bay=block.levels[5].find(bay=>bay.side===1&&bay.tile.j>0&&bay.tile.j<4&&bay.people.length)
  const hole=bay.tile
  breakTile(b.rows[5],hole)
  arena.physics.ray=(p,d)=>d.y<-.999?{obj:roof,p:vec(p.x,roof.top,p.z)}:null
  const job=c.schedule(b,hole.p,.1,{hole})
  assert.ok(job)
  for(let i=0;i<24;i++)c.step(dt,near)
  const a=c.people[0]
  assert.ok(a.airborne&&a.landing?.roof===roof)
  const hit=a.p.clone(),velocity=a.v.clone()
  while(hit.y>roof.top){
    velocity.y-=9.81*dt
    hit.addScaledVector(velocity,dt)
  }
  const i=Math.floor((hit.x-roof.x+roof.w*.5)/roof.dx)
  const j=Math.floor((hit.z-roof.z+roof.d*.5)/roof.dz)
  const deck=roof.rows.at(-1)
  breakTile(deck,deck.tiles[i*roof.nz+j])
  for(let i=0;i<145;i++)c.step(dt,near)
  assert.ok(!a.airborne&&a.indoor===roof&&!a.dead)
  assert.ok(Math.abs(a.p.y-(roof.top-H))<.01)
  assert.equal(score.fatalities.civilian,0)
})

test('EVA-02 each detached address resolves once, preserving active, confirmed and unconfirmed people',()=>{
  const {b,c,score,block,residents,loseAbove}=fixture()
  const upper=block.levels[10].filter(bay=>bay.people.length)
  for(const bay of upper.slice(0,2))c.takeCover(b,10,bay,bay.people[0],0)
  const [lost,tracked]=c.people
  c.kill(lost)
  const count=f=>block.levels.slice(f).flat().reduce((n,bay)=>n+bay.people.length,0)
  for(const f of [8,8,2,0,0]){
    loseAbove(f)
    assert.equal(score.displaced,count(f)-2)
    assert.equal(residents.filter(a=>a.status==='displaced').length,score.displaced)
    assert.ok(residents.filter(a=>a.away).length===count(f))
    assert.equal(tracked.resident.status,'active')
    assert.equal(lost.resident.status,'dead')
    assert.equal(c.people.length,2)
  }
  assert.equal(score.fatalities.civilian,1)
  assert.equal(score.evacuated,0)
  assert.equal(score.total,0)
  assert.equal(residents.length,c.occupants.count)
})

test('EVA-02 a lost stair route cancels a reservation but an evacuee in a surviving lobby can leave',()=>{
  for(const arrived of [false,true]){
    const {b,c,score,block,loseAbove}=fixture()
    block.reservations=3
    const job=c.schedule(b,near,.25,{place:'x',side:1})
    assert.equal(job.floor,3)
    c.time=arrived?job.lobbyAt+.01:job.leftAt+.01
    c.step(dt,near)
    assert.equal(job.resident.status,'transit')
    loseAbove(3)
    const count=block.levels.slice(3).flat().reduce((n,bay)=>n+bay.people.length,0)
    for(let i=0;i<1200;i++)c.step(dt,near)
    assert.equal(score.displaced,arrived?count-1:count)
    assert.equal(score.evacuated,arrived?1:0)
    assert.equal(job.resident.status,arrived?'evacuated':'displaced')
    assert.equal(c.queue.length,0)
  }
})

test('EVA-02 a second collapse cancels a lobby departure before its scheduled release',()=>{
  const {b,c,score,block,residents,loseAbove}=fixture()
  block.reservations=3
  const job=c.schedule(b,near,.25,{place:'x',side:1})
  c.time=job.lobbyAt+.01
  c.step(dt,near)
  loseAbove(3)
  assert.ok(job.inLobby&&job.at>c.time+dt)
  loseAbove(0)
  c.step(dt,near)
  assert.equal(job.resident.status,'displaced')
  assert.equal(score.displaced,residents.length)
  assert.ok(!job.resident.trip&&!c.queue.length&&!c.people.length)
  for(let i=0;i<300;i++)c.step(dt,near)
  assert.equal(score.displaced,residents.length)
  assert.equal(score.evacuated,0)
})

test('EVA-02 local damage affects only the room above a missing slab, even at capacity',()=>{
  const {b,c,score,block,residents,loseAbove}=fixture()
  const f=6
  const bay=block.levels[f].find(bay=>bay.people.length>1&&bay.tile.i===2)
  const slab=b.rows[f-1].tiles[bay.tile.i*b.nz+bay.tile.j]
  c.takeCover(b,f,bay,bay.people[0],0)
  c.evacuationLimit=c.people.length
  breakTile(b.rows[f-1],slab)
  c.uncover(b,[slab])
  c.uncover(b,[slab])
  assert.equal(score.displaced,bay.people.length-1)
  assert.equal(bay.people[0].status,'active')
  assert.ok(bay.people.slice(1).every(p=>p.status==='displaced'))
  assert.ok(residents.filter(p=>!bay.people.includes(p)).every(p=>p.status==='room'))
  assert.equal(c.people.length,1)
  c.kill(c.people[0])
  loseAbove(f)
  assert.equal(score.displaced,block.levels.slice(f).flat().reduce((n,r)=>n+r.people.length,0)-1)
  assert.equal(score.fatalities.civilian,1)
})

test('EVA-03 a short queue blockage retries the original departure, persistent blockage leaves a shelter record',()=>{
  for(const temporary of [true,false]){
    const {arena,b,c,score}=fixture()
    const job=c.schedule(b,near,.28,{place:'x',side:1})
    let checks=0
    arena.physics.ray=()=>{checks++;return {obj:{kind:'rubble'}}}
    while(c.time<job.at)c.step(dt,near)
    assert.equal(checks,4)
    assert.equal(job.resident.status,'waiting')
    assert.ok(job.resident.trip===job&&c.queue.length===1)
    if(temporary)arena.physics.ray=()=>null
    for(let i=0;i<660;i++)c.step(dt,near)
    assert.equal(c.people.length,temporary?1:0)
    if(temporary)assert.ok(c.people[0].resident===job.resident&&c.people[0].style===job.style)
    assert.equal(job.resident.status,temporary?'evacuated':'sheltered')
    assert.equal(score.evacuated,temporary?1:0)
    assert.equal(score.fatalities.civilian,0)
    assert.equal(c.queue.length,0)
    assert.ok(checks<=36&&!job.resident.trip)
  }
})

test('EVA-04 breach priorities are independent of tile order, test newly activated people once behind surviving cover',()=>{
  const runs=[]
  for(const reverse of [false,true]){
    const {arena,b,c,score}=fixture()
    const p=vec(28,22,41)
    const old=c.add(vec(28,21,41.5))
    const tiles=b.rows[5].tiles.filter(t=>t.j===4)
    for(const t of tiles)breakTile(b.rows[5],t)
    const first=c.id
    arena.openingImpact={p,radius:8}
    c.uncover(b,reverse?tiles.reverse():tiles)
    const selected=c.people.slice(1)
    assert.equal(selected.length,5)
    assert.ok(selected.every(a=>a.p.distanceTo(p)<8))
    runs.push(selected.map(a=>a.resident.seed))
    const protectedActor=selected[0]
    arena.physics.ray=start=>start.x===protectedActor.p.x&&start.z===protectedActor.p.z?{obj:b}:null
    assert.equal(c.impact(p,8,9,null,first),4)
    assert.ok(!old.dead&&!protectedActor.dead)
    assert.equal(c.impact(p,8,9,null,first),0)
    assert.equal(score.fatalities.civilian,4)
  }
  assert.deepEqual(runs[0],runs[1])
})

test('EVA-04 the opening wave reaches eligible residents only after the arena rebuilds the damaged shell',()=>{
  const {arena,c,score}=fixture()
  let rebuilt=false
  arena.falling=[]
  arena.emit=arena.shock=()=>{}
  arena.wound=(tower,tiles)=>c.uncover(tower,tiles)
  arena.rebuild=()=>{rebuilt=true}
  arena.physics.ray=()=>rebuilt?null:{obj:{kind:'tower'}}
  Arena.prototype.blast.call(arena,vec(28,22,41),9.65,vec(0,0,-1))
  assert.equal(c.people.length,5)
  assert.equal(score.fatalities.civilian,5)
  assert.ok(c.people.every(a=>a.dead&&a.resident.status==='dead'))
  assert.ok(!arena.openingImpact)
})
