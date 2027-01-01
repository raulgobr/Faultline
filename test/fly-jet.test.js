import test from 'node:test'
import assert from 'node:assert/strict'
import {flightRun} from './helpers/flight.js'
import {vec} from '../src/game/common.js'
import {CEILING,ceilingOver,sidesAt} from '../src/game/pilot-air-tools.js'

// The avenue runs along z at x=0, from one shore of the island to the other.
const avenue={kind:'jet',x:0,z:215,yaw:0}
const jetRun=(t,more)=>{const run=flightRun(t,{parked:[avenue],...more});return {...run,u:run.find('jet')}}
const near=(a,b,by,what)=>assert.ok(Math.abs(a-b)<=by,`${what}: ${a} is not within ${by} of ${b}`)

test('a jet stands on its own wheels with an empty seat',t=>{
  const {u,step,arena}=jetRun(t)
  step(1)
  near(u.p.y,2.44,.25,'wheels on the road')
  assert.equal(u.gear.out,1)
  assert.ok(u.pilot.length>0&&u.pilot.every(({a})=>a.s.x===0),'nobody sits in it')
  assert.ok(arena.garage.some(a=>a.obj===u&&a.name==='Fighter jet'))
})

test('it rolls down the avenue, lifts off only when it is fast enough, and draws in the gear',t=>{
  const run=jetRun(t),{u}=run,craft=run.sit(u)
  assert.equal(craft.wings,'jet')
  assert.ok(u.pilot.every(({a})=>a.s.x>0),'somebody sits in it')
  run.face(0)
  run.hold('KeyW','Space')
  run.step(2.5)
  assert.ok(craft.flight.ground,'too slow yet')
  assert.ok(craft.warning)
  run.hold('KeyW','Space','ShiftLeft')
  run.step(6,()=>craft.flight.ground)
  assert.ok(!craft.flight.ground,'in the air')
  assert.ok(craft.speed>60&&u.p.z>-236,`off the ground at ${u.p.z}, ${craft.speed} m/s`)
  run.face(0,.35)
  run.hold('KeyW','ShiftLeft')
  run.step(4)
  assert.ok(u.p.y>60,`only ${u.p.y} m up`)
  assert.equal(u.gear.out,0)
  assert.equal(craft.hp,craft.maxHp)
})

test('it banks into a turn towards the view and comes out level',t=>{
  const run=jetRun(t),{u}=run,craft=run.launch(u,vec(-500,240,-300),0,170)
  run.face(-Math.PI/2)
  run.step(.7)
  assert.ok(craft.flight.bank>.9,`banks only ${craft.flight.bank}`)
  run.step(4)
  assert.ok(Math.abs(craft.flight.bank)<.12,'level again')
  assert.ok(craft.v.x/craft.v.length()>.99,'flies where the player looks')
  near(u.p.y,240,25,'and keeps its height')
})

test('too slow it drops its nose, gets faster and flies on',t=>{
  const run=jetRun(t),{u}=run,craft=run.launch(u,vec(-640,300,300),0,64)
  craft.flight.power=0
  run.face(0,.6)
  run.hold('KeyS')
  let stalled=false,top=0
  run.step(12,()=>{stalled||=craft.warning==='Stall';top=Math.max(top,u.p.y)})
  assert.ok(stalled,'it warns')
  assert.ok(top<390&&u.p.y<top-15&&craft.v.y<-2,`it cannot hang on its engine: ${u.p.y} of ${top} m, ${craft.v.y} m/s`)
  run.face(0,0)
  run.hold('KeyW')
  run.step(5)
  assert.ok(craft.speed>90&&craft.hp===craft.maxHp)
  assert.ok(u.p.y>40,`${u.p.y} m`)
})

test('at 260 m/s no wall lets it through, whatever the angle',t=>{
  const run=jetRun(t),{arena,player}=run
  const b=arena.city.towers.filter(b=>b.top>60&&Math.abs(b.x)<150&&Math.abs(b.z)<150)[0]
  // The place of every step is checked against the box of the tower.
  const u=run.find('jet'),craft=run.launch(u,vec(b.x-190,b.top*.55,b.z+b.d*.31),-Math.PI/2,260)
  run.hold('ShiftLeft')
  let inside=0
  run.step(1.6,()=>{
    if(player.craft!==craft)return false
    if(Math.abs(u.p.x-b.x)<b.w*.5-2&&Math.abs(u.p.z-b.z)<b.d*.5-2)inside++
  })
  assert.equal(inside,0)
  assert.ok(player.craft===null,'it has crashed')
  assert.ok(player.arrival>1&&player.flying,'and the player is out')
  assert.ok(u.crashed)
})

test('a mast between the wings is hit as well',t=>{
  const run=jetRun(t),{u,arena}=run
  const o={kind:'tower',p:vec(3.2,100,40),s:vec(.12,60,.12),q:u.q.clone().identity(),parts:[]}
  o.collider=arena.physics.solid(o.p,o.s,o)
  const craft=run.launch(u,vec(0,100,200),0,255)
  run.hold('ShiftLeft')
  run.step(1,()=>craft.hp===craft.maxHp)
  assert.ok(craft.hp<craft.maxHp,'the wing has met it')
})

