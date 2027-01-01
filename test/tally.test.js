import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Arena } from '../src/game/arena.js'
import { Physics,stepSize } from '../src/game/physics.js'
import { Player } from '../src/game/player.js'
import { Response } from '../src/game/response.js'
import { DESTRUCTION, Score } from '../src/game/score.js'
import { FORWARD,H,RUN_TIME,UP,vec } from '../src/game/common.js'

await Physics.ready()

const empty=()=>Object.fromEntries(Object.keys(DESTRUCTION).map(key=>[key,0]))

test('only newly lost floors count even if the same shear is reported twice',()=>{
  const score=new Score()
  const b={kind:'tower',floorsAtStart:10,rows:Array(8)}
  score.destroy(b,2)
  score.destroy(b,2)
  assert.equal(score.counts.floors,2)
  b.rows.length=5
  score.destroy(b,3)
  assert.equal(score.counts.floors,5)
  assert.equal(score.counts.tower,1)
})

test('fatalities are separate from points and are recorded once by original role',()=>{
  const score=new Score('rush')
  const deaths=[]
  score.onCasualty=(key,amount)=>deaths.push([key,amount])
  for(const occupation of ['civilian','patrol','apc','engine']){
    const person={role:'civilian',occupation}
    score.casualty(person)
    score.casualty(person)
  }
  assert.deepEqual(score.fatalities,{civilian:1,officer:1,trooper:1,firefighter:1,medic:0})
  assert.deepEqual(score.counts,empty())
  assert.equal(score.total,0)
  assert.equal(score.hits,0)
  score.tick(RUN_TIME)
  score.casualty({role:'patrol'})
  assert.equal(score.fatalities.officer,1)
  assert.deepEqual(deaths,[['civilian',1],['officer',1],['trooper',1],['firefighter',1]])
})

function scene(t,mode='free') {
  const events=[],updates=[]
  const a=new Arena(mode,(kind,p,size,dir,owner)=>events.push({kind,p,size,owner}))
  t.after(()=>a.dispose())
  const player=new Player()
  // The lifetime board consumes deltas, while the run board reads counts.
  const deltas=empty()
  a.score.onDestroyed=(key,n)=>{
    assert.ok(Object.hasOwn(deltas,key))
    assert.ok(Number.isInteger(n) && n>0)
    deltas[key]+=n
    updates.push([key,n])
  }
  const run=(frames,input={})=>{
    const controls={origin:player.eye,dir:player.dir,...input}
    for(let i=0;i<frames;i++) {
      a.step(stepSize,controls)
      a.score.tick(stepSize)
    }
  }
  const expect=counts=>{
    assert.deepEqual(a.score.counts,{...empty(),...counts})
    assert.deepEqual(deltas,a.score.counts)
  }
  return {a,events,updates,expect,run,player}
}

test('civilian cars, cabs and SUVs share one tally while tankers count separately',t=>{
  const {a,updates,expect}=scene(t)
  for(const [index,kind] of ['car','cab','suv','tanker'].entries()){
    const car=a.cars.find(c=>c.kind===kind)
    a.damageVehicle(car,car.p.clone(),UP,.15)
    assert.equal(a.score.vehicles,index)
    a.wreck(car)
    assert.ok(car.wrecked)
    const points=a.score.total
    a.ignite(car,0)
    a.wreck(car)
    a.damageVehicle(car,car.p.clone(),UP,2)
    a.score.destroy(car)
    assert.equal(a.score.total,points)
    assert.equal(a.score.vehicles,index+1)
    assert.equal(updates.length,index+1)
  }
  assert.ok(a.score.multiplier>1)
  expect({traffic:3,tanker:1})
  a.score.tick(3.5)
  assert.equal(a.score.multiplier,1)
  expect({traffic:3,tanker:1})
})

test('one cutter shot records the tanker and every secondary wreck exactly once',t=>{
  const {a,run,expect,events,updates}=scene(t)
  const tanker=a.cars.find(c=>c.kind==='tanker' &&
    a.cars.filter(o=>c!==o && o.p.distanceTo(c.p)<9).length>=2)
  const origin=tanker.p.clone().addScaledVector(UP,12)
  run(1,{origin,dir:vec(0,-1,0),weapon:1,fire:true})
  assert.ok(tanker.fuse>a.time)
  expect({})
  run(65)
  const wrecks=a.cars.filter(o=>o.wrecked)
  assert.ok(tanker.wrecked && wrecks.length>=2)
  const tankers=wrecks.filter(o=>o.kind==='tanker').length
  expect({tanker:tankers,traffic:wrecks.length-tankers})
  assert.equal(a.score.vehicles,wrecks.length)
  assert.equal(updates.length,wrecks.length)
  for(const c of wrecks){
    assert.equal(events.filter(e=>e.kind==='fire' && e.owner===c).length,1)
    a.wreck(c)
  }
  assert.equal(updates.length,wrecks.length)
})

