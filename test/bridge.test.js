import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Arena} from '../src/game/arena.js'
import {Physics,stepSize} from '../src/game/physics.js'
import {Score} from '../src/game/score.js'
import {Response} from '../src/game/response.js'
import {advanceRound} from '../src/game/autocannon.js'
import {createBridge} from '../src/game/bridge-model.js'
import {advanceBridges,settleBridges} from '../src/game/bridge-collapse.js'
import {roads,end} from '../src/game/harbor.js'
import {EDGE,ID,MAT,UP,part,seeded,vec} from '../src/game/common.js'
import {makeTower} from '../src/game/district.js'
import {breakTile,shear,weakestJoint} from '../src/game/structure.js'
import {frameOf} from '../src/game/block.js'
import {advanceBlocks} from '../src/game/crush-front.js'
import {bridgeContact} from '../src/game/bridge-contact.js'
import {footing} from '../src/game/footing.js'
import {WATER} from '../src/game/world.js'

await Physics.ready()
const down=vec(0,-1)
function harbor(t,k=0){
  const b=createBridge(k,roads[k])
  const events=[],physics=new Physics()
  physics.expandHarbor()
  const a=Object.assign(Object.create(Arena.prototype),{
    city:{expanded:true,towers:[]},physics,score:new Score(),objects:[],active:new Set(),rubble:new Set(),
    changed:new Set(),ruins:[],ruinOwners:new Set(),settling:new Set(),falling:[],revision:0,ruinRevision:0,
    emit(kind,p,size){events.push({kind,p,size})},random:seeded(10),time:1,bridges:[b],strikes:[]
  })
  t.after(()=>physics.dispose())
  for(const u of b.units)physics.mountBridge(u)
  function run(steps){
    for(let i=0;i<steps;i++){
      a.time+=stepSize
      advanceBridges(a,stepSize)
      for(const o of a.active){
        o.beforeV=o.body.linvel()
        o.beforeW=o.body.angvel()
      }
      const contacts=physics.step()
      settleBridges(a,stepSize)
      for(const o of a.active){
        physics.read(o)
        if(o.p.y<-14)a.remove(o)
      }
      for(const c of contacts)a.resolve(...c)
      assert.ok(b.drops.size<=32&&a.rubble.size<=195)
    }
    assert.equal(physics.targets.size+1,physics.scene.colliders.len())
  }
  return {a,b,events,run}
}

test('all four spans are continuous walkable surfaces from quay to quay with real rails and piers',t=>{
  for(const k of [0,1,2,3]){
    const {a,b}=harbor(t,k)
    assert.ok(b.roadOpen&&b.deck.length===30&&b.stays.length===56)
    const from=(x,y,d)=>vec(b.road+x,y,-d).applyQuaternion(b.q)
    const eye=from(1.82,1.67,EDGE-1)
    const along=vec(0,-.055,-.33).applyQuaternion(b.q)
    for(let i=0;i<700;i++){
      a.physics.move(eye,along)
      assert.ok(eye.y>1.55&&eye.y<1.88)
    }
    assert.ok(eye.distanceTo(from(1.82,1.67,end+4))<1)
    for(let d=EDGE;d<=end;d+=.67){
      const p=from(-1.82,3,d)
      const y=b.surfaceAt(p,.77)
      assert.ok(y!==null&&Math.abs(y-.12)<1e-5)
      const hit=a.physics.ray(p,down,4)
      assert.ok(hit?.obj.role==='deck'&&Math.abs(hit.p.y-y)<.001)
    }
    const rail=a.physics.ray(from(0,.64,350),vec(1).applyQuaternion(b.q),9)
    assert.ok(rail.obj.role==='deck'&&rail.dist>7&&rail.dist<7.5)
    const pier=a.physics.ray(from(0,20,292),vec(1).applyQuaternion(b.q),9)
    assert.ok(pier.obj.role==='pier'&&pier.dist>6.7&&pier.dist<7)
    assert.ok(b.surfaceAt(from(6.6,0,292))===null&&b.surfaceAt(from(7.4,0,334))===null)
    assert.ok(a.physics.ray(from(8,54,292),down,4).obj===pier.obj)
  }
})

