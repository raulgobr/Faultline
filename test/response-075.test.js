import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Arena} from '../src/game/arena.js'
import {Crowd} from '../src/game/crowd.js'
import {resolveContact} from '../src/game/outcomes.js'
import {Physics,stepSize as dt} from '../src/game/physics.js'
import {Response} from '../src/game/response.js'
import {SceneBatches} from '../src/game/render-scene.js'
import {Score} from '../src/game/score.js'
import {Targets} from '../src/game/targets.js'
import {roadHazards} from '../src/game/traffic.js'
import {FORWARD,UP,vec,rot,MAT} from '../src/game/common.js'

await Physics.ready()

// Only the ground and the test vehicles are physical. Moving a unit to its
// bay directly isolates dispatch and sight from traffic and turn timing.
function scene(t,eye=vec(0,1.67,0)){
  const physics=new Physics(),events=[]
  t.after(()=>physics.dispose())
  const player={eye,dir:FORWARD.clone(),velocity:vec(),yaw:0}
  const a=Object.assign(Object.create(Arena.prototype),{
    physics,objects:[],active:new Set(),rubble:new Set(),ruins:[],cars:[],falling:[],revision:0,
    city:{towers:[],props:[],fixed:[]},fx:{fires:[]},time:0,score:new Score(),
    emit(kind){events.push(kind)}
  })
  const r=a.response=new Response(a,player)
  const c=a.crowd=new Crowd(a)
  while(c.people.length)c.remove(c.people.length-1)
  c.refreshBins()
  function park(u,x=u.route.goal.x,z=u.route.goal.z){
    u.stopped=true
    u.speed=0
    u.v.set(0,0,0)
    u.p.set(x,u.p.y,z)
    u.body.setTranslation(u.p,true)
    u.body.setNextKinematicTranslation(u.p)
    physics.step()
    return u
  }
  function unload(u){
    for(let i=0;i<2;i++){c.time+=.6;c.deploy()}
    assert.ok(c.deployed.has(u)&&u.crew.length===2)
  }
  return {a,r,c,player,events,park,unload}
}

function stationed(t,kind='patrol'){
  const f=scene(t),{a,r,c,player,park,unload}=f
  if(kind==='patrol'){r.level=1;r.points=190;r.coolAt=60}
  const unit=park(r.deploy(kind,player.eye),0,-16)
  unload(unit)
  for(const person of unit.crew){
    person.p.set(person.offset*3,0,-8)
    person.station.copy(person.p)
    person.cooldown=0
    c.index(person)
  }
  function run(seconds){
    for(let i=Math.round(seconds/dt);i>0;i--){
      a.time+=dt
      r.step(dt)
      a.physics.step()
      c.step(dt,player.eye,player)
    }
  }
  const hit=person=>resolveContact(c,{person,p:person.p.clone(),bodyPart:'leg'},FORWARD,3.8,'auto')
  return {...f,unit,run,hit}
}

test('RES-01 injured officers hold their slot and resume fire only after recovery and identification',t=>{
  const {a,r,player,unit,events,run,hit}=stationed(t)
  run(.1)
  assert.ok(unit.crew.every(p=>p.lastShot>0))
  events.length=0
  unit.crew.forEach(hit)
  run(3.8)
  assert.ok(unit.crew.every(p=>p.injury?.pause>0&&!p.aiming))
  assert.ok(r.units.every(u=>u===unit||u.care)&&r.units[0]===unit&&a.score.injured===2,'nobody replaces them')
  player.vanished=true
  r.event('vanish',player.eye)
  run(.6)
  player.vanished=false
  r.event('arrival',player.eye)
  run(2.5)
  assert.ok(r.searching&&!events.includes('enemyShot'))
  assert.equal(a.score.injured,0)
  run(.25)
  assert.ok(!r.searching&&!events.includes('enemyShot')&&events.includes('reacquire'))
  run(.5)
  assert.ok(unit.crew.every(p=>p.lastShot>r.reveal))
  assert.equal(a.score.fatalities.officer,0)
  assert.equal(r.points,190)
})

test('RES-01 crouching behind low cover breaks sight until the officers rise',t=>{
  const {a,r,player,unit,events,run,hit}=stationed(t)
  a.physics.solid(vec(0,.71,-6.8),vec(14,1.42,.1),{kind:'tower'})
  a.physics.step()
  assert.ok(r.sighted())
  unit.crew.forEach(hit)
  player.vanished=true
  r.event('vanish',player.eye)
  run(.1)
  player.vanished=false
  r.event('arrival',player.eye)
  run(2.7)
  assert.ok(r.searching&&!r.sighted()&&!events.includes('reacquire'))
  run(1.5)
  assert.ok(!r.searching&&r.sighted()&&events.includes('reacquire'))
})

