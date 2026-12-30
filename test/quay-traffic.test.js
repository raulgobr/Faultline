import {test} from 'node:test'
import assert from 'node:assert/strict'
import {vec,quat,seeded,EDGE} from '../src/game/common.js'
import {createBridge} from '../src/game/bridge-model.js'
import {roads,end} from '../src/game/harbor.js'
import {Physics,stepSize} from '../src/game/physics.js'
import {traffic,TrafficGrid,drive} from '../src/game/traffic.js'
import {sideTraffic} from '../src/game/quay-traffic.js'
import {Arena} from '../src/game/arena.js'
import {Score} from '../src/game/score.js'

await Physics.ready()
const guide={setNextKinematicTranslation(){},setNextKinematicRotation(){}}
const down=vec(0,-1)
function crossing(t,k){
  const bridge=createBridge(k,roads[k])
  const physics=new Physics(),cars=[]
  physics.expandHarbor()
  t.after(()=>physics.dispose())
  for(const u of bridge.units)physics.mountBridge(u)
  const a=Object.assign(Object.create(Arena.prototype),{
    city:{expanded:true,bridges:[bridge],towers:[]},bridges:[bridge],physics,score:new Score(),
    objects:[],active:new Set(),rubble:new Set(),emit(){},time:0,random:seeded(71),cars
  })
  sideTraffic(a.city,cars,(axis,i,x,sign,speed)=>{
    const c={axis,sign,speed,kind:'car',vehicle:true,street:13+i,s:vec(2,1.62,4.56),q:quat(),p:vec(),body:guide}
    cars.push(c)
    return c
  })
  return {a,bridge,cars}
}

test('both ferry crossings open with full moving lanes and real vehicles that fall when cut off their supports',t=>{
  const bridges=[1,3].map(k=>createBridge(k,roads[k]))
  const cars=traffic({expanded:true,bridges}).filter(c=>c.quay)
  for(const b of bridges){
    const fleet=cars.filter(c=>c.bridge===b)
    assert.ok(fleet.length>=24&&fleet.every(c=>c.vehicle&&c.speed&&c.hulls.length&&c.kind!=='tanker'))
    for(const sign of [-1,1]){
      const lane=fleet.filter(c=>c.deck&&c.sign===sign)
      assert.ok(lane.length>=12&&lane.every(c=>b.surfaceAt(c.p)!==null&&c.velocity>3))
      assert.ok(lane.some(c=>Math.abs(c.p.z-b.origin.z)<2)&&lane.some(c=>Math.abs(c.p.z-b.origin.z)>4))
    }
    const ph=new Physics()
    t.after(()=>ph.dispose())
    ph.expandHarbor()
    for(const u of b.units)ph.mountBridge(u)
    const car=fleet.find(c=>Math.abs(c.p.x)>310&&Math.abs(c.p.x)<355)
    ph.attach(car,true)
    const hit=ph.ray(car.p.clone().setY(4),down,7)
    assert.ok(hit?.obj===car)
    const front=car.p.clone().setY(3)
    front.x+=car.sign*car.s.z*.301
    const slab=ph.ray(front,down,6,car)
    assert.ok(slab?.obj.role==='deck')
    const a=Object.assign(Object.create(Arena.prototype),{
      physics:ph,score:new Score(),objects:[],active:new Set(),rubble:new Set(),emit(){},time:0,random:seeded(7)
    })
    a.cut(slab,down)
    assert.ok(drive(car,stepSize,0)&&!slab.tile.alive)
    const speed=car.velocity
    ph.awaken(car)
    assert.ok(car.body.isDynamic()&&Math.abs(car.body.linvel().x-car.sign*speed)<.02)
    // Let go of the adjacent bays in front of and under this moving car.
    for(const u of b.deck){
      if(Math.abs(u.p.x-car.p.x)>20)continue
      for(const cell of u.cells){
        if(!cell.alive||Math.abs(cell.p.z-car.p.z)>1)continue
        a.cut({obj:u,p:cell.p.clone().setY(.12),normal:vec(0,1)},down)
      }
    }
    for(let i=0;i<80;i++)ph.step()
    ph.read(car)
    assert.ok(car.p.y< -3.6)
  }
})

