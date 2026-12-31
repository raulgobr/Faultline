import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Arena} from '../src/game/arena.js'
import {Physics,stepSize,halfExtent} from '../src/game/physics.js'
import {Score} from '../src/game/score.js'
import {TOOLS,UP,vec,seeded} from '../src/game/common.js'
import {createBridge} from '../src/game/bridge-model.js'
import {blockedPanel} from '../src/game/bridge-paths.js'
import {roads} from '../src/game/harbor.js'
import {crossingState} from '../src/map.js'

await Physics.ready()
const down=vec(0,-1)

// A single crossing uses the production attack, contact, scoring and
// motion paths. Remove traffic so each ray has a repeatable first hit.
function trial(run,k=0){
  const b=createBridge(k,roads[k])
  const a=Object.assign(Object.create(Arena.prototype),{
    physics:new Physics(),score:new Score(),city:{expanded:true,towers:[],props:[],fixed:[]},bridges:[b],
    lamps:[],cars:[],trafficGrid:{update(){}},objects:[],active:new Set(),rubble:new Set(),
    changed:new Set(),ruins:[],ruinOwners:new Set(),settling:new Set(),falling:[],revision:0,ruinRevision:0,
    projectiles:[],salvos:0,strikes:[],wells:[],meteors:[],cooldowns:TOOLS.map(()=>0),
    cutDelay:0,heat:0,overheat:0,held:null,random:seeded(10),time:0,emit(){}
  })
  function advance(n){
    for(let i=0;i<n;i++)a.step(stepSize,{origin:b.origin,dir:down})
  }
  function cut(u,origin,dir=down){
    assert.ok(a.physics.ray(origin,dir,12,null,true)?.obj===u)
    a.step(stepSize,{origin,dir,weapon:1,fire:true})
  }
  function cells(ids){
    for(const [panel,index] of ids){
      const u=b.deck[panel],c=u.cells[index]
      cut(u,c.p.clone().setY(4))
      assert.ok(!c.alive)
      advance(11)
    }
  }
  try{
    a.setupColliders()
    run({a,b,advance,cut,cells})
    assert.equal(a.physics.targets.size+1,a.physics.scene.colliders.len())
  }finally{a.dispose()}
}

test('BRI-01 only the isolated shoulder drops after its final cable breaks',()=>{
  for(const k of [0,1,2,3])trial(({a,b,cells,cut,advance})=>{
    const panel=b.deck[12],stay=panel.stays[0]
    const shoulder=panel.cells.slice(0,2).map(c=>c.p.clone().setY(3))
    const through=panel.cells[4].p.clone().setY(3)
    cells([[11,1],[12,2],[12,3],[13,0]])
    advance(120)
    assert.ok(stay.standing&&panel.standing&&!panel.failure)
    for(const p of shoulder)assert.ok(a.physics.ray(p,down,7)?.obj===panel&&b.surfaceAt(p,.8)!==null)
    const dir=vec(1).applyQuaternion(b.q)
    cut(stay,stay.p.clone().addScaledVector(dir,-4),dir)
    const piece=[...b.drops].find(u=>u.fragment&&u.role==='deck')
    assert.ok(!stay.standing&&piece?.body.isDynamic())
    assert.equal(piece.mass,panel.mass*2/8)
    const y=piece.p.y
    advance(15)
    assert.ok(piece.p.y<y-.2)
    advance(150)
    assert.ok(!piece.visible&&!piece.collider)
    for(const p of shoulder)assert.ok(!a.physics.ray(p,down,7)&&b.surfaceAt(p,.8)===null)
    assert.ok(b.roadOpen&&panel.standing&&!panel.failure&&a.score.counts.bridge===0)
    assert.ok(a.physics.ray(through,down,7)?.obj===panel&&b.surfaceAt(through,.8)!==null)
  },k)
})

test('A settled deck panel adjusts its pitch after the next span falls',()=>{
  trial(({b,cells,advance})=>{
    const u=b.deck[12]
    cells([[13,0],[13,2],[13,4],[12,2]])
    advance(180)
    assert.ok(!b.moving.has(u)&&Math.abs(u.pitch)>.01)
    cells([[13,6]])
    advance(180)
    assert.ok(!b.deck[13].standing&&u.standing&&!b.moving.has(u))
    assert.ok(Math.abs((b.deck[11].sag-u.sag)/(2*u.s.z)-u.pitch)<.0008)
  })
})

test('BRI-02 chips eject clear of a severed tower cap',()=>{
  for(const k of [0,1,2,3])trial(({b,cut,advance})=>{
    const leg=b.pylons[0].legs[1],dir=vec(-1).applyQuaternion(b.q)
    const eye=leg.p.clone().setY(49.6).addScaledVector(dir,-9)
    cut(leg,eye,dir)
    advance(7)
    cut(leg,eye,dir)
    const cap=[...b.drops].find(u=>u.role==='pier')
    assert.ok(cap?.body.isDynamic())
    let peak=cap.p.y
    for(let i=0;i<80;i++){
      advance(1)
      peak=Math.max(peak,cap.p.y)
    }
    assert.ok(peak<50.35)
  },k)
})