test('RES-01 a fatal follow-up while injured counts once and queues the next tier on its usual delay',t=>{
  const {a,r,player,unit,hit}=stationed(t)
  const officer=unit.crew[0]
  r.event('auto',player.eye)
  assert.ok(hit(officer)&&a.score.injured===1&&r.points===190&&!r.pending)
  assert.ok(hit(officer)&&!hit(officer))
  assert.equal(a.score.injured,0)
  assert.equal(a.score.fatalities.officer,1)
  assert.equal(r.points,207)
  assert.ok(r.level===1&&r.pending===1&&r.advance>29)
})

test('RES-02 an injured crew stops both hoses, keeps the call and resumes suppression',t=>{
  const {a,r,unit,run,hit}=stationed(t,'engine')
  const fire={p:vec(0,1,0),life:20,r:2}
  a.fx.fires.push(fire)
  r.event('fire',fire.p,2)
  run(.1)
  assert.ok(unit.crew.every(p=>p.jet)&&fire.life<20)
  const life=fire.life
  unit.crew.forEach(hit)
  run(3.8)
  assert.ok(unit.crew.every(p=>p.injury?.pause>0&&!p.jet&&!p.aiming))
  assert.equal(fire.life,life)
  assert.ok(r.units.every(u=>u===unit||u.care)&&r.units[0]===unit,'nobody replaces them')
  run(.5)
  assert.ok(unit.crew.every(p=>p.jet)&&fire.life<life)
  assert.equal(a.score.fatalities.firefighter,0)
})

test('RES-01 a surviving officer can identify a player, an empty patrol releases its wave slot',t=>{
  const {a,r,c,player,park,unload,events}=scene(t)
  r.level=1
  r.points=10
  const car=park(r.deploy('patrol',player.eye),0,-16)
  unload(car)
  const [first,second]=car.crew
  c.kill(first,UP,1)
  assert.ok(r.sighted())
  c.kill(second,UP,1)
  assert.equal(a.score.fatalities.officer,2)
  assert.ok(!r.sighted())
  player.vanished=true
  r.event('vanish',player.eye)
  r.step(dt)
  assert.ok(!r.units.length&&r.parked.includes(car))
  player.vanished=false
  r.event('arrival',player.eye)
  a.time=3
  r.step(dt)
  assert.ok(r.searching&&!events.includes('reacquire')&&!r.units.length)
  assert.ok(!new Targets({getContext:()=>({})}).focus(a,player))
  a.time=9.9
  r.step(dt)
  assert.equal(r.serial,1)
  a.time=10.1
  r.step(dt)
  assert.ok(r.units.length===1&&r.units[0]!==car&&r.units[0].kind==='patrol')
  assert.equal(r.level,1)
  assert.equal(r.serial,2)
})

test('RES-02 dispatch uses the actual parking spot and living crew for hose reach',t=>{
  const {a,r,c,park,unload}=scene(t)
  const call=x=>{
    const f={p:vec(x,1,0),life:12,r:2.1}
    a.fx.fires=[f]
    r.event('fire',f.p,2.1)
    r.reinforcements()
    a.time+=5
  }
  call(0)
  const truck=r.units[0]
  assert.ok(truck.route.goal.x<-15)
  call(0)
  assert.equal(r.units.length,1)
  park(truck)
  unload(truck)
  c.kill(truck.crew[0],UP,1)
  call(0)
  assert.equal(r.units.length,1)
  call(39)
  assert.equal(r.units.length,2)
  assert.ok(r.units[1].site.x===39)
  call(-110)
  assert.equal(r.units.length,2)
})

test('RES-02 a truck with both firefighters lost cannot claim a fresh call at the same address',t=>{
  const {a,r,c,park,unload}=scene(t)
  const fire={p:vec(0,1,0),life:10,r:2}
  const old=park(r.deploy('engine',fire.p,fire))
  unload(old)
  for(const person of old.crew)c.kill(person,UP,1)
  a.fx.fires.push(fire)
  r.event('fire',fire.p,2)
  r.step(dt)
  assert.ok(r.parked.includes(old)&&!r.units.includes(old))
  assert.ok(r.units.length===1&&r.units[0].kind==='engine')
  assert.equal(a.score.fatalities.firefighter,2)
})

test('RES-02 blocked doors grant only a short unloading grace period',t=>{
  const {a,r,c,park}=scene(t)
  const fire={p:vec(0,1,0),life:10,r:2}
  const truck=park(r.deploy('engine',fire.p,fire))
  c.exitBlocked=()=>true
  c.deploy()
  assert.ok(c.disembarking.has(truck))
  a.fx.fires.push(fire)
  r.event('fire',fire.p,2)
  r.step(dt)
  assert.equal(r.units.length,1)
  a.time=1.3
  r.step(dt)
  assert.equal(r.units.length,2)
})