test('a complete ferry circuit clears parapets and piers with no jumps, overlaps or stalls',t=>{
  const dt=1/25
  for(const k of [1,3]){
    const {bridge,cars}=crossing(t,k)
    const turned=new Set(),departed=new Set(),helmed=new Set()
    const before=vec(),forward=vec()
    for(let i=0;i<1900;i++)for(let j=0;j<cars.length;j++){
      const c=cars[j]
      before.copy(c.p)
      const prior=c.velocity
      assert.ok(!drive(c,dt,i*dt))
      assert.ok(c.velocity>1&&Math.abs(prior-c.velocity)<=8.8*dt+.0001)
      assert.ok(c.p.distanceTo(before)<.51)
      forward.set(0,0,-1).applyQuaternion(c.q)
      const x=Math.abs(c.p.x),w=Math.abs(forward.x)*1+Math.abs(forward.z)*2.28
      const depth=Math.abs(forward.x)*2.28+Math.abs(forward.z)
      assert.ok(x-depth>231.5&&x+depth<476)
      assert.ok(Math.abs(c.p.z-bridge.origin.z)+w<7.16)
      if(x<EDGE)turned.add(c)
      if(x>end+7)departed.add(c)
      if(c.turn?.travel&&c.turn.radius<6)helmed.add(c)
      const next=cars[(j+1)%cars.length]
      assert.ok(c.p.distanceTo(next.p)>5.4)
    }
    for(const set of [turned,departed,helmed])assert.equal(set.size,cars.length)
  }
})

test('the approach queues before a missing lane while cars on the other side keep moving',t=>{
  const {a,bridge,cars}=crossing(t,1)
  const hit=bridge.deck[17]
  for(const c of hit.cells.slice(4,6))a.cut({obj:hit,p:c.p.clone(),normal:vec(0,1)},down)
  const grid=new TrafficGrid(),dt=1/30
  let clear=0
  for(let i=0;i<310;i++){
    grid.update([],null,[],[],cars)
    for(const c of cars){
      if(c.active)continue
      if(drive(c,dt,i*dt,grid.streets[c.street],grid))c.active=true
      if(c.sign===1&&Math.abs(c.p.x-hit.p.x)<.2&&c.velocity>3)clear++
    }
  }
  const stopped=cars.filter(c=>!c.active&&c.sign<0&&c.velocity<.1&&c.p.x>hit.p.x)
  assert.ok(clear>2&&stopped.length>1)
  assert.ok(cars.filter(c=>c.active).length<=2)
  assert.ok(stopped.every(c=>bridge.surfaceAt(c.p)!==null))
})

test('a wreck in the outer lane blocks the ferry approach until it clears',t=>{
  const {cars}=crossing(t,3),grid=new TrafficGrid(),dt=1/30
  const car=cars.find(o=>o.sign===1&&o.quayLane>4&&o.p.x>290&&o.p.x<380)
  for(const other of cars)if(other!==car)other.active=true
  const wreck={p:car.p.clone().add(vec(24)),mass:1.55,body:guide,s:vec(2,1.58,4.52),q:car.q.clone()}
  grid.update([wreck],null,[],[],[car])
  const lane=grid.streets[car.street]
  assert.ok(lane.length)
  for(let i=0;i<136;i++)assert.ok(!drive(car,dt,i*dt,lane,grid))
  assert.ok(car.velocity<.1&&wreck.p.x-car.p.x>5.5)
  grid.update([],null,[],[],[car])
  for(let i=0;i<60;i++)drive(car,dt,i*dt,grid.streets[car.street],grid)
  assert.ok(car.velocity>5)
})