test('a destroyed road bay sheds its last steel members and leaves an unobstructed channel',t=>{
  const {a,b,run}=harbor(t)
  const u=b.deck[12]
  a.blast(u.p.clone().setY(.12),17,down)
  assert.ok(u.cells.every(c=>!c.alive)&&u.hulls.length===2)
  const beam=u.p.clone().add(vec(6.66,4,0))
  assert.ok(a.physics.ray(beam,down,8)?.obj===u)
  assert.ok(!a.physics.ray(u.p.clone().setY(3),down,6)&&b.surfaceAt(u.p)===null)
  run(Math.ceil(u.failure.delay/stepSize)+5)
  const debris=[...b.drops].filter(o=>o.fragment&&o.role==='brace'&&o.body.isDynamic())
  assert.ok(debris.length>=2)
  run(180)
  assert.ok(!u.standing&&!a.physics.ray(beam,down,8))
  for(let x=-7;x<7.1;x+=.5)assert.ok(!a.physics.ray(u.p.clone().setY(3).add(vec(x)),down,7))
  assert.equal(a.score.counts.bridge,1)
})

test('a cutter puncture removes only its concrete patch and collision, leaving the other lanes supported',t=>{
  const {a,b,run}=harbor(t)
  const u=b.deck[13],cell=u.cells[3],origin=cell.p.clone().setY(4)
  const hit=a.physics.ray(origin,down,8)
  assert.ok(hit.obj===u&&hit.tile===cell&&!a.grab(origin,down))
  a.cut(hit,down)
  assert.ok(!cell.alive&&u.cells.filter(c=>c.alive).length===7)
  assert.ok(b.roadOpen&&u.standing&&b.revision>0&&u.condition<1)
  assert.ok(!a.physics.ray(origin,down,6)&&b.surfaceAt(origin)===null)
  assert.ok(u.parts.some(p=>p.shape==='rock'))
  run(120)
  const intact=u.cells[5].p.clone().setY(4)
  const intactHit=a.physics.ray(intact,down,6)
  assert.ok(intactHit.obj===u&&Math.abs(intactHit.p.y-b.surfaceAt(intact))<.002)
  assert.equal(a.score.counts.bridge,0)
})

test('a stay parts on the actual ray contact, whips, unloads its asymmetric side and leaves no invisible strand',t=>{
  const {a,b,run,events}=harbor(t)
  const d=b.deck[14],wire=d.stays[0]
  const origin=wire.p.clone().add(vec(-4)),dir=vec(1)
  const hit=a.physics.ray(origin,dir,6)
  assert.ok(hit.obj===wire)
  a.cut(hit,dir)
  assert.ok(!wire.collider&&!wire.standing&&b.loose.has(wire))
  assert.ok(a.physics.ray(origin,dir,6)?.obj!==wire)
  run(25)
  assert.ok(wire.visible&&wire.parts.length>3&&events.some(e=>e.kind==='snap'))
  assert.ok(d.sag>.04&&Math.abs(d.roll)>.003&&d.standing&&b.roadOpen)
  const surviving=d.stays[1]
  const foot=surviving.anchor.clone().applyQuaternion(d.q).add(d.p)
  const end=UP.clone().applyQuaternion(surviving.q).multiplyScalar(surviving.s.y*.5).add(surviving.p)
  assert.ok(end.distanceTo(foot)<1e-6)
  run(400)
  assert.ok(!wire.visible&&!b.loose.size&&b.roadOpen)
})

test('punching out the shoulder socket lets the lower cable end fall away from the missing road',t=>{
  const {a,b,run}=harbor(t)
  const d=b.deck[12],stay=d.stays[1]
  const from=d.cells[6].p.clone().setY(4)
  const ray=a.physics.ray(from,down,7)
  assert.ok(ray?.obj===d)
  a.cut(ray,down)
  assert.ok(!stay.standing&&d.stays[0].standing&&d.standing)
  const foot=stay.tails[1].points[0]
  run(22)
  const socket=stay.anchor.clone().applyQuaternion(d.q).add(d.p)
  assert.ok(foot.y<socket.y-.25)
  assert.ok(!a.physics.ray(from,down,6)&&b.surfaceAt(from)===null&&b.roadOpen)
})