test('RES-03 a shore patrol holds its post during a midspan search and leaves after a district change',t=>{
  const {a,r,player,park}=scene(t,vec(56,2,-349))
  r.level=1
  r.points=164
  r.coolAt=60
  const car=park(r.deploy('patrol',player.eye))
  car.age=10
  r.searching=r.areaReported=true
  r.reveal=0
  a.time=10
  r.step(dt)
  assert.ok(r.lastKnown.equals(player.eye)&&r.lastKnown.distanceTo(car.p)>112)
  assert.ok(r.units.includes(car)&&r.searching&&!r.canEngage('patrol',car.p))
  assert.equal(r.serial,1)
  player.eye.set(56,2,-620)
  a.time=13
  r.event('shoot',player.eye,1)
  r.step(dt)
  assert.ok(!r.units.includes(car)&&!r.searching)
  assert.ok(r.units.length===1&&r.units[0].route.goal.z<-500)
})

test('RES-05 stars hold while a unit sees the player and fade once the player hides',t=>{
  const {a,r,player,park}=scene(t)
  r.level=2
  r.points=260
  r.coolAt=5
  r.dispatch=Infinity
  const car=park(r.deploy('patrol',player.eye),0,-27)
  const run=seconds=>{for(let i=Math.round(seconds/dt);i>0;i--){a.time+=dt;r.updateLevel()}}
  assert.ok(r.sighted())
  run(60)
  assert.equal(r.level,2,'an open view keeps the chase going')
  car.body.setTranslation(vec(0,1,-900),true)
  car.p.set(0,1,-900)
  assert.ok(!r.sighted())
  run(12)
  assert.equal(r.level,2,'the search starts before a star fades')
  run(9)
  assert.equal(r.level,1)
  run(10)
  assert.equal(r.level,0)
})

test('RES-04 last-star stand-down preserves a visible collider and model, then clears behind the camera',t=>{
  const {a,r,c,player,park}=scene(t)
  r.level=1
  r.points=10
  r.coolAt=17
  r.observe=99 // the crew looks the other way while the last star runs out
  const car=park(r.deploy('patrol',player.eye),0,-27)
  car.age=17
  a.time=17
  r.step(dt)
  assert.ok(r.level===0&&r.parked.includes(car)&&!r.units.length)
  assert.ok(a.active.has(car)&&!car.body.isKinematic())
  assert.ok(car.strobes.every(s=>s.a.mat!==MAT.GLOW))
  assert.ok(roadHazards(a.active).some(h=>h.p===car.p))
  c.refreshBins()
  assert.ok([...c.bins.values()].some(bin=>bin.includes(car)))
  const batches=new SceneBatches()
  const cam={position:player.eye,quaternion:rot(),fov:72,aspect:16/9}
  batches.setup(a)
  const modelCount=()=>{
    batches.update(a,cam,'high',true)
    return [...batches.moving.shapes.values()].reduce((sum,g)=>sum+g.count,0)
  }
  for(let i=0;i<60;i++){
    a.time+=dt
    r.step(dt)
    a.physics.step()
    a.physics.read(car)
  }
  assert.ok(modelCount()>0)
  const line=car.p.clone().sub(player.eye).normalize()
  assert.ok(a.physics.ray(player.eye,line,31,null,true)?.obj===car)
  player.dir.negate()
  a.time+=1
  r.step(dt)
  assert.ok(!r.parked.length&&!a.objects.includes(car)&&!car.body&&!a.active.has(car))
  assert.equal(modelCount(),0)
})

test('RES-04 a crowded stand-down bounds the off-duty pool and leaves destruction statistics unchanged',t=>{
  const {a,r,player,park}=scene(t)
  for(let i=0;i<10;i++){
    const u=park(r.deploy('patrol',player.eye),i*5-22,-48)
    u.age=13
    a.time+=1
    r.step(dt)
    assert.ok(r.parked.length<=8)
  }
  assert.ok(r.parked.length===8&&a.objects.length===8&&a.active.size===8)
  assert.equal(a.score.counts.patrol,0)
  // They stay for as long as they are in the picture, even from far away.
  player.eye.set(180,30,190)
  a.time+=1
  r.step(dt)
  assert.equal(r.parked.length,8)
  player.dir.negate()
  a.time+=1
  r.step(dt)
  assert.ok(!r.parked.length&&!a.objects.length&&!a.active.size)
})

test('RES-04 destroying a retired patrol transfers it to wreckage without delaying the next dispatch',t=>{
  const {a,r,player,park}=scene(t)
  const car=park(r.deploy('patrol',player.eye),0,-20)
  car.age=12
  r.step(dt)
  assert.ok(r.parked.includes(car))
  r.damage(car,car.p.clone(),100,UP)
  r.reviewParked(1)
  assert.ok(!r.parked.length&&r.wrecks.length===1&&r.wrecks[0].u===car)
  assert.ok(car.body&&a.objects.includes(car))
  assert.equal(a.score.counts.patrol,1)
  assert.equal(r.reserve.patrol,undefined)
})
