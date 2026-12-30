import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Arena} from '../src/game/arena.js'
import {Crowd} from '../src/game/crowd.js'
import {Craters} from '../src/game/craters.js'
import {Score} from '../src/game/score.js'
import {Physics,stepSize as dt} from '../src/game/physics.js'
import {traffic,TrafficGrid,drive} from '../src/game/traffic.js'
import {advanceDriver} from '../src/game/drivers.js'
import {createBridge} from '../src/game/bridge-model.js'
import {roads} from '../src/game/harbor.js'
import {rot,seeded,vec,UP} from '../src/game/common.js'

await Physics.ready()
const input={origin:vec(2,8,2),dir:vec(0,-1)}
const stock=traffic()
function scene(t){
  const a=Object.assign(Object.create(Arena.prototype),{
    physics:new Physics(),city:{props:[],towers:[]},cars:[],objects:[],score:new Score(),emit(){},time:0,random:seeded(71),
    trafficGrid:new TrafficGrid(car=>a.activate(car)),active:new Set(),rubble:new Set(),changed:new Set(),ruinOwners:new Set(),settling:new Set(),
    strikes:[],projectiles:[],wells:[],meteors:[],bridges:[],lamps:[],ruins:[],falling:[],cooldowns:Array(8).fill(0),heat:0,cutDelay:0
  })
  t.after(()=>a.dispose())
  a.craters=new Craters(a)
  const crowd=a.crowd=new Crowd(a)
  while(crowd.people.length)crowd.remove(crowd.people.length-1)
  function sedan(x=-1.82,speed=0,occupied=true){
    const i=stock.findIndex(c=>c.kind==='car'&&c.occupied===occupied)
    assert.ok(i>=0)
    const car=stock.splice(i,1)[0]
    car.p.set(x,.845,0)
    car.q=rot(0,Math.PI)
    car.axis=0; car.sign=1; car.street=4+Math.round(x/56)
    car.velocity=car.speed=speed
    a.cars.push(car)
    a.objects.push(car)
    a.physics.attach(car,true)
    return car
  }
  function step(n=1){
    for(let i=0;i<n;i++){
      a.step(dt,input)
      crowd.step(dt,input.origin)
    }
  }
  return {a,sedan,crowd,step}
}

test('TRA-01 guided and released cars agree at close contact, while a clear approach brakes',t=>{
  const {a,sedan,crowd,step}=scene(t)
  const cars=[sedan(-1.82,10),sedan(54.18,10),sedan(-57.82,10),sedan(110.18,10)]
  a.activate(cars[1])
  const people=cars.map((c,i)=>{
    const p=crowd.add(vec(c.p.x,.02,c.s.z*.5+(i===2?17:.45)))
    p.recover=i===3?0:1.2
    p.style.size=1
    return p
  })
  step()
  assert.ok(people[0].dead&&people[1].dead&&!people[2].dead&&people[3].dead)
  let min=10
  for(let i=0;i<149;i++){
    const previous=cars[0].velocity
    step()
    assert.ok(previous-cars[0].velocity<=8.8*dt+1e-6)
    min=Math.min(min,cars[2].velocity)
  }
  assert.ok(cars[0].velocity===0&&cars[3].velocity===0)
  step(48)
  assert.ok(cars[0].velocity>0&&cars[0].velocity<1.1)
  assert.ok(!people[2].dead&&min<1)
  assert.equal(a.score.fatalities.civilian,3)
  assert.equal(a.score.total,0)
})

test('TRA-01 low-speed bumper contact displaces a person without a fatality',t=>{
  const {a,sedan,crowd,step}=scene(t)
  const car=sedan(-1.82,2.4)
  const p=crowd.add(vec(car.p.x,.02,car.s.z*.5+.32))
  p.style.size=1
  step()
  assert.ok(p.recover>0&&p.v.z>0)
  step(40)
  assert.ok(!p.dead&&p.p.z-car.p.z>car.s.z*.5)
  assert.equal(a.score.fatalities.civilian,0)
})

test('TRA-02 trapped drivers wait for a clear door, keep their identity and reach a sidewalk',t=>{
  const {a,sedan,crowd,step}=scene(t)
  const car=sedan(),driver=car.driver
  assert.ok(car.cabin.some(part=>part.shape==='face'))
  const walls=[-1,1].map(s=>a.physics.solid(vec(car.p.x+1.53*s,1,0),vec(.18,2,4),{kind:'ground'}))
  a.damageVehicle(car,car.p.clone().add(vec(0,-.2,2.2)),vec(0,0,-1),.29)
  step(90)
  assert.ok(car.occupied&&driver.state==='trapped')
  assert.equal(crowd.people.length,0)
  assert.equal(a.score.trapped,1)
  a.physics.release(walls[0])
  step(32)
  assert.ok(crowd.people.length===1&&crowd.people[0]===driver)
  assert.ok(driver.state==='escaped'&&!car.occupied&&!car.cabin.some(p=>p.rider))
  assert.equal(driver.style.coat,driver.coat)
  assert.equal(a.score.trapped,0)
  assert.equal(a.score.evacuated,0)
  driver.p.set(-9,.22,10)
  crowd.safeArrival(driver)
  assert.equal(a.score.evacuated,1)
  assert.ok(!a.score.evacuate(driver))
  a.wreck(car)
  assert.equal(a.score.fatalities.civilian,0)
  assert.equal(a.score.vehicles,1)
})

