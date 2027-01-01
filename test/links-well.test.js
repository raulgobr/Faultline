import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Arena} from '../src/game/arena.js'
import {Physics,stepSize as dt} from '../src/game/physics.js'
import {Player} from '../src/game/player.js'
import {Response} from '../src/game/response.js'
import {vec} from '../src/game/common.js'

await Physics.ready()

// The streets without traffic, and only the units that a test calls itself.
function city(t){
  const arena=new Arena('free',()=>{},false,{areas:['oldtown']}),player=new Player()
  t.after(()=>arena.dispose())
  player.eye.set(100,2,100)
  const r=arena.response=new Response(arena,player)
  arena.trafficGrid.player=player
  for(const car of [...arena.cars])arena.remove(car)
  arena.trafficGrid.around.waiting.length=0
  arena.trafficGrid.inflow={next:Infinity,gates:[]}
  r.lastKnown.copy(player.eye)
  const run=(seconds,each)=>{
    for(let i=0;i<seconds/dt;i++){
      r.dispatch=r.advance=r.coolAt=1e9
      r.level=5
      r.hp=100
      arena.step(dt,{origin:player.eye,dir:vec(0,0,-1)})
      each?.()
    }
  }
  run(dt)
  const well=p=>arena.wells.push({p,age:0,life:3.24,nextPulse:0})
  return {arena,player,r,run,well}
}

test('a well lifts a police car off the road, and its blast hits it',t=>{
  const {arena,r,run,well}=city(t),car=r.deploy('patrol',r.lastKnown)
  run(1)
  assert.ok(car?.route&&car.speed>4)
  car.hp=car.maxHp=1e4
  well(car.p.clone().add(vec(0,7,0)))
  let high=0
  run(3,()=>{high=Math.max(high,car.p.y)})
  assert.ok(car.dislodged&&!car.route,'it is still on its way')
  assert.ok(high>3,'it rose to '+high.toFixed(1)+' m')
  assert.ok(r.units.includes(car))
  const before=car.hp
  run(1)
  assert.equal(arena.wells.length,0)
  assert.ok(car.hp<before,'the blast missed it')
})
test('a tank is too heavy: it stands still as long as the well pulls, and drives on',t=>{
  const {arena,r,run,well}=city(t),tank=r.deploy('tank',r.lastKnown)
  run(1)
  const pace=tank.speed
  assert.ok(tank.route&&pace>4)
  tank.hp=tank.maxHp=1e4
  well(tank.p.clone().add(vec(0,7,0)))
  run(3)
  assert.ok(tank.speed<.5&&!tank.dislodged&&tank.route,'it went on at '+tank.speed.toFixed(1)+' m/s')
  // Without the blast, which would only tell how much a tank stands.
  arena.wells.length=0
  let again=0
  run(4,()=>{again=Math.max(again,tank.speed)})
  assert.ok(again>2,'it stays where it is, '+again.toFixed(1)+' m/s')
})
test('a helicopter is drawn to the well, and one further off flies on',t=>{
  const {r,run,well}=city(t)
  const near=r.deploy('helicopter',r.lastKnown),other=r.deploy('helicopter',r.lastKnown)
  run(12)
  // Outside of its circle, where it never flies by itself.
  const out=near.p.clone().sub(r.lastKnown).setY(0).normalize(),p=near.p.clone().addScaledVector(out,16)
  const before=Math.hypot(near.p.x-p.x,near.p.z-p.z)
  well(p)
  let least=before
  run(2.5,()=>{least=Math.min(least,Math.hypot(near.p.x-p.x,near.p.z-p.z))})
  assert.ok(least<before-7,`${least.toFixed(1)} m of ${before.toFixed(1)}`)
  assert.ok(!near.failing&&!other.failing)
})