test('the edge of the world and the ceiling turn it back smoothly',t=>{
  const run=jetRun(t),{u}=run,craft=run.launch(u,vec(300,200,-100),-Math.PI/2,250)
  run.hold('ShiftLeft')
  let out=0,sharp=0
  const last=craft.v.clone().normalize()
  run.step(14,()=>{
    out=Math.max(out,u.p.x-sidesAt(u.p).right)
    const now=craft.v.clone().normalize()
    sharp=Math.max(sharp,now.angleTo(last)*60)
    last.copy(now)
  })
  assert.ok(out<190,`${out} m out`)
  assert.ok(sharp<1.7,`turned at ${sharp} rad/s`)
  assert.ok(run.player.craft===craft&&craft.hp===craft.maxHp)
  assert.ok(run.seen('notice').length>=1)
  run.face(run.player.yaw,1.2)
  let top=0
  run.step(9,()=>{top=Math.max(top,u.p.y)})
  assert.ok(top>300&&top<CEILING+30,`${top} m`)
})

test('over the mountains the sky is higher, and has an end as well',t=>{
  const run=jetRun(t),{u}=run,craft=run.launch(u,vec(-100,520,-1700),0,200)
  run.hold('ShiftLeft')
  run.face(0,1.2)
  let top=0
  run.step(9,()=>{top=Math.max(top,u.p.y)})
  assert.ok(run.player.craft===craft&&craft.hp===craft.maxHp)
  assert.ok(top>CEILING+120&&top<ceilingOver(-1900)+30,`${top} m`)
})

test('it comes down on the avenue with the gear out, rolls and stops',t=>{
  const run=jetRun(t),{u}=run,craft=run.launch(u,vec(0,34,232),0,70)
  craft.flight.power=.1
  run.hold('KeyS')
  run.step(9,()=>{
    // Eyes on a point down the road, as anybody would do it.
    const to=vec(0,0,u.p.z-95).sub(u.p).normalize()
    run.face(0,craft.flight.ground?0:Math.asin(to.y))
    return !craft.flight.ground
  })
  assert.ok(craft.flight.ground,`still ${craft.height} m up at z ${u.p.z}`)
  assert.equal(u.gear.out,1)
  assert.ok(craft.hp>craft.maxHp*.9,`${craft.hp} left`)
  run.step(7)
  assert.ok(Math.abs(craft.speed)<5,`${craft.speed} m/s`)
  assert.ok(u.p.z>-236,'on the island')
  run.player.dismount(run.arena)
  run.step(1)
  assert.ok(u.hp>0&&u.body&&u.p.y<3.2,'it stands there for the next flight')
  assert.ok(run.player.grounded||run.player.eye.y<8)
})

test('shot down it burns and comes down on the city, the player gets away and glides',t=>{
  const run=jetRun(t),{u,player,response}=run,craft=run.launch(u,vec(-60,210,120),0,150)
  craft.strike(craft.hp+50,u.p.clone(),vec(0,-1,0))
  assert.ok(player.craft===null)
  assert.ok(player.gliding&&player.arrival>1)
  assert.ok(u.failing&&!u.wrecked,'not gone in the air')
  const from=player.eye.y,score=run.arena.score.total
  run.step(2)
  assert.ok(player.eye.y<from-4,'he sinks')
  run.step(9)
  assert.ok(u.crashed,'it has come down')
  assert.ok(run.seen('blast').some(e=>e.size>6))
  assert.ok(response.hp>50)
  assert.ok(run.arena.score.total-score<400,'nobody is paid for the loss of his own jet')
  player.eye.y=300
  run.step(1)
  assert.ok(player.eye.y<300&&player.eye.y>240,'from above the limit he comes down as well, without a jump')
})

test('cars on the road fly out of its way and cost it something',t=>{
  const run=jetRun(t,{traffic:true}),{u,arena}=run
  for(const car of [...arena.cars])if(Math.abs(car.p.x)<9&&car.p.z>60)arena.remove(car)
  const car=arena.cars.find(c=>c.kind==='car'||c.kind==='cab')
  car.p.set(0,.75,150)
  arena.physics.remove(car)
  arena.physics.attach(car)
  car.active=true
  arena.active.add(car)
  const craft=run.sit(u)
  craft.flight.speed=40
  run.face(0)
  run.hold('KeyW')
  let high=0
  run.step(2.4,()=>{high=Math.max(high,u.p.y)})
  assert.ok(run.player.craft===craft,'it rolls on')
  assert.ok(high<2.9,`it does not climb over the car: ${high}`)
  assert.ok(craft.hp<craft.maxHp&&craft.hp>craft.maxHp*.4,`${craft.hp} left`)
  assert.ok(car.p.distanceTo(vec(0,.75,150))>3||car.wrecked)
})
