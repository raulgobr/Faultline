import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Arena} from '../src/game/arena.js'
import {Physics,halfExtent} from '../src/game/physics.js'
import {makeTower} from '../src/game/district.js'
import {breakTile,shear,weakestJoint} from '../src/game/structure.js'
import {deposit,settleRuins} from '../src/game/ruins.js'
import {ruinParts} from '../src/game/ruin-model.js'
import {vec,seeded,ID,MAT,UP,H,EDGE} from '../src/game/common.js'

await Physics.ready()
const down=vec(0,-1),office={index:4,shade:0x546d84,style:1}
const brick={index:8,shade:0x986047,residential:true,style:4}
function site(t,withTower=false){
  const physics=new Physics(),a={physics,city:{towers:[]},time:0,ruinOwners:new Set(),ruins:[],
    ruinRevision:0,settling:new Set(),land:Arena.prototype.land,pointSpeed:Arena.prototype.pointSpeed,
    collision:Arena.prototype.collision,resolve:Arena.prototype.resolve,emit(){}}
  t.after(()=>physics.dispose())
  if(withTower){
    const b=makeTower(0,0,5,5,6,1,seeded(10),12)
    b.kind='tower'
    b.crown=[]
    a.city.towers.push(b)
    physics.rebuild(b)
  }
  return a
}
function settle(a){
  for(let n=0;n<100&&a.settling.size;n++){
    a.time+=.125
    settleRuins(a)
  }
  assert.ok(!a.settling.size)
}

test('R004 a real soft contact deposits on a roof and keeps all levels above the load-bearing slab',t=>{
  const a=site(t,true),b=a.city.towers[0]
  const piece={kind:'rubble',q:ID,p:vec(0,b.top+.49,0),s:vec(.6,.32,.6),
    masonry:{volume:8,tower:office},active:true,rubble:true}
  a.physics.attach(piece)
  for(let n=0;n<60&&!a.ruins.length;n++){
    piece.beforeV=piece.body.linvel()
    piece.beforeW=piece.body.angvel()
    const contacts=a.physics.step()
    a.physics.read(piece)
    for(const [x,y,hit] of contacts)a.resolve(x,y,hit)
  }
  assert.ok(!piece.masonry&&a.ruins.length===1)
  a.physics.remove(piece)
  settle(a)
  const r=a.ruins[0]
  assert.ok(r.elevated&&Math.abs(r.p.y-b.top)<.001&&r.steps.length===3)
  assert.ok(r.support.tile===b.rows.at(-1).tiles[12])
  const crown=a.physics.ray(vec(0,b.top+4),down)
  assert.ok(crown.obj===r&&Math.abs(crown.p.y-b.top-r.s.y)<.002)
  for(const detail of [0,1,2]){
    const parts=ruinParts(r,detail)
    assert.ok(parts.some(p=>Math.abs(p.p.y-p.s.y*.5-r.p.y)<1e-5))
    for(const p of parts){
      for(const [k,n] of [['x',vec(1)],['y',UP],['z',vec(0,0,1)]]){
        const margin=p.shape==='rock'||p.shape==='glass'?1.16:1
        const half=halfExtent(p.s,p.q,n)*margin
        if(k==='y')assert.ok(p.p.y-half>=r.p.y-.00001)
        else assert.ok(Math.abs(p.p[k]-r.p[k])+half<=r.s[k]*.5+.00001)
      }
    }
  }
  const eye=vec(-4,b.top+1.67)
  for(let i=0;i<50&&eye.x<0;i++)a.physics.move(eye,vec(.13,-.018))
  assert.ok(eye.x>=0&&Math.abs(eye.y-r.p.y-r.s.y-1.67)<.1)
})

test('R004 a roof chip catches on an exposed lower storey, never on a ceiling underside or a vacant cell',t=>{
  const a=site(t,true),b=a.city.towers[0],top=b.rows.at(-1),below=b.rows.at(-2)
  const at=vec(0,b.top-H)
  const o={p:at.clone().add(UP),masonry:{volume:14,tower:office}}
  a.land(o,at,b,1)
  assert.ok(o.masonry&&!a.ruins.length)
  breakTile(top,top.tiles[12])
  a.physics.rebuild(b)
  for(const [p,normal] of [[at,-1],[at,0],[vec(0,b.top),1],[vec(0,b.top-2),1]])a.land(o,p,b,normal)
  assert.ok(o.masonry&&!a.ruins.length)
  a.land(o,at,b,1)
  assert.ok(!o.masonry&&a.ruins[0].support.row===below)
  const r=a.ruins[0]
  assert.ok(a.physics.freshSteps.length)
  const handles=r.colliders.map(c=>c.handle)
  b.rows.splice(below.f)
  a.physics.rebuild(b)
  settleRuins(a)
  assert.ok(!a.ruins.length&&!a.settling.size&&!a.physics.freshSteps.length)
  assert.ok(handles.every(k=>!a.physics.targets.has(k)))
  assert.ok(a.physics.ray(vec(0,b.top+1),down).p.y<at.y-3)
})

