import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Arena} from '../src/game/arena.js'
import {Physics,stepSize} from '../src/game/physics.js'
import {deposit,settleRuins,MAX_RUINS} from '../src/game/ruins.js'
import {foundationParts,ruinParts} from '../src/game/ruin-model.js'
import {MAX_RUBBLE} from '../src/game/debris.js'
import {breakTile} from '../src/game/structure.js'
import {vec,ID,EDGE,UP} from '../src/game/common.js'

await Physics.ready()
const down=vec(0,-1)
function empty(t){
  const physics=new Physics()
  t.after(()=>physics.dispose())
  return {physics,ruins:[],ruinOwners:new Set(),settling:new Set(),ruinRevision:0,time:0,city:{towers:[]}}
}
function settle(a){
  for(let i=0;i<500&&a.settling.size;i++){
    a.time+=.125
    settleRuins(a)
  }
  assert.equal(a.settling.size,0)
}

test('terraces grow up from an impact, support a rigid body and can be climbed on foot',t=>{
  const a=empty(t)
  const r=deposit(a,vec(0,0,20),150)
  assert.equal(r.steps.length,1)
  const seed=r.seed
  settle(a)
  assert.equal(r.seed,seed)
  assert.equal(r.steps.length,r.goal)
  assert.ok(r.s.y>2)
  let base=r.p.y
  for(const step of r.steps){
    assert.ok(Math.abs(step.p.y-step.s.y*.5-base)<1e-5)
    assert.ok(step.s.y<.38&&step.s.x>0&&step.s.z>0)
    base+=step.s.y
  }
  const hit=a.physics.ray(vec(0,12,20),down)
  assert.ok(hit.obj===r)
  assert.equal(Arena.prototype.grab.call(a,vec(0,12,20),down),false)
  assert.ok(Math.abs(hit.p.y-base)<.002)
  const eye=vec(-r.s.x/2-2,1.67,20)
  for(let i=0;i<100&&eye.x<0;i++)a.physics.move(eye,vec(.13,-.018))
  assert.ok(eye.x>=0&&Math.abs(eye.y-base-1.67)<.1)
  const box={kind:'rubble',rubble:true,p:vec(0,9,20),s:vec(1,1,1),q:ID}
  a.physics.attach(box)
  for(let i=0;i<180;i++)a.physics.step()
  a.physics.read(box)
  assert.ok(Math.abs(box.p.y-base-.5)<.05)
})

test('airborne, offshore and standing-building impacts cannot form unsupported heaps',t=>{
  const a=empty(t)
  a.city.towers.push({x:28,z:28,w:26,d:26,rows:[{}]})
  for(const pos of [vec(0,15,0),vec(28,.22,28),vec(EDGE+3,0,0),vec(0,-2,0)])assert.ok(!deposit(a,pos,180))
  assert.equal(a.ruins.length,0)
  const r=deposit(a,vec(EDGE-1,0,0),180)
  assert.ok(r.p.x+r.s.x*.5<=EDGE-1)
  const b=deposit(a,vec(15,.22,28),180)
  assert.ok(b.p.x+b.s.x*.5<15)
})

test('repeat landings merge, and a full map retains earlier solid piles without stale colliders',t=>{
  const a=empty(t)
  const first=deposit(a,vec(0,0,0),50)
  const count=first.goal
  assert.ok(deposit(a,vec(2,0,2),140)===first)
  assert.ok(first.goal>count)
  for(let i=0;i<MAX_RUINS+16;i++)deposit(a,vec(-195+i%14*30,0,-195+Math.floor(i/14)*30),25)
  settle(a)
  assert.equal(a.ruins.length,MAX_RUINS)
  assert.ok(a.physics.ray(vec(0,18,0),down).obj===first)
  assert.equal(a.physics.scene.colliders.len(),a.physics.targets.size+1)
  assert.ok(a.ruinRevision<=MAX_RUINS*14)
})

test('a section shattered in midair only deposits masonry where the wreckage finally lands',t=>{
  const a=new Arena()
  t.after(()=>a.dispose())
  const section={kind:'section',active:true,rubble:true,s:vec(8,5,8),p:vec(0,20,36),q:ID,
    parts:[],masonry:{tower:a.city.towers[0],volume:42}}
  a.addRubble(section,vec(0,-10,-14),false)
  a.split(section)
  assert.equal(a.ruins.length,0)
  const input={origin:vec(4,51,96),dir:UP}
  // It may bounce off a car that was leaving the scene before it settles.
  for(let i=0;i<300&&!a.ruins.length;i++)a.step(stepSize,input)
  assert.equal(a.ruins.length,1)
  assert.ok(a.ruins[0].p.z<30&&a.ruins[0].p.y===0)
})

test('a ground floor collapse leaves immovable masonry after the loose rubble budget rolls over',t=>{
  const a=new Arena()
  t.after(()=>a.dispose())
  const b=a.city.towers.find(b=>b.rows.length>=12&&b.rows.length<16)
  const row=b.rows[0]
  for(const tile of row.tiles)breakTile(row,tile)
  a.wound(b,row.tiles,vec(b.x,2,b.z),'cut')
  const input={origin:vec(3,55,96),dir:UP}
  for(let i=0;i<300;i++)a.step(stepSize,input)
  assert.equal(b.rows.length,0)
  const site=a.ruins.find(r=>r.p.x===b.x&&r.p.z===b.z)
  assert.ok(site&&site.s.y>1)
  const foundation=foundationParts(b,0)
  assert.ok(foundation[0].s.x===b.w&&foundation[0].s.z===b.d)
  assert.ok(foundationParts(b,0)===foundation)
  for(const detail of [0,1,2]){
    const debris=ruinParts(site,detail)
    assert.ok(debris.length>0&&ruinParts(site,detail)===debris)
    for(const piece of [...debris,...foundationParts(b,detail)]){
      assert.ok([...piece.p.toArray(),...piece.s.toArray(),...piece.q.toArray()].every(Number.isFinite))
      assert.ok(piece.s.x>0&&piece.s.y>0&&piece.s.z>0)
    }
  }
  // The whole building came straight down, so its rubble is in one heap that
  // is far higher and wider than that of a single storey.
  assert.ok(site.heap&&site.volume>1000&&site.s.x>b.w&&site.s.y>5)
  for(let i=0;i<MAX_RUBBLE+20;i++){
    a.addRubble({kind:'rubble',rubble:true,active:true,p:vec(i%20,3,Math.floor(i/20)),q:ID,s:vec(.3,.3,.3)},vec(),false)
  }
  assert.ok(a.rubble.size<=MAX_RUBBLE)
  a.time+=3600
  for(let i=0;i<45;i++)a.step(stepSize,input)
  assert.ok(a.ruins.includes(site)&&site.colliders.every(c=>c.isValid()))
  const hit={p:site.p.clone().addScaledVector(UP,site.s.y),obj:site,normal:UP}
  a.cut(hit,down)
  a.blast(hit.p,4,down,hit)
  a.activate(site)
  assert.ok(!site.body&&!a.active.has(site))
  assert.equal(a.physics.scene.colliders.len(),a.physics.targets.size+1)
})
