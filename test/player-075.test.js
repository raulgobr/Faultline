import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Arena} from '../src/game/arena.js'
import {Player} from '../src/game/player.js'
import {Response} from '../src/game/response.js'
import {Physics,stepSize as dt} from '../src/game/physics.js'
import {canStand,destination,relocate} from '../src/game/navigation.js'
import {EDGE,FORWARD,MAT,rot,vec} from '../src/game/common.js'
import {traffic,TrafficGrid,drive} from '../src/game/traffic.js'
import {buildDeck,createBridge,updateBridgePose} from '../src/game/bridge-model.js'
import {roads} from '../src/game/harbor.js'

await Physics.ready()
const still={held:()=>false,stickX:0,stickY:0}
const boost={...still,held:key=>key==='KeyW'||key==='ShiftLeft'}

for(const offset of [0,.2])test(`PLA-01 a moving SUV cannot enclose the player at offset ${offset} m`,t=>{
  const arena=new Arena(),player=new Player()
  t.after(()=>arena.dispose())
  arena.response=new Response(arena,player)
  const car=arena.cars[0],front=FORWARD.clone().applyQuaternion(car.q)
  const goal=car.p.clone().addScaledVector(front,7).add(vec(offset,0,0))
  assert.ok(relocate(arena,player,destination(arena,goal.x,goal.z,'street')))
  assert.ok(!player.flying&&car.kind==='suv')
  player.arrival=0
  for(let i=0;i<90;i++){
    player.move(dt,still,arena)
    const before=car.velocity
    arena.step(dt,{origin:player.eye,dir:player.dir})
    const clearance=player.eye.clone().sub(car.p).dot(front)-car.s.z*.5
    assert.ok(clearance>=.36,'front bumper entered player capsule')
    assert.ok(before-car.velocity<=8.81*dt,'unbounded braking')
    assert.ok(player.eye.y<1.8,'unexpected lift')
  }
  assert.ok(car.velocity<.02&&arena.response.hp===100)
  player.vanished=true
  for(let i=0;i<25;i++)arena.step(dt,{origin:player.eye,dir:player.dir})
  assert.ok(car.velocity>.9,'the driver still sees a vanished player')
})

test('PLA-01 a parked SUV still blocks a sprint and a bridge driver stops before contact with enough warning',t=>{
  const bridge=createBridge(1,roads[1])
  const cars=traffic({expanded:true,bridges:[bridge]})
  const parked=cars.find(c=>!c.speed&&c.kind==='suv')
  const physics=new Physics(),player=new Player()
  t.after(()=>physics.dispose())
  parked.p.set(0,.845,0)
  parked.q.set(0,0,0,1)
  physics.attach(parked,true)
  player.eye.set(0,1.735,5)
  player.flying=false
  player.yaw=player.pitch=0
  player.orient()
  for(let i=0;i<60;i++)player.move(dt,boost,{physics})
  assert.ok(player.eye.z>parked.s.z*.5+.35&&player.eye.z<3)

  const grid=new TrafficGrid(),car=cars.find(c=>c.quay&&Math.abs(c.p.x)>310&&Math.abs(c.p.x)<350)
  physics.attach(car,true)
  grid.player=player
  player.eye.copy(car.p).setY(1.81)
  player.eye.x+=car.sign*21
  for(let i=0;i<220;i++)assert.ok(!drive(car,dt,i*dt,[],grid))
  assert.ok(car.velocity<.02&&Math.abs(player.eye.x-car.p.x)-car.s.z*.5>1.3)
  player.eye.y=12
  for(let i=220;i<260;i++)assert.ok(!drive(car,dt,i*dt,[],grid))
  assert.ok(car.velocity>1,'flyover blocks traffic')
})

test('PLA-01 an approaching bumper cannot push the player into a solid wall',t=>{
  const physics=new Physics(),arena={physics},player=new Player()
  t.after(()=>physics.dispose())
  const car=traffic()[0]
  car.p.set(0,.845,-.3)
  car.q.set(0,1,0,0)
  physics.attach(car,true)
  physics.solid(vec(0,2,3.2),vec(5,4,.1),{kind:'ground'})
  player.eye.set(0,1.67,2.7)
  assert.ok(canStand(arena,player.eye))
  player.traffic.watch(car,player.eye)
  car.p.z=.23
  car.body.setNextKinematicTranslation(car.p)
  physics.step()
  player.traffic.finish(arena,player)
  assert.ok(canStand(arena,player.eye))
  assert.ok(player.eye.y>3.3&&player.eye.z<2.77,'player must clear the hood on the near side of the wall')
})

function crossing(t,k){
  const b=createBridge(k,roads[k]),physics=new Physics(),grid=new TrafficGrid(),p=new Player()
  t.after(()=>physics.dispose())
  const city={expanded:true,bridges:[b],towers:[]}
  const a={physics,city,bridges:[b],trafficGrid:grid,emit(){}}
  physics.expandHarbor()
  for(const d of b.deck)physics.mountBridge(d)
  let time=0
  function tick(car,input=still){
    p.move(dt,input,a)
    p.traffic.watch(car,p.eye)
    assert.ok(!drive(car,dt,time+=dt,[],grid))
    physics.step()
    p.traffic.finish(a,p)
  }
  return {a,b,p,tick,cars:traffic(city)}
}

