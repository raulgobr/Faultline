import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Arena} from '../src/game/arena.js'
import {Physics,stepSize} from '../src/game/physics.js'
import {Score} from '../src/game/score.js'
import {makeTower} from '../src/game/district.js'
import {breakTile,shear,weakestJoint} from '../src/game/structure.js'
import {frameOf} from '../src/game/block.js'
import {launch} from '../src/game/collapse.js'
import {MAX_RUBBLE} from '../src/game/debris.js'
import {deposit,settleRuins} from '../src/game/ruins.js'
import {ID,MAT,FORWARD,part,rot,seeded,vec} from '../src/game/common.js'

await Physics.ready()
function site(t){
  const b=makeTower(0,0,5,5,9,1,seeded(10),12)
  b.kind='tower'
  b.floorsAtStart=b.rows.length
  const a=Object.assign(Object.create(Arena.prototype),{
    city:{towers:[b]},physics:new Physics(),score:new Score(),objects:[],active:new Set(),rubble:new Set(),
    changed:new Set(),ruins:[],ruinOwners:new Set(),settling:new Set(),falling:[],revision:0,ruinRevision:0,
    emit(){},random:seeded(445),time:1
  })
  t.after(()=>a.physics.dispose())
  a.physics.rebuild(b)
  return {a,b}
}
const originTower={index:14}
function stone(a,p,v,mass=.03,width=.26){
  const slab=part(0,0,0,width,width,width,0x8e8477,MAT.WALL)
  const o={kind:'rubble',active:true,rubble:true,originTower,p,q:ID,s:slab.s,parts:[slab],mass}
  a.addRubble(o,v,false)
  return o
}
function advance(a,n){
  let sliding=0
  for(let i=0;i<n;i++){
    a.time+=stepSize
    for(const o of a.active){
      o.beforeV=o.body.linvel()
      o.beforeW=o.body.angvel()
      o.speedBefore=Math.hypot(o.beforeV.x,o.beforeV.y,o.beforeV.z)
    }
    const hits=a.physics.step()
    for(const o of a.active)a.physics.read(o)
    for(const [x,y,hit] of hits){
      if(hit.ongoing)sliding++
      a.resolve(x,y,hit)
    }
    a.rebuild()
  }
  return sliding
}

test('a fast light roof chip leaves a precise scar, a slow resting chip cannot erode the building',t=>{
  const {a,b}=site(t)
  const row=b.rows[4],front=row.tiles[14]
  const chip=stone(a,vec(0,front.p.y,14),vec(0,0,-12))
  chip.roofSpall=true
  advance(a,12)
  assert.ok(front.alive&&front.debrisMarks===1&&front.impactWear>0&&front.impactWear<.15)
  assert.ok(front.parts.some(p=>p.glassEdge)&&front.parts.some(p=>p.spall))
  assert.ok(!row.tiles.some(o=>o!==front&&o.impactWear))
  const wear=front.impactWear
  advance(a,24)
  assert.equal(front.impactWear,wear)
  const other=row.tiles[9]
  stone(a,vec(other.p.x,other.p.y,13.2),vec(0,0,-.8),.05)
  advance(a,10)
  assert.ok(!other.impactWear)
  assert.equal(a.score.total,0)
})

test('scraping a second bay transfers wear once per touched bay, renewed contact can deepen the chip',t=>{
  const {a,b}=site(t)
  const row=b.rows[4],left=row.tiles[9],center=row.tiles[14]
  // Pressed on firmly enough to stay against the wall past the second bay.
  const o=stone(a,vec(-3.3,left.p.y,13.15),vec(16,0,-1.1),.45)
  o.body.setAngvel(vec(),true)
  const count=advance(a,10)
  assert.ok(count>0)
  assert.ok(left.impactWear>0&&center.impactWear>0)
  assert.ok(left.debrisMarks===1&&center.debrisMarks===1)
  const first=center.impactWear
  // Separate in the solver, wait and strike the same member a second time.
  o.body.setTranslation(vec(0,center.p.y,16),true)
  o.body.setLinvel(vec(),true)
  advance(a,12)
  o.body.setLinvel(vec(0,0,-8),true)
  advance(a,24)
  assert.ok(center.debrisMarks===2&&center.impactWear>first&&center.alive)
  assert.ok(!row.scar)
})

test('a real heavy slab hits its exact facade, splits and transfers the chain to its mobile remnants',t=>{
  const {a,b}=site(t)
  const row=b.rows[3],front=row.tiles[19]
  const size=vec(1.7,.76,1.3)
  const chain=a.score.beginChain()
  const slab={kind:'section',active:true,rubble:true,originTower,chain,
    s:size,p:vec(front.p.x,front.p.y,16),q:ID,mass:10,spawned:0,armAt:0,breakAt:3,
    masonry:{tower:originTower,volume:9,chain},parts:[part(0,0,0,size.x,size.y,size.z,0x847465,MAT.WALL)]}
  const impacts=[]
  a.emit=(k,p,power)=>{if(k==='slabLand')impacts.push({p,power})}
  a.addRubble(slab,vec(0,0,-20),false)
  advance(a,10)
  assert.ok(!front.alive&&row.scar>1)
  assert.ok(!slab.body&&impacts.length===1&&impacts[0].power>1000)
  assert.ok(Math.abs(impacts[0].p.x-front.p.x)<size.x)
  const survivor=[...a.rubble].find(o=>o.masonry?.tower===originTower)
  assert.ok(survivor&&survivor.originTower===originTower&&survivor.chain===chain)
  assert.ok([...a.rubble].some(o=>o!==survivor&&o.originTower===originTower&&o.chain===chain))
  assert.ok(row.tiles[15].alive)
})