test('R004 a tower impact leaves material at the broken roof edge after recycling, then drops it on severance',t=>{
  const a=new Arena()
  t.after(()=>a.dispose())
  const b=a.city.towers.find(o=>o.rows.length<=13&&o.nx>=5&&o.nz>=5)
  assert.ok(b)
  const source=makeTower(b.x,b.z,5,5,26,1,seeded(10),101)
  const cut=source.rows[20]
  for(const tile of cut.tiles)breakTile(cut,tile)
  const high=shear(source,weakestJoint(source),vec(source.x+12,82,source.z))
  high.velocity.set(0,-8,0)
  high.spin=0
  const at=vec(b.x,b.top,b.z-b.d*.5+1)
  high.p.copy(at).addScaledVector(UP,high.s.y*.5)
  a.falling.push(high)
  a.physics.attach(high,true)
  a.crash(high,at,b,UP)
  a.rebuild()
  settle(a)
  const r=a.ruins.find(r=>r.elevated)
  assert.ok(r&&r.support.tile.alive&&r.support.building===b)
  assert.ok(r.materials[0].tower===source&&r.volume>1&&r.volume<=10)
  for(let i=0;i<225;i++){
    const o={kind:'rubble',rubble:true,active:true,p:vec(i%15,3,Math.floor(i/15)),q:ID,s:vec(.3,.3,.3)}
    a.addRubble(o,vec(),false)
  }
  a.time+=3600
  settleRuins(a)
  assert.ok(a.ruins.includes(r)&&r.colliders.every(c=>c.isValid()))
  const {tile,row}=r.support
  const count=a.ruinRevision
  breakTile(row,tile)
  a.wound(b,[tile],tile.p,'grab')
  a.rebuild()
  const fallen=[...a.rubble].filter(o=>o.masonry?.tower===source&&o.p.distanceTo(r.p)<1.4)
  assert.ok(fallen.length===2&&fallen.every(o=>o.body.isDynamic()&&o.body.linvel().y<0))
  assert.ok(Math.abs(fallen.reduce((v,o)=>v+o.masonry.volume,0)-r.volume)<1e-6)
  assert.ok(!r.collider&&!a.ruins.includes(r)&&a.ruinRevision>count)
  assert.ok(![...a.physics.targets.values()].includes(r))
  assert.ok(a.physics.targets.size+1===a.physics.scene.colliders.len())
})

test('R026 a saturated curb heap spreads onto two free sides while its original crest remains unchanged',t=>{
  const a=site(t)
  const at=vec(0,0,20)
  const r=deposit(a,at,795,office)
  settle(a)
  assert.equal(r.steps.length,r.limit)
  const height=r.s.y,top=r.steps.at(-1)
  const area=()=>a.ruins.reduce((v,r)=>v+r.s.x*r.s.z,0)
  let footprint=area()
  const obstruction={x:r.s.x*.5+5,z:20,w:10,d:24,rows:[{}]}
  a.city.towers.push(obstruction)
  for(const added of [60,80]){
    const hit=top.p.clone().addScaledVector(UP,top.s.y*.5)
    assert.ok(deposit(a,hit,added,office,r)===r)
    settle(a)
    assert.ok(r.s.y===height&&top===r.steps.at(-1)&&area()>footprint)
    footprint=area()
    const apron=a.ruins.at(-1)
    assert.ok(apron.apron&&apron.steps.length<=5)
    assert.ok(apron.p.x+apron.s.x*.5<=obstruction.x-5)
    assert.ok(a.physics.ray(apron.p.clone().addScaledVector(UP,10),down).obj===apron)
    assert.ok(Math.abs(apron.p.x)+apron.s.x*.5<EDGE&&Math.abs(apron.p.z)+apron.s.z*.5<EDGE)
  }
  assert.ok(Math.abs(a.ruins.reduce((v,r)=>v+r.volume,0)-935)<.00001)
})

test('R027 new brick and original curtain wall fragments share a mixed deposit at each viewing distance',t=>{
  const a=site(t),at=vec(0,0,8)
  const r=deposit(a,at,150,office)
  settle(a)
  const base=r.steps[0],old=ruinParts(r,1)
  assert.ok(deposit(a,at,73,brick)===r)
  settle(a)
  assert.ok(base.finish.tower===office&&r.latest.tower===brick)
  assert.ok(r.materials.length===2&&r.materials[1].volume===73)
  assert.ok(ruinParts(r,1)!==old)
  for(const level of [0,1,2]){
    const parts=ruinParts(r,level)
    assert.ok(parts.some(p=>p.mat===MAT.BRICK&&p.color===brick.shade))
    assert.ok(parts.some(p=>p.mat===MAT.GLASS&&p.color===office.shade))
    assert.ok(parts.some(p=>p.mat===MAT.CONCRETE||p.mat===MAT.WALL))
    assert.ok(ruinParts(r,level)===parts)
  }
})