test('TRA-02 a crushed cabin, empty parking bay and occupied sinking wreck have separate outcomes',t=>{
  const {a,sedan,step}=scene(t)
  const crushed=sedan(),parked=sedan(-57.82,0,false),sinking=sedan(54.18)
  a.damageVehicle(crushed,crushed.p.clone().add(vec(0,.52,0)),UP,.82)
  assert.ok(crushed.driver.dead&&crushed.driver.cause==='crush')
  assert.equal(a.score.total,0)
  assert.ok(!parked.driver&&!parked.cabin.some(p=>p.rider))
  a.wreck(crushed)
  a.wreck(parked)
  assert.equal(a.score.fatalities.civilian,1)
  a.activate(sinking)
  sinking.p.set(56,-4,-341)
  sinking.body.setTranslation(sinking.p,true)
  step(1)
  assert.ok(sinking.submerged&&sinking.wrecked&&sinking.driver.state==='trapped')
  assert.equal(a.score.trapped,1)
  const points=a.score.total
  step(160)
  assert.ok(!sinking.body&&sinking.driver.cause==='submersion'&&!sinking.occupied)
  assert.equal(a.score.trapped,0)
  assert.equal(a.score.fatalities.civilian,2)
  assert.equal(a.score.vehicles,3)
  assert.equal(a.score.total,points)
})

test('TRA-02 a reachable exit is delayed while held or when the crowd budget is full',t=>{
  const {a,sedan,crowd,step}=scene(t)
  const car=sedan()
  a.activate(car)
  const capacity=crowd.evacuationLimit
  crowd.evacuationLimit=0
  step(90)
  assert.ok(car.occupied&&a.score.trapped===1)
  crowd.evacuationLimit=capacity
  a.held=car
  advanceDriver(a,car)
  assert.ok(car.occupied&&a.score.trapped===1)
  a.held=null
  step(38)
  assert.ok(!car.occupied&&crowd.people[0]===car.driver&&a.score.trapped===0)
})

test('TRA-02 sustained cabin fire accounts for one driver even when the wreck later sinks',t=>{
  const {a,sedan}=scene(t)
  const car=sedan()
  a.wreck(car)
  const points=a.score.total
  a.fx={fires:[{obj:car,life:5,p:car.p,r:2.1}]}
  advanceDriver(a,car)
  a.time=3
  advanceDriver(a,car)
  assert.ok(car.occupied&&a.score.trapped===1)
  a.time=3.25
  advanceDriver(a,car)
  assert.ok(!car.occupied&&car.driver.cause==='fire'&&a.score.trapped===0)
  car.p.set(56,-15,-341)
  car.submerged=true
  a.remove(car)
  assert.equal(a.score.fatalities.civilian,1)
  assert.equal(a.score.total,points)
})

test('TRA-03 an inner patch stops its own lane, leaves the outer route open and permits safe merging',t=>{
  const {a}=scene(t)
  const b=createBridge(3,roads[3])
  a.bridges.push(b)
  for(const u of b.units)a.physics.mountBridge(u)
  const city={expanded:true,bridges:[b]}
  const cut=b.deck[17].cells[4].p.clone().setY(6)
  const guide={setNextKinematicTranslation(){},setNextKinematicRotation(){}}
  function follow(seconds){
    const grid=new TrafficGrid(),cars=traffic(city).filter(c=>c.quay)
    for(const c of cars)c.body=guide
    const stats={outer:0,inner:0}
    for(let i=0;i<seconds/dt;i++){
      grid.update([],null,[],[],cars)
      for(const c of cars){
        const x=c.p.x
        assert.ok(!drive(c,dt,i*dt,grid.streets[c.street],grid))
        if(i<18/dt&&x<cut.x&&c.p.x>=cut.x)stats[c.quayLane>4?'outer':'inner']++
      }
      if(i%4===0)for(let k=0;k<cars.length;k++)for(let j=0;j<k;j++){
        const c=cars[k],o=cars[j]
        const d=c.p.distanceToSquared(o.p)
        if(d>28)continue
        const local=o.p.clone().sub(c.p).applyQuaternion(c.q.clone().invert())
        assert.ok(Math.abs(local.x)>2||Math.abs(local.z)>4.56)
      }
    }
    return stats
  }
  const intact=follow(18)
  const hit=a.physics.ray(cut,input.dir,9)
  assert.ok(hit?.obj===b.deck[17])
  a.cut(hit,input.dir)
  assert.equal(b.deck[17].passMask,11)
  const damaged=follow(60)
  assert.ok(intact.outer===5&&intact.inner>0)
  assert.ok(damaged.inner===0&&damaged.outer>=4)
})