test('central blast produces visible sag before a dynamic panel hits water, without double scoring',t=>{
  for(const k of [0,1,2,3]){
    const {a,b,run,events}=harbor(t,k)
    const d=b.deck[14]
    const origin=d.p.clone().setY(5)
    const hit=a.physics.ray(origin,down,8)
    a.blast(hit.p,9.65,down,hit)
    assert.ok(d.standing&&d.failure)
    run(18)
    assert.ok(d.standing&&d.p.y<d.rest.y-.12)
    run(24)
    assert.ok([...b.drops].filter(o=>o.role==='deck'&&o.body.isDynamic()).length>=2)
    run(54)
    assert.ok(!d.standing&&b.surfaceAt(origin)===null&&!b.roadOpen)
    assert.ok(events.some(e=>e.kind==='splash'&&e.p.y===WATER))
    assert.equal(a.score.counts.bridge,1)
    a.blast(b.deck[3].p.clone(),16,down)
    run(240)
    assert.equal(a.score.counts.bridge,1)
    assert.ok(!d.visible&&!d.body&&!a.physics.ray(origin,down,8))
    assert.ok(b.deck[24].standing)
  }
})

test('a severed pylon tips before breaking up and progressively releases its own cable fan and bays',t=>{
  const {a,b,run,events}=harbor(t)
  const pylon=b.pylons[0],leg=pylon.legs[1]
  const origin=leg.p.clone().setY(12).add(vec(8)),dir=vec(-1)
  const hit=a.physics.ray(origin,dir,10)
  assert.ok(hit.obj===leg)
  a.cut(hit,dir)
  assert.ok(leg.top===51&&leg.condition<1&&leg.parts.some(p=>p.shape==='rock'))
  a.cut(hit,dir)
  assert.ok(leg.top<12&&leg.top>0&&b.tip.size===1)
  assert.ok(b.stays.filter(u=>!u.standing).length===14)
  assert.ok(!pylon.braces[1].standing&&pylon.braces[0].standing)
  const shaft=[...b.tip][0],x=shaft.p.x
  run(15)
  assert.ok(shaft.p.x<x-.15&&shaft.angle>0&&shaft.body.isKinematic())
  run(150)
  assert.ok(!shaft.visible&&pylon.legs.some(u=>u.top<12))
  run(180)
  assert.equal(b.tip.size,0)
  assert.ok(!b.roadOpen&&b.deck.some(d=>!d.standing))
  assert.ok(b.deck.some(d=>d.standing)&&b.pylons[1].legs.every(u=>u.top===51))
  assert.ok(events.some(e=>e.kind==='splash'))
  assert.ok(b.units.every(u=>Number.isFinite(u.p.x+u.p.y+u.p.z+u.q.w)))
})

test('gunfire, responder projectiles and a physical high-energy impact damage the struck panel',t=>{
  const {a,b,run}=harbor(t)
  const deck=b.deck[11],cell=deck.cells[2],point=cell.p.clone().setY(2.6)
  const fire=()=>advanceRound(a,{kind:'auto',p:point.clone(),v:vec(0,-371),life:1},stepSize)
  assert.ok(!fire()&&cell.health>0&&cell.health<1&&cell.marks.length>0)
  fire()
  fire()
  assert.ok(!cell.alive)
  const second=deck.cells[4]
  const response={player:{eye:vec(40,4,-350)},arena:a,shots:[]}
  response.shots.push({p:second.p.clone().setY(2.2),v:vec(0,-200),life:1,unit:{},heavy:true})
  const before=a.score.total
  Response.prototype.advanceShots.call(response,stepSize)
  assert.ok(!response.shots.length&&second.health<1&&second.alive)
  assert.equal(a.score.total,before)
  const target=b.deck[18].cells[2],size=vec(.96,1.3,1.4)
  const o={kind:'rubble',q:ID,active:true,rubble:true,p:target.p.clone().setY(4),mass:14,s:size,
    parts:[part(0,0,0,.96,1.3,1.4,0x928879,MAT.CONCRETE)]}
  a.addRubble(o,vec(0,-25),false)
  run(15)
  assert.ok(!target.alive)
})