for(const pitch of [.09,-.09])test('PLA-01 a braking SUV keeps the player on a tilted road, pitch '+pitch,t=>{
  const {a,b,p,tick,cars}=crossing(t,3),d=b.deck[14]
  d.q.multiply(rot(pitch,0,.075))
  d.p.y-=.18
  updateBridgePose(d)
  a.physics.mountBridge(d)
  b.revision++
  const car=cars.find(c=>c.quay&&c.quayLane<3)
  car.course=d.p.x-2.4-EDGE-2.6
  car.p.set(d.p.x-2.4,1,b.origin.z+car.quayLane)
  car.speed=car.velocity=5.6
  a.physics.attach(car,true)
  assert.ok(relocate(a,p,destination(a,car.p.x+3.2,car.p.z,'street'))&&!p.flying)
  const x=p.eye.x
  for(let i=0;i<80;i++){
    tick(car)
    const height=p.eye.y-b.surfaceAt(p.eye)
    const normal=FORWARD.clone().applyQuaternion(car.q)
    const center=p.eye.clone().add(vec(0,-.74,0))
    assert.ok(center.sub(car.p).dot(normal)>car.s.z*.5+.36)
    assert.ok(height>1.63&&height<1.8,'blocked bumper launched the player off the road')
  }
  assert.ok(p.eye.x>x+1&&car.velocity<.02&&!p.flying)
})

test('PLA-01 a push from the seawall onto a lost panel allows one rescue and a new grapple',t=>{
  const {a,b,p,tick,cars}=crossing(t,0),d=b.deck[0]
  const car=cars.find(c=>c.kind==='suv'&&c.speed&&c.sign<0&&!c.axis)
  car.p.set(b.origin.x+1.82,.845,-EDGE+3.86)
  car.q.copy(rot())
  car.speed=car.velocity=5.8
  car.outside=false
  car.peers=[]
  a.physics.attach(car,true)
  p.eye.copy(car.p).add(vec(0,0,-3.2)).setY(1.735)
  p.flying=false
  for(let i=0;i<55;i++){
    tick(car)
    assert.ok(p.eye.y<1.9&&car.p.z-p.eye.z>car.s.z*.5+.36)
  }
  assert.ok(p.eye.z< -EDGE-.4&&!p.flying&&car.velocity<.02)
  const hit=a.physics.ray(p.eye,vec(0,-1),3)
  assert.ok(hit?.obj===d&&hit.tile.alive)
  hit.tile.alive=false
  buildDeck(d)
  a.physics.mountBridge(d)
  b.revision++
  let rescues=0
  const descend={...still,held:k=>k==='KeyC'}
  for(let i=0;i<150;i++){
    const before=p.waterRescue
    tick(car,descend)
    if(p.waterRescue>before)rescues++
    assert.ok(p.eye.y>=.15)
  }
  assert.ok(rescues===1&&p.flying&&p.waterGuard&&p.eye.y>2.5&&canStand(a,p.eye))
  const next=d.cells[5]
  p.dir.copy(next.p).setY(.12).sub(p.eye).normalize()
  p.action('KeyQ',a,{notify(){}},{play(){}})
  assert.ok(p.anchor?.tile===next)
  const distance=p.eye.distanceTo(p.tether)
  tick(car,{...still,held:k=>k==='KeyQ'})
  assert.ok(p.tether&&p.eye.distanceTo(p.tether)<distance&&!p.waterGuard)
  tick(car)
  assert.ok(!p.tether&&p.flying)
})

test('PLA-02 grabbing a mast leaves no duplicate physical shaft and still releases other fittings',t=>{
  const a=new Arena()
  t.after(()=>a.dispose())
  for(const x of [28,84,140]){
    const tower=a.city.towers.find(b=>b.x===x&&b.z===-140)
    const mast=tower.crown.find(m=>m.shape==='rod'&&m.mat===MAT.METAL&&m.s.y>7&&m.s.x>.16&&m.q.w>.999)
    const eye=mast.p.clone().add(vec(0,0,8))
    assert.ok(a.physics.ray(eye,FORWARD,12)?.part===mast)
    assert.ok(a.grab(eye,FORWARD))
    assert.ok(!tower.crown.includes(mast)&&a.held.s.equals(mast.s)&&a.held.body)
    const free=[...a.rubble].filter(o=>o.originTower===tower&&o.roofSpall)
    assert.ok(free.length>0,'unrelated fittings should still fall')
    assert.ok(!free.some(o=>o.parts[0].shape==='rod'&&o.s.x===mast.s.x&&
      Math.hypot(o.p.x-mast.p.x,o.p.z-mast.p.z)<.001))
    a.grab(eye,FORWARD)
  }
})

test('PLA-03 tapping the cutter, switching tools or vanishing cannot clear its contact interval',t=>{
  const ticks=[]
  const a=new Arena('free',kind=>{if(kind==='spark')ticks.push(Math.round(a.time/dt))})
  t.after(()=>a.dispose())
  a.physics.solid(vec(0,200,-4),vec(10,10,.08),{kind:'ground'})
  const origin=vec(0,200,0)
  const player=new Player()
  player.eye.copy(origin)
  a.response=new Response(a,player)
  for(let i=0;i<120;i++){
    const gap=i<60&&i%2===1
    player.vanished=gap&&i%8===1
    a.step(dt,{origin,dir:FORWARD,weapon:gap&&i%8===3?4:1,fire:!gap})
    if(gap)assert.ok(a.beam===null)
  }
  assert.equal(ticks.length,30)
  assert.ok(ticks.every((tick,i)=>tick===4*i+1))
})
