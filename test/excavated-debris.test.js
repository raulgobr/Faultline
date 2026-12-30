import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Physics} from '../src/game/physics.js'
import {Craters} from '../src/game/craters.js'
import {ID,seeded,vec} from '../src/game/common.js'
import {deposit,settleRuins} from '../src/game/ruins.js'
import {ruinParts} from '../src/game/ruin-model.js'
import {breakTile,shear,weakestJoint} from '../src/game/structure.js'
import {advanceBlocks} from '../src/game/crush-front.js'
import {frameOf,refresh} from '../src/game/block.js'
import {footing} from '../src/game/footing.js'
import {makeTower} from '../src/game/district.js'

await Physics.ready()
const down=vec(0,-1)
function site(t){
  const physics=new Physics(),a={physics,city:{towers:[]},time:0,ruinOwners:new Set(),ruins:[],
    ruinRevision:0,settling:new Set()}
  t.after(()=>physics.dispose())
  a.craters=new Craters(a)
  return a
}
function settle(a){
  for(let n=0;n<100;n++){
    a.time+=.125
    settleRuins(a)
    if(!a.settling.size)return
  }
  assert.fail('Rubble did not finish settling')
}
const top=r=>r.p.y+r.s.y
function attached(a,r){
  let base=r.p.y
  for(const t of r.steps){
    assert.ok(Math.abs(t.p.y-t.s.y*.5-base)<1e-5)
    base+=t.s.y
  }
  assert.ok(Math.abs(base-top(r))<1e-5)
  for(let dx=-.5;dx<=.5;dx+=.083)for(let dz=-.5;dz<=.5;dz+=.083){
    const height=a.craters.heightAt(r.p.x+dx*r.s.x,r.p.z+dz*r.s.z)??0
    assert.ok(r.p.y<=height+.001)
  }
  assert.ok(a.physics.scene.colliders.len()===a.physics.targets.size+1)
}

test('a crater under a compacted pile lowers its geometry, collision and resting rigid body on each strike',t=>{
  const a=site(t)
  const r=deposit(a,vec(),78),remote=deposit(a,vec(88),12)
  settle(a)
  const block={kind:'rubble',q:ID,rubble:true,s:vec(.6,.56,.63),p:vec(0,top(r)+.5)}
  a.physics.attach(block)
  for(let i=0;i<190;i++)a.physics.step()
  a.physics.read(block)
  assert.ok(block.body.isSleeping())
  const other=remote.collider
  for(let j=0;j<2;j++){
    const old=r.colliders.slice(),parts=ruinParts(r,1)
    const start=top(r),y=block.p.y
    assert.ok(a.craters.hit(vec(0,a.craters.heightAt(0,0)??0),17))
    settle(a)
    assert.ok(top(r)<start-.8&&Math.abs(r.p.y-a.craters.heightAt(0,0))<.01)
    assert.ok(old.every(c=>!c.isValid())&&r.colliders.every(c=>c.isValid()))
    assert.ok(remote.collider===other&&r.volume===78&&ruinParts(r,1)!==parts)
    attached(a,r)
    const floor=a.physics.ray(vec(0,8),down,25)
    assert.ok(floor.obj===r&&Math.abs(floor.p.y-top(r))<.004)
    for(let i=0;i<160;i++)a.physics.step()
    a.physics.read(block)
    assert.ok(block.p.y<y-.8&&Math.abs(block.p.y-top(r)-.28)<.04)
  }
})

test('material only compacts on the real below-grade surface and follows a widening crater during growth',t=>{
  const a=site(t)
  a.craters.hit(vec(),17)
  const ground=a.physics.ray(vec(0,4),down,20)
  assert.ok(ground.p.y<-2&&!deposit(a,vec(),100))
  const r=deposit(a,ground.p,95)
  assert.ok(r&&Math.abs(r.p.y-ground.p.y)<.01)
  assert.ok(a.craters.hit(ground.p,13,false))
  settle(a)
  attached(a,r)
  const landed=a.physics.ray(vec(0,5),down,20)
  assert.ok(landed.obj===r&&Math.abs(landed.p.y-top(r))<.002)
  assert.ok(deposit(a,landed.p,3,null,r)===r)
})

test('a partially excavated shoulder fills its toe without moving a distant pile or leaving air beneath the rim',t=>{
  const a=site(t),r=deposit(a,vec(8.5),120)
  settle(a)
  const old=top(r)
  a.craters.hit(vec(),17)
  settle(a)
  assert.ok(top(r)<old-.01&&top(r)>old-1.6&&r.fill>.5)
  attached(a,r)
  const revision=r.revision,first=r.collider
  a.craters.hit(vec(150),17)
  settle(a)
  assert.ok(r.revision===revision&&r.collider===first)
})

test('a falling section enters a crater while a wide slab is caught by the surrounding lip',t=>{
  const a=site(t)
  a.craters.hit(vec(),17)
  // A severed block of 5 by 5 bays over the bowl, or only its middle column.
  function drop(keep,bottom){
    const b=makeTower(0,0,5,5,4,1,seeded(10),12)
    for(const tile of b.rows[0].tiles)breakTile(b.rows[0],tile)
    const s=shear(b,weakestJoint(b),vec(20))
    for(const row of s.layers)for(const tile of row.tiles)if(!keep(tile))breakTile(row,tile)
    refresh(s)
    s.p.y=bottom+s.s.y*.5
    s.frame=frameOf(s)
    // The solver reuses its contacts in the next step.
    return advanceBlocks([s],footing(a),1/60).map(c=>({at:c.at.clone(),depth:c.depth}))
  }
  const middle=tile=>tile.i===2&&tile.j===2
  assert.ok(!drop(middle,-1.7).length)
  const floor=drop(middle,-3.6),edge=drop(()=>true,.08)
  assert.ok(floor.length===1&&floor[0].at.y+floor[0].depth< -3)
  assert.ok(Math.abs(floor[0].at.y+floor[0].depth-a.craters.heightAt(0,0))<.01)
  assert.ok(edge.length>8&&edge.every(c=>Math.hypot(c.at.x,c.at.z)>5&&c.at.y+c.depth>.1))
})
