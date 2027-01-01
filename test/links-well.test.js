import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Arena} from '../src/game/arena.js'
import {Physics,stepSize as dt} from '../src/game/physics.js'
import {Player} from '../src/game/player.js'
import {Response} from '../src/game/response.js'
import {vec} from '../src/game/common.js'

await Physics.ready()

// The streets without traffic, and only the units that a test calls itself.
function city(t,perks=null){
  const caught=[],arena=new Arena('free',(kind,p,size)=>{if(kind==='wellCaught')caught.push(size)},false,{areas:['oldtown']}),player=new Player()
  if(perks)arena.perks=perks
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
  return {arena,player,r,run,well,caught}
}

test('a well lifts a police car off the road, and its blast hits it',t=>{
  const {arena,r,run,well,caught}=city(t),car=r.deploy('patrol',r.lastKnown)
  run(1)
  assert.ok(car?.route&&car.speed>4)
  car.hp=car.maxHp=1e4
  well(car.p.clone().add(vec(0,7,0)))
  let high=0
  run(3,()=>{high=Math.max(high,car.p.y)})
  assert.ok(car.dislodged&&!car.route,'it is still on its way')
  assert.ok(high>3,'it rose to '+high.toFixed(1)+' m')
  assert.ok(r.units.includes(car))
  assert.deepEqual(caught,[1])
  const before=car.hp
  run(1)
  assert.equal(arena.wells.length,0)
  assert.ok(car.hp<before,'the blast missed it')
})
test('a truck drives through it until the upgrade, and then flies as well',t=>{
  for(const drag of [0,1]){
    const {r,run,well}=city(t,{drag}),truck=r.deploy('truck',r.lastKnown)
    run(1)
    truck.hp=truck.maxHp=1e4
    well(truck.p.clone().add(vec(0,7,0)))
    let high=0
    run(3,()=>{high=Math.max(high,truck.p.y)})
    assert.equal(!!truck.dislodged,drag>0)
    assert.equal(high>3,drag>0,`upgrade ${drag}: it rose to ${high.toFixed(1)} m`)
  }
})
test('the last upgrade pins a tank down for three seconds with a silent gun, and then it drives on',t=>{
  const {arena,r,run,well}=city(t,{drag:2}),tank=r.deploy('tank',r.lastKnown)
  run(1)
  assert.ok(tank.route&&tank.speed>4)
  tank.hp=tank.maxHp=1e4
  const hold=arena.time+3
  well(tank.p.clone().add(vec(0,7,0)))
  run(2.9,()=>{assert.ok(tank.cooldown>0)})
  assert.ok(tank.speed<.5&&!tank.dislodged&&tank.route,'it went on at '+tank.speed.toFixed(1)+' m/s')
  // Without the blast, which would only tell how much a tank stands.
  arena.wells.length=0
  let again=0
  run(4,()=>{again=Math.max(again,tank.speed)})
  assert.ok(again>2&&Math.abs(tank.holdUntil-hold)<.1,'it stays where it is, '+again.toFixed(1)+' m/s')
})
test('the last upgrade drags a helicopter in: it tips over, goes round and crashes',t=>{
  for(const drag of [1,2]){
    const {arena,r,run,well}=city(t,{drag}),craft=r.deploy('helicopter',r.lastKnown)
    run(12)
    well(craft.p.clone().add(vec(10,-3,0)))
    let least=1
    run(3,()=>{least=Math.min(least,1-2*(craft.q.x*craft.q.x+craft.q.z*craft.q.z))})
    assert.equal(!!craft.failing||!!craft.wrecked,drag>1)
    assert.equal(least<0,drag>1,'it leans '+least.toFixed(1))
    if(drag<2)continue
    run(12)
    assert.ok(craft.wrecked&&craft.hp===0)
    assert.equal(arena.score.counts.helicopter,1,'nobody is paid for it')
  }
})
