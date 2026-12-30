import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Arena} from '../src/game/arena.js'
import {Physics,stepSize} from '../src/game/physics.js'
import {makeTower} from '../src/game/district.js'
import {H,seeded,vec} from '../src/game/common.js'
import {breakTile,shear,weakestJoint} from '../src/game/structure.js'
import {frameOf} from '../src/game/block.js'
import {launch} from '../src/game/collapse.js'
import {bayLoad} from '../src/game/masonry.js'
import {startCell} from '../src/game/front.js'
import {heap,settleRuins} from '../src/game/ruins.js'
import {Score} from '../src/game/score.js'

await Physics.ready()

// Just enough of an arena for severed blocks, stumps and piles.
function site(t,...towers){
  const events=[],hits=[]
  const a=Object.assign(Object.create(Arena.prototype),{
    city:{towers},physics:new Physics(),score:new Score(),objects:[],active:new Set(),rubble:new Set(),
    changed:new Set(),ruins:[],ruinOwners:new Set(),settling:new Set(),falling:[],bridges:[],revision:0,ruinRevision:0,
    emit(kind,p,size,dir,obj){events.push({kind,p,size,dir,obj})},random:seeded(445),time:1
  })
  const wound=a.wound
  a.wound=function(b,...rest){hits.push(b);return wound.call(this,b,...rest)}
  t.after(()=>a.physics.dispose())
  for(const b of towers)a.physics.rebuild(b)
  const run=n=>{for(let i=0;i<n;i++){a.time+=stepSize;a.advanceFalls(stepSize);settleRuins(a)}}
  return {a,events,hits,run}
}
const tower=(x=0,levels=12,index=12)=>{
  const b=makeTower(x,0,5,5,levels,1,seeded(10),index)
  b.kind='tower'
  b.floorsAtStart=levels
  return b
}
// Take a storey out and let the part above it go.
function sever(b,f){
  for(const tile of b.rows[f].tiles)breakTile(b.rows[f],tile)
  return shear(b,weakestJoint(b),vec(60,30,0))
}
const masonry=b=>b.rows.reduce((v,r)=>v+r.tiles.reduce((n,t)=>n+(t.alive?bayLoad(b,t).volume:0),0),0)
const loose=(a,b)=>[...a.rubble].reduce((v,o)=>v+(o.masonry?.volume??0),0)+(a.debris??[]).reduce((v,q)=>v+(q.obj?.masonry.volume??0),0)+
  a.ruins.reduce((v,r)=>v+r.volume,0)+(b.spoil??0)+(b.cellar??0)+[...b.lobes?.values()??[]].reduce((v,l)=>v+l.volume,0)

test('a front that starts again on a stump settles without the seam it once began with',t=>{
  const b=tower(0,6),{a,run}=site(t,b)
  a.time=9
  b.front={time:0,chain:1,dir:vec(1)}
  run(2)
  assert.ok(!b.front&&b.rows.length===6&&b.rows.at(-1).torn)
  const count=b.rows.at(-1).tiles[0].parts.length
  b.front={time:0,chain:1,dir:vec(1)}
  run(2)
  assert.equal(b.rows.at(-1).tiles[0].parts.length,count,'the same columns are not torn off twice')
})

test('a delayed failure is looked at again when its storey is gone by then',t=>{
  const b=tower(0,8),{a,run}=site(t,b)
  const joint={row:b.rows[6],dir:vec(1),delay:.1,failure:.2,eccentricity:1}
  b.rows.length=4
  b.top=b.base+4*H
  b.failure={joint,source:vec(),at:0}
  run(3)
  assert.ok(!b.failure&&b.rows.length===4&&b.top===b.base+4*H&&!a.falling.length)
  // A storey that really is too weak still goes.
  for(const tile of b.rows[1].tiles)if(tile.i)breakTile(b.rows[1],tile)
  b.failure={joint,source:vec(30),at:0}
  run(1)
  assert.ok(b.rows.length===1&&a.falling.length===1)
})

test('a block that shatters lets go of the bays it was crushing, and all of their rubble comes out',t=>{
  const b=tower(0,9),all=masonry(b),{a,run}=site(t,b)
  const s=sever(b,5),cut=all-masonry(b)-s.materialVolume
  launch(a,s)
  s.frame=frameOf(s)
  const row=b.rows.at(-1)
  for(const tile of row.tiles.slice(0,8))startCell(a,b,row,tile,s)
  assert.equal(b.crushing.size,8)
  a.crash(s,s.p.clone(),null,vec(0,1),12)
  assert.ok(!s.body&&!a.falling.length&&!b.crushing.size&&b.front)
  assert.ok(Math.abs(loose(a,b)+masonry(b)-(all-cut))<1e-6)
  run(90)
  assert.ok(!b.front,'the stump is inspected afterwards')
})

test('a block at rest does not keep the front of its stump open, and wakes when one of its bays is lost',t=>{
  const b=tower(0,12),{a,run}=site(t,b)
  const s=sever(b,8)
  s.p.y-=H-.04
  s.frame=frameOf(s)
  launch(a,s)
  run(90)
  assert.ok(s.hanging)
  const row=b.rows.at(-1),tile=row.tiles.find(t=>t.alive)
  startCell(a,b,row,tile,s)
  b.front={time:a.time,chain:1,dir:vec(1)}
  s.hanging.supports=[]
  run(40)
  assert.ok(s.hanging&&b.crushing.size>0&&!b.front)
  s.stale=true
  run(1)
  assert.ok(!s.hanging)
})

test('a building thrown against another breaks into it as deep as its energy allows and is slowed by that',t=>{
  const blow=speed=>{
    const b=tower(0,12),near=tower(40,12,13),{a,hits,run}=site(t,b,near)
    const s=sever(b,4),before=masonry(near)
    s.p.x=40-26*.5-s.s.x*.5+.02
    s.p.y=26
    s.velocity.set(speed,0,0)
    s.frame=frameOf(s)
    launch(a,s)
    run(2)
    return {broken:before-masonry(near),slower:speed-s.velocity.x,hit:hits.includes(near)}
  }
  const soft=blow(4),hard=blow(14)
  assert.ok(soft.hit&&hard.hit)
  assert.ok(hard.broken>soft.broken*1.5&&hard.broken<masonry(tower())*.5)
  assert.ok(hard.slower>.5&&hard.slower<14)
})

test('a heap is as big as the masonry in it, keeps a climbable slope and turns down what does not fit',t=>{
  const b=tower(),{a,run}=site(t,b)
  b.rows=[]
  const taken=heap(a,b,'centre',vec(),b.w+12,b.d+11,1500,1)
  assert.equal(taken,1500)
  run(600)
  const [r]=a.ruins,bulk=r.steps.reduce((v,{s})=>v+s.x*s.y*s.z,0)
  assert.ok(a.ruins.length===1&&!a.settling.size)
  assert.ok(Math.abs(bulk/1500-2.7)<.45)
  for(let i=1;i<r.steps.length;i++){
    assert.ok(r.steps[i].s.y<.36&&r.steps[i-1].s.x-r.steps[i].s.x>.6)
  }
  const more=heap(a,b,'centre',vec(),b.w+12,b.d+11,5000,1)
  assert.ok(more<5000&&Math.abs(r.volume-r.room)<1e-6)
  assert.equal(heap(a,b,'centre',vec(),b.w+12,b.d+11,50,1),0)
})