test('a falling structure reaches the real bridge or water surface instead of an imaginary ground plane',t=>{
  const {a,b}=harbor(t)
  const tower=makeTower(56,-349,3,3,4,1,seeded(11),310)
  const row=tower.rows[0]
  for(const c of row.tiles)breakTile(row,c)
  const s=shear(tower,weakestJoint(tower),vec(56,0,-332))
  const world=footing(Object.assign(a,{ruins:[]}))
  // One step of free fall, then ask the deck as the running game does.
  const fall=()=>{
    const resisted=advanceBlocks([s],world,stepSize)
    s.frame=frameOf(s)
    return {hit:bridgeContact(s,a.bridges),resisted}
  }
  s.velocity.set(0,-18,0)
  s.p.y=s.s.y*.5+1
  s.frame=frameOf(s)
  let hit
  for(let i=0;i<24&&!hit;i++)hit=fall().hit
  assert.ok(hit?.other?.bridge===b)
  s.p.set(107,s.s.y*.5+.2,-349)
  s.velocity.set(0,-18,0)
  s.frame=frameOf(s)
  for(let i=0;i<22;i++){
    const {hit,resisted}=fall()
    assert.ok(!hit&&!resisted.length)
  }
  // It has gone through the surface and is on its way to the harbour bed.
  assert.ok(s.p.y+s.frame.low.y<WATER-1&&world.level(107,-349)<WATER-5)
})

test('a live Arena sends a collapsing structure into its exact bridge support and leaves the other crossings open',t=>{
  const a=new Arena()
  t.after(()=>a.dispose())
  const b=a.bridges.find(o=>o.k===0)
  const tower=makeTower(56,-349,3,3,4,1,seeded(11),310)
  const row=tower.rows[0]
  for(const c of row.tiles)breakTile(row,c)
  const s=shear(tower,weakestJoint(tower),vec(56,0,-332))
  s.spin=0
  s.free=true
  s.velocity.set(0,-18)
  s.p.y=s.s.y*.5+3
  a.falling.push(s)
  a.physics.attach(s,true)
  const controls={origin:vec(56,46,-375),dir:down}
  for(let i=0;i<30&&s.body;i++)a.step(stepSize,controls)
  assert.ok(!s.body&&!a.falling.includes(s))
  // It lands on the seam of two panels. How they share the blow depends on the
  // order in which the cars below are hit, where the damage lies does not.
  assert.ok(b.deck.some(u=>u.condition<1)&&b.deck.every((u,i)=>u.condition===1||i>11&&i<18))
  // The leading edge can hit a single shoulder first. Wait for its
  // damaged support to flex and the unsupported lanes to let go.
  for(let i=0;i<100&&b.roadOpen;i++)a.step(stepSize,controls)
  assert.ok(!b.roadOpen&&a.bridges.filter(o=>o.roadOpen).length===3)
  assert.ok(a.score.counts.bridge===1&&a.score.counts.tower===0)
  assert.ok(a.rubble.size>0&&a.rubble.size<=195)
  assert.equal(a.physics.targets.size+1,a.physics.scene.colliders.len())
})

test('a live impulse destroys a crossing with traffic aboard, and unsupported cars lose their guides',t=>{
  const events=[]
  const a=new Arena('free',(kind,p)=>{if(kind==='splash')events.push(p)})
  t.after(()=>a.dispose())
  const b=a.bridges.find(o=>o.k===0)
  const traffic=a.cars.filter(c=>Math.abs(c.p.x-56)<3&&c.p.z<-250&&c.p.z>-447)
  assert.ok(traffic.length>=2)
  const center=b.deck[14]
  const origin=center.p.clone().setY(28)
  const hit=a.physics.ray(origin,down,40)
  assert.ok(hit.obj===center)
  for(let i=0;i<155;i++){
    a.step(stepSize,{origin,dir:down,fire:i===0,weapon:0})
    for(const c of traffic){
      if(c.active||c.p.z> -236||c.p.z< -462)continue
      assert.ok(b.surfaceAt(c.p)!==null)
      assert.ok(c.p.y>0)
    }
  }
  assert.ok(!center.standing&&!b.roadOpen&&a.score.counts.bridge===1)
  assert.ok(events.some(p=>Math.abs(p.z-center.p.z)<12))
  // Open the road under a moving car away from the impulse radius. Its
  // missing front axle contact must release it even without an explosion.
  const car=traffic.find(c=>!c.active&&c.p.z<-252&&c.p.z>-446&&Math.abs(c.p.z-center.p.z)>25)
  assert.ok(car)
  const road=car.p.clone().setY(.12)
  road.z+=car.sign*car.s.z*.301
  const panel=b.deck.find(u=>-road.z>=u.start&&-road.z<u.end)
  assert.ok(panel?.standing)
  a.cut({obj:panel,p:road,normal:UP},down)
  a.step(stepSize,{origin,dir:down})
  assert.ok(car.active&&car.body.isDynamic())
  assert.equal(a.score.counts.bridge,1)
})