test('loose post-split masonry breaks a facing bay, retaining its original chain on secondary failure',t=>{
  const {a,b}=site(t)
  const row=b.rows[1],front=row.tiles[14],chain=a.score.beginChain()
  for(const tile of row.tiles)if(tile.j===0||tile.i===0&&tile.j<4)breakTile(row,tile)
  a.physics.rebuild(b)
  assert.ok(!weakestJoint(b))
  const chip=stone(a,vec(front.p.x,front.p.y,16),vec(0,0,-28),5,.8)
  chip.chain=chain
  chip.breakUntil=a.time+.8
  advance(a,12)
  assert.ok(!front.alive)
  assert.ok(b.failure?.chain===chain)
  assert.ok(a.score.counts.tower===0)
})

test('a growing pile only stresses projecting posts that reach its toe, never a remote wall',t=>{
  const {a,b}=site(t)
  const r=deposit(a,vec(-2,0,17),260,originTower)
  assert.ok(r)
  for(let i=0;i<30;i++){a.time+=.18;settleRuins(a)}
  const row=b.rows[0],front=row.tiles[14]
  assert.ok(front.alive&&front.impactWear>0&&front.impactWear<.21)
  assert.ok(row.tiles.filter(tile=>tile.impactWear).every(tile=>tile.j===4))
  const value=front.impactWear
  for(let i=0;i<180;i++){a.time+=.2;settleRuins(a)}
  assert.equal(front.impactWear,value)
})

test('a falling block lands on the crest of a real heap, not on the street, and none of its masonry is lost',t=>{
  const {a}=site(t)
  const r=deposit(a,vec(54,0,0),250,originTower)
  for(let i=0;i<30;i++){a.time+=.15;settleRuins(a)}
  const top=r.p.y+r.s.y,banked=()=>a.ruins.reduce((v,r)=>v+r.volume,0)
  const source=makeTower(54,0,3,3,4,1,seeded(10),19)
  const cut=source.rows[0]
  for(const tile of cut.tiles)breakTile(cut,tile)
  const s=shear(source,weakestJoint(source),vec(70))
  s.p.set(54,s.s.y*.5+top+.05,0)
  s.velocity.set(0,-16,0)
  s.frame=frameOf(s)
  const volume=s.materialVolume,before=banked(),blows=[]
  a.emit=(kind,p,size,dir,o)=>{if(kind==='chunkHit')blows.push({p,o})}
  launch(a,s)
  for(let i=0;i<240&&a.falling.length;i++){
    a.time+=stepSize
    a.advanceFalls(stepSize)
    settleRuins(a)
  }
  assert.ok(blows.length>0&&!a.falling.length&&!s.body)
  assert.ok(Math.abs(blows[0].p.y-top)<.5&&blows[0].o.speed>14&&blows[0].o.mass>100)
  const loose=[...a.rubble].reduce((v,o)=>v+(o.masonry?.volume??0),0)
  const waiting=(source.spoil??0)+(source.cellar??0)+(a.debris??[]).reduce((v,q)=>v+(q.obj?.masonry.volume??0),0)
  assert.ok(Math.abs(loose+waiting+banked()-before-volume)<1e-6)
})

test('two colliding spans cause one pressure pulse while both material loads remain distinct',t=>{
  const {a}=site(t)
  const sections=[1,-1].map(side=>{
    const b=makeTower(50+7.8*side,0,3,3,6,1,seeded(10),15+side)
    const row=b.rows[0]
    for(const tile of row.tiles)breakTile(row,tile)
    const s=shear(b,weakestJoint(b),vec(50))
    s.velocity.set(-8*side,-4,0)
    s.spin=0
    a.physics.attach(s,true)
    a.falling.push(s)
    return s
  })
  const counts={impact:0,dust:0,shatter:0,shock:0}
  a.shock=()=>counts.shock++
  a.emit=k=>{if(k in counts)counts[k]++}
  a.crash(sections[0],vec(50,14,0),sections[1],vec(1),16)
  assert.ok(!a.falling.length&&counts.shock===1&&counts.impact===1&&counts.dust===1)
  assert.equal(counts.shatter,2)
  for(const s of sections){
    const parts=[...a.rubble].filter(o=>o.masonry?.tower===s.tower)
    assert.ok(parts.length>1&&!s.body)
    assert.ok(Math.abs(parts.reduce((v,o)=>v+o.masonry.volume,0)-s.materialVolume)<1e-6)
  }
})

test('a real opening collapse carries fragments into another building and stays within the loose body cap',t=>{
  const a=new Arena()
  t.after(()=>a.dispose())
  const origin=vec(3,66,96),dir=FORWARD.clone().applyQuaternion(rot(-.35,-.335))
  const source=a.physics.ray(origin,dir).obj
  const touched=new Set()
  for(let i=0;i<360;i++){
    a.step(stepSize,{origin,dir,fire:i<36})
    a.score.tick(stepSize)
    for(const obj of a.rubble){
      if(obj.originTower===source&&obj.lastStrike&&obj.chain){
        const tile=obj.lastStrike.tile
        if(Math.abs(tile.p.x-source.x)>source.w*.5||Math.abs(tile.p.z-source.z)>source.d*.5)touched.add(tile)
      }
    }
    assert.ok(a.rubble.size<=MAX_RUBBLE)
  }
  assert.ok(touched.size>0&&[...touched].some(t=>t.impactWear>0))
  assert.ok(a.score.chain?.buildings>=2)
  const floors=a.city.towers.reduce((n,b)=>n+b.floorsAtStart-b.rows.length,0)
  assert.ok(floors===a.score.counts.floors)
})