test('responders count on destruction, never on a hit, secondary blast, breakup or recycling',t=>{
  const {a,expect,player,updates}=scene(t)
  const r=a.response=new Response(a,player)
  const units=[]
  for(const [kind,x,z] of [
    ['patrol',-115,-76],['apc',144,122],['engine',-81,92],
    ['tank',82,-144],['helicopter',2,96]
  ]){
    const u=r.deploy(kind,vec(x,120,z))
    assert.ok(u,kind)
    r.damage(u,u.p.clone(),u.hp-1)
    assert.equal(u.hp,1)
    assert.equal(a.score.counts[kind],0)
    r.damage(u,u.p.clone(),50)
    r.damage(u,u.p.clone(),50)
    assert.ok(u.wrecked && u.body.isDynamic())
    assert.equal(a.score.counts[kind],1)
    units.push(u)
  }
  const counted={patrol:1,apc:1,engine:1,tank:1,helicopter:1}
  expect(counted)
  r.recycle(.3,stepSize)
  assert.ok(units.find(u=>u.kind==='helicopter').rotorShed)
  r.recycle(25,stepSize)
  assert.equal(r.wrecks.length,0)
  for(const u of units) {
    assert.equal(u.body,null)
    r.damage(u,u.p.clone(),50)
  }
  assert.equal(updates.length,units.length)
  assert.equal(a.score.vehicles,units.length)
  expect(counted)
  const replacement=r.deploy('patrol',vec(-115,120,-76))
  assert.ok(replacement && replacement!==units[0])
  r.damage(replacement,replacement.p.clone(),replacement.hp)
  expect({...counted,patrol:2})
  assert.equal(a.score.vehicles,6)
})

test('each tower counts once across several real floor cuts, including the final stump',t=>{
  const {a,events,run,updates,expect}=scene(t)
  const first=a.city.towers.find(b=>b.x===28 && b.z===28)
  const other=a.city.towers.find(b=>b.x===-28 && b.z===28)
  const original=new Map(a.city.towers.map(b=>[b,b.rows.length]))
  const cut=(b,f)=>{
    const before=b.rows.length
    const fresh=before===original.get(b)
    const recorded=updates.length
    // Fire parallel cuts through each bay, using the current Rapier surface.
    for(let i=0;i<b.nx;i++) {
      const x=b.x+(i+.5)*b.dx-b.w*.5
      const origin=vec(x,b.base+(f+.5)*H,b.z+b.d*.5+6)
      // Each pulse spends its charge on the first intact support. Bore
      // through the exposed layers before moving across to the next bay.
      for(let j=0;j<b.nz;j++){
        const hit=a.physics.ray(origin,FORWARD,48)
        if(!j)assert.ok(hit?.obj===b)
        if(hit?.obj!==b)break
        a.cut(hit,FORWARD)
        a.rebuild()
      }
    }
    assert.equal(b.failure.joint.row.f,f)
    assert.equal(updates.length,recorded,'a scheduled failure has not yet lost a floor')
    run(Math.ceil((b.failure.at-a.time)/stepSize)+1)
    assert.equal(b.rows.length,f)
    const expected=[['floors',before-f]]
    if(fresh)expected.push(['tower',1])
    assert.deepEqual(updates.slice(recorded).sort(),expected)
    const affected=a.city.towers.filter(tower=>tower.rows.length<original.get(tower))
    const lost=affected.reduce((n,tower)=>n+original.get(tower)-tower.rows.length,0)
    expect({tower:affected.length,floors:lost})
    assert.equal(a.score.floors,lost)
  }
  cut(first,14)
  cut(first,7)
  cut(other,13)
  cut(first,0)
  assert.equal(a.score.counts.tower,2)
  assert.equal(a.score.collapses,4)
  assert.equal(events.filter(e=>e.kind==='collapse').length,4)
  assert.ok(a.score.multiplier>1)
})

test('a scored breach is separate from the collapse and mixed combos track physical losses',t=>{
  const {a,run,player,expect}=scene(t)
  const original=a.city.towers.map(b=>b.rows.length),cars=[...a.cars]
  player.eye.y=54
  run(1,{fire:true})
  run(30)
  assert.ok(a.score.total>0)
  assert.equal(a.score.counts.tower,0)
  assert.equal(a.score.counts.floors,0)
  run(5,{fire:true})
  for(let i=0;i<14;i++){
    run(26)
    if(i===3){
      // All of this was one building, which is one step. A car is the next.
      const {progress}=a.score
      assert.ok(progress>=1)
      const car=a.cars.find(c=>c.kind==='suv' && !c.wrecked)
      a.wreck(car)
      assert.ok(a.score.progress>=progress+1&&a.score.multiplier>1,a.score.progress+' steps')
    }
    const lost=a.city.towers.map((b,j)=>original[j]-b.rows.length)
    // A car that ends up under a building is gone from the street, but counts.
    const wrecks=cars.filter(c=>c.wrecked)
    const tanker=wrecks.filter(c=>c.kind==='tanker').length
    expect({
      tower:lost.filter(n=>n>0).length,
      floors:lost.reduce((sum,n)=>sum+n,0),
      traffic:wrecks.length-tanker,
      tanker,
    })
    assert.equal(a.score.vehicles,wrecks.length)
  }
  assert.ok(a.score.counts.tower>0 && a.score.counts.floors>1)
})

test('Time Attack freezes all tallies and a fresh arena starts with zero counts',t=>{
  const rush=scene(t,'rush')
  const car=rush.a.cars.find(c=>c.kind==='car')
  rush.a.wreck(car)
  rush.expect({traffic:1})
  rush.a.score.tick(RUN_TIME)
  assert.ok(rush.a.score.ended)
  const points=rush.a.score.total
  rush.run(12,{fire:true})
  rush.a.score.destroy(rush.a.city.towers[0],3)
  rush.a.score.destroy(rush.a.cars.find(c=>c.kind==='tanker'))
  assert.equal(rush.a.score.total,points)
  assert.equal(rush.a.score.vehicles,1)
  rush.expect({traffic:1})
  const next=scene(t)
  next.expect({})
  assert.equal(next.a.score.total,0)
  assert.equal(next.a.score.vehicles,0)
  assert.equal(next.a.score.collapses,0)
  assert.equal(next.a.score.floors,0)
  next.a.wreck(next.a.cars.find(c=>c.kind==='tanker'))
  next.expect({tanker:1})
  rush.expect({traffic:1})
})
