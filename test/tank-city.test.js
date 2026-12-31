import {test} from 'node:test'
import assert from 'node:assert/strict'
import {place,tankRun} from './helpers/tank.js'
import {alight,board,nearest} from '../src/game/pilot.js'
import {Crowd} from '../src/game/crowd.js'
import {stockGarage} from '../src/game/garage.js'
import {SLOT} from '../src/game/shotgun.js'
import {rot,vec} from '../src/game/common.js'

const pace=u=>Math.hypot(u.v.x,u.v.z)
// On foot beside any vehicle.
function stand({player,arena},u,side=1){
  player.eye.set(side*(u.s.x*.5+1),.4,0).applyQuaternion(u.q).add(u.p)
  player.flying=false
  arena.time+=1
}
function settle({arena},u,x,z,yaw=0){
  u.p.set(x,u.s.y*.5+.03,z)
  u.q.copy(rot(0,yaw))
  u.v.set(0,0,0)
  u.body.setTranslation(u.p,true)
  u.body.setRotation(u.q,true)
  u.body.setLinvel(vec(),true)
  arena.physics.sync()
}

test('three empty tanks stand asleep at the army posts, two of them near the start',t=>{
  const run=tankRun(t,{x:0,z:180}),{arena}=run
  arena.garage=[]
  stockGarage(arena)
  const tanks=arena.garage.filter(a=>a.kind==='tank')
  assert.equal(tanks.length,3)
  const start=vec(3,0,96),far=tanks.map(a=>Math.hypot(a.p.x-start.x,a.p.z-start.z)).sort((a,b)=>a-b)
  assert.ok(far[1]<170,`${far[1]} m to the second one`)
  assert.equal(tanks.filter(a=>a.p.z<-462).length,1,'one on Northbank')
  run.step(1)
  for(const {obj:u} of tanks){
    assert.ok(u.offDuty&&u.hp>0&&u.body&&!arena.active.has(u)||u.body.isSleeping(),'no work for the solver')
    stand(run,u)
    assert.ok(nearest(arena,run.player)?.obj===u)
  }
})

test('a tank that was lost comes back after a while, but never in sight',t=>{
  const run=tankRun(t,{x:0,z:180}),{arena,player,response}=run
  arena.garage=[]
  stockGarage(arena)
  const entry=arena.garage[0],lost=entry.obj,at=lost.p.clone()
  player.eye.set(at.x+14,6,at.z+14)
  response.damage(lost,lost.p.clone(),1e4)
  assert.ok(lost.wrecked)
  const here=()=>arena.garage.some(a=>a.obj&&!a.obj.wrecked&&a.p.distanceTo(at)<3)
  run.step(1)
  arena.time+=120
  run.step(1)
  assert.ok(!here(),'the player looks on')
  player.eye.set(at.x,30,at.z+(at.z>0?-190:190))
  run.face(at.z>0?0:Math.PI)
  run.step(1.2)
  assert.ok(here())
})

test('the crew of an enemy tank climbs out, and the forces send another one',t=>{
  const run=tankRun(t,{x:0,z:180}),{arena,player,response}=run,crowd=arena.crowd=new Crowd(arena)
  const u=response.deploy('tank',vec(3,1.7,150))
  assert.ok(u&&response.units.includes(u))
  settle(run,u,3,150)
  const people=crowd.people.length
  stand(run,u)
  assert.ok(board(arena,player)&&player.craft.obj===u)
  const crew=crowd.people.slice(people)
  assert.equal(crew.length,2)
  assert.ok(crew.every(a=>a.p.distanceTo(u.p)<6&&a.panic>0),'they run')
  assert.ok(!response.units.includes(u)&&response.reserve.tank>arena.time)
  assert.equal(player.craft.hp,960)
  run.keys.add('KeyW')
  run.step(2)
  assert.ok(pace(u)>5&&u.p.z<146)
})

test('a tank whose crew has left is taken as it is, and one on a landing craft is not',t=>{
  const run=tankRun(t,{x:0,z:180}),{arena,player,response}=run,crowd=arena.crowd=new Crowd(arena)
  const u=response.deploy('apc',vec(3,1.7,150))
  settle(run,u,3,150)
  u.hp=u.maxHp*.5
  response.units.splice(response.units.indexOf(u),1)
  response.standDown(u,arena.time)
  assert.ok(response.parked.includes(u)&&u.offDuty)
  const people=crowd.people.length
  stand(run,u)
  u.aboard={}
  assert.ok(!board(arena,player))
  u.aboard=null
  arena.time+=1
  assert.ok(board(arena,player)&&player.craft.obj===u)
  assert.equal(crowd.people.length,people,'there is nobody left to throw out')
  assert.ok(!response.parked.includes(u))
  assert.ok(Math.abs(player.craft.hp/player.craft.maxHp-.5)<.02,'with the damage that it had')
  run.keys.add('KeyW')
  run.step(2)
  assert.ok(pace(u)>5)
  run.keys.clear()
  run.step(2.5)
  alight(arena,player)
  assert.ok(player.craft===null&&u.hp>0&&u.hp<=u.maxHp*.52)
  run.step(.5)
  arena.time+=1
  assert.ok(nearest(arena,player)?.obj===u,'it waits where he left it')
})

test('people leap aside, and a crushed car empties the street',t=>{
  const run=tankRun(t,{x:0,z:180,traffic:true}),{arena,response,tank,keys}=run,crowd=arena.crowd=new Crowd(arena)
  for(const c of [...arena.cars])if(Math.abs(c.p.x)<9&&Math.abs(c.p.z-160)<34)arena.remove(c)
  const walkers=Array.from({length:12},(_,i)=>crowd.add(vec((i%4-1.5)*.7,.02,158-i*2.4)))
  run.start()
  keys.add('KeyW')
  const live=()=>crowd.step(1/60,run.player.eye,run.player)
  run.step(5,live)
  assert.ok(walkers.filter(a=>a.dead).length<=3,`${walkers.filter(a=>a.dead).length} of 12 were too slow`)
  assert.ok(response.points>=1,'a stolen tank is reported')
  const {alarm}=arena,zones=alarm.zones.length
  const car=arena.cars.filter(c=>!c.active&&(c.kind==='car'||c.kind==='suv')&&Math.abs(c.p.x)<9&&c.p.z<tank.p.z-8)
    .sort((a,b)=>b.p.z-a.p.z)[0]
  place(run,car.p.x,car.p.z+11,0)
  run.step(3.4,live)
  assert.ok(car.squeeze&&car.wrecked)
  assert.ok(alarm.zones.length>zones&&alarm.nervous.length>0,'the others turn round')
})

test('shells and rockets kill a tank, buckshot and rifle rounds hardly scratch it',t=>{
  const run=tankRun(t,{x:0,z:180}),{arena,put,response,keys}=run
  const target=put('tank',0,130,Math.PI/2)
  response.parked.push(target)
  target.reviewAt=Infinity
  arena.trigger(vec(0,1.3,136),vec(0,0,-1),SLOT,true,1/60)
  run.step(.1)
  assert.ok(target.hp>=target.maxHp-3,`${target.maxHp-target.hp} from one shell of buckshot`)
  assert.ok(target.hp<target.maxHp)
  run.start()
  run.aimAt(target.p)
  keys.add('KeyE')
  run.step(3)
  keys.delete('KeyE')
  assert.ok(target.hp>target.maxHp*.8&&target.hp<target.maxHp,`${target.hp} after three seconds of rifle rounds`)
  keys.add('Fire')
  run.step(4.2)
  assert.ok(target.wrecked,'two shells are enough')
})