test('BRI-02 the actual shaft base stays on its stump across pier height bands',()=>{
  for(const height of [1.75,2.85,3.25,8.75,9.25,15.75,16.25,22.75,23.25,29.75,30.25,34.75,35.25,39.75,40.25,44.75,45.25]){
    trial(({b,cut,advance})=>{
      const leg=b.pylons[0].legs[1],dir=vec(-1)
      const eye=leg.p.clone().setY(height).add(vec(8))
      cut(leg,eye,dir)
      advance(11)
      assert.ok(leg.top===51&&leg.condition<1&&!b.tip.size)
      cut(leg,eye,dir)
      const shaft=[...b.tip][0],stump=leg.hulls[0]
      const contact=leg.p.y+stump.p.y+stump.s.y*.5
      for(const h of leg.hulls)assert.ok(leg.p.y+h.p.y+h.s.y*.5<=contact+1e-5)
      assert.ok(shaft&&Math.abs(shaft.pivot.y-contact)<1e-6)
      assert.ok(Math.abs(height-contact)<.3)
      for(let i=0;i<20;i++){
        assert.ok(shaft.body?.isKinematic())
        assert.ok(Math.abs(shaft.p.y-halfExtent(shaft.s,shaft.q,UP)-contact)<1e-6)
        advance(1)
      }
    })
  }
})

test('BRI-02 cutting the hinge again releases its upper shaft immediately',()=>{
  trial(({b,cut,advance})=>{
    const leg=b.pylons[0].legs[1],dir=vec(-1)
    const strike=height=>cut(leg,leg.p.clone().setY(height).add(vec(8)),dir)
    strike(22)
    advance(6)
    strike(22)
    const shaft=[...b.tip][0]
    assert.ok(shaft?.body.isKinematic())
    advance(6)
    strike(12)
    advance(6)
    strike(12)
    assert.ok(shaft.age<.5&&!shaft.visible&&!shaft.body&&!b.tip.has(shaft))
    assert.ok([...b.drops].some(u=>u.role==='pier'&&u.body.isDynamic()))
  })
})

test('BRI-02 removing the entire footing leaves no artificial hinges',()=>{
  trial(({b,cut,advance})=>{
    const base=b.pylons[0].footing,dir=vec(-1)
    const eye=base.p.clone().add(vec(17))
    for(let i=0;i<4;i++){
      if(i)advance(6)
      cut(base,eye,dir)
    }
    assert.ok(!base.standing&&!b.tip.size)
    const top=[...b.drops].filter(u=>u.role==='pier'&&u.p.y>42)
    assert.equal(top.length,2)
    assert.ok(top.every(u=>u.body.isDynamic()&&u.body.linvel().y<0))
    const y=top[0].p.y
    advance(8)
    assert.ok(top[0].p.y<y)
  })
})

test('BRI-02 three Impulse hits release a jammed shaft without launching it or the brace',()=>{
  // The original sightline aims at 12 m. Sample seven other cut heights
  // to vary the lever arm and the time when the brace meets the shaft.
  for(const height of [12,4,8,19,23,30,35,39])trial(({a,b})=>{
    const origin=vec(100,height+9,-344),dir=vec(64,height,-292).sub(origin).normalize()
    const low=new Map()
    let peak=0
    for(let n=-15;n<=210;n++){
      a.step(stepSize,{origin,dir,weapon:0,fire:n>=1&&n<=74})
      for(const u of b.drops){
        if(u.role!=='brace'&&u.role!=='pier')continue
        low.set(u,Math.min(low.get(u)??Infinity,u.p.y))
        peak=Math.max(peak,u.p.y-low.get(u))
      }
    }
    assert.ok([...low.keys()].some(u=>u.role==='pier'))
    assert.ok([...low.keys()].some(u=>u.role==='brace'))
    assert.ok(peak<1,'Peak rise at '+height+' m aim was '+peak.toFixed(2)+' m')
  })
})

test('BRI-03 opposite half-width gaps close the map and score once, a shared lane stays open',()=>{
  for(const shared of [false,true])trial(({a,b,cells,advance})=>{
    cells([[12,1],[12,3],[13,6],[13,shared?2:4]])
    advance(120)
    assert.ok(b.deck.every(u=>u.standing))
    assert.equal(b.roadOpen,shared)
    assert.equal(crossingState(b),shared?'Damaged':'Closed')
    assert.equal(a.score.counts.bridge,shared?0:1)
    if(!shared){
      cells([[16,2]])
      assert.equal(a.score.counts.bridge,1)
    }
  })
})

test('BRI-03 a lateral shift requires two rows of connected paving',()=>{
  // Start in lane 1, pass through a shared corridor, end in lane 2.
  for(const corridor of [1,2]){
    const masks=[2,...Array(corridor).fill(6),4,4,4]
    const b={deck:[]}
    for(let r=0;r<masks.length-1;r+=2){
      const cells=Array.from({length:8},(_,i)=>({alive:!!(masks[r+i%2]&(1<<(i>>1)))}))
      b.deck.push({standing:true,cells})
    }
    assert.equal(!blockedPanel(b),corridor===2)
  }
})
