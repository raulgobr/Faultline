import {test} from 'node:test'
import assert from 'node:assert/strict'
import {place,tankRun} from './helpers/tank.js'
import {harborRun} from './helpers/harbor-run.js'
import {alight,board,drive,nearest} from '../src/game/pilot.js'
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

// Two test depots, one cut off by a bridge failure and one beyond it, in the
// compact city that has no Fort Calder. Real deployments are in garage-shores.
function depots(arena){
  arena.city.parked=[
    {kind:'tank',x:20.15,z:77.2,yaw:0},
    {kind:'tank',x:35.85,z:77.2,yaw:0},
    {kind:'tank',x:36.5,z:-473.4,yaw:-Math.PI/2}
  ]
  stockGarage(arena)
}

test('only the tanks in the district plan are stocked, and rest until needed',t=>{
  const run=tankRun(t,{x:0,z:180}),{arena}=run
  arena.garage=[]
  depots(arena)
  const tanks=arena.garage.filter(a=>a.kind==='tank')
  assert.deepEqual(tanks.map(a=>[a.p.x,a.p.z]),arena.city.parked.map(a=>[a.x,a.z]))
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
  depots(arena)
  // One is blown up, the other one has been driven away.
  const [first,second]=arena.garage.map(({obj})=>({obj,at:obj.p.clone()}))
  const back=({at})=>arena.garage.some(a=>a.obj&&!a.obj.wrecked&&a.p.distanceTo(at)<3)
  response.damage(first.obj,first.obj.p.clone(),1e4)
  assert.ok(first.obj.wrecked)
  settle(run,second.obj,0,-20)
  // From 76 metres above, down on the empty places.
  player.eye.set(second.at.x,76,second.at.z+8)
  run.face(0,-1.45)
  run.step(1)
  assert.ok(!back(first)&&!back(second))
  arena.time+=120
  run.step(1)
  assert.ok(!back(first)&&!back(second),'the player looks on')
  run.face(0,.6)
  run.step(1.2)
  assert.ok(back(first)&&back(second))
  assert.ok(!second.obj.body,'the old one does not stand somewhere else as well')
})

test('a post that no road reaches any more stays empty',t=>{
  const run=tankRun(t,{x:0,z:180}),{arena,player,response}=run
  arena.garage=[]
  depots(arena)
  // Two are lost, one on the main island and one on Northbank.
  const lost=[arena.garage[0],arena.garage[2]].map(({obj})=>({obj,at:obj.p.clone()}))
  for(const {obj} of lost)response.damage(obj,obj.p.clone(),1e4)
  const back=({at})=>arena.garage.some(a=>a.obj&&!a.obj.wrecked&&a.p.distanceTo(at)<3)
  const wait=()=>{arena.time+=60;run.step(1)}
  for(const bridge of arena.bridges)bridge.roadOpen=false
  player.eye.set(-200,30,-200)
  run.face(Math.PI/2)
  wait()
  wait()
  assert.ok(!back(lost[0]),'all bridges are down')
  assert.ok(back(lost[1]),'the causeway in the north still stands')
  arena.bridges.find(b=>b.k===1).roadOpen=true
  wait()
  assert.ok(back(lost[0]))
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

test('a tank on a landing craft is out of reach, and unharmed, until it is ashore',t=>{
  const {arena,player,response,run,call}=harborRun(t),dt=1/60
  Object.assign(player,{orient(){},q:null})
  const u=call('tank'),[craft]=arena.landings,hp=craft.hp
  const beside=()=>{
    player.eye.copy(u.p).add(vec(3,1,0))
    arena.time+=1
  }
  run(6)
  beside()
  assert.ok(u.aboard===craft&&nearest(arena,player)?.obj!==u&&!board(arena,player))
  assert.ok(craft.cargo.includes(u)&&response.units.includes(u))
  assert.ok(run(90,()=>!u.aboard&&u.route&&!craft.rolling.includes(u)),'it comes ashore')
  assert.ok(craft.hp===hp&&u.hp===u.maxHp)
  beside()
  assert.ok(board(arena,player)&&player.craft.obj===u)
  const input={held:k=>k==='KeyW',consumeFire:()=>false,stickX:0,stickY:0}
  for(let i=0;i<120;i++)arena.step(dt,drive(arena,player,input,dt))
  assert.ok(player.craft&&u.body&&!u.route&&u.hp===u.maxHp&&craft.hp===hp)
})

test('the hull does not tear loose what stands on a landing craft',t=>{
  const run=tankRun(t,{x:0,z:180}),{keys,response,put,tank}=run
  const cargo=put('patrol',0,160,Math.PI/2)
  cargo.aboard={}
  response.units.push(cargo)
  run.start()
  keys.add('KeyW')
  run.step(3.5)
  assert.ok(tank.p.z<168)
  assert.ok(!cargo.active&&cargo.hp===cargo.maxHp,`${cargo.hp} of ${cargo.maxHp}`)
})

test('people leap aside, and a crushed car empties the street',t=>{
  const run=tankRun(t,{x:0,z:180,traffic:true}),{arena,response,tank,keys}=run,crowd=arena.crowd=new Crowd(arena)
  for(const c of [...arena.cars])if(Math.abs(c.p.x)<9&&Math.abs(c.p.z-145)<44)arena.remove(c)
  run.start()
  keys.add('KeyW')
  const live=()=>crowd.step(1/60,run.player.eye,run.player)
  run.step(3,live)
  // They cross in front of it, too late to get out of its way at a walk.
  const walkers=Array.from({length:12},(_,i)=>crowd.add(vec((i%4-1.5)*.7,.02,tank.p.z-17-i*.8)))
  const last=walkers.at(-1).p.z
  let afraid=0
  run.step(3,()=>{live();afraid=Math.max(afraid,walkers.filter(a=>a.panic>0).length)})
  assert.ok(tank.p.z<last,'it has passed them all')
  assert.ok(afraid>=9,`${afraid} of 12 took fright`)
  assert.ok(walkers.filter(a=>a.dead).length<=1,`${walkers.filter(a=>a.dead).length} of 12 were too slow`)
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
  keys.add('Second')
  run.step(3)
  keys.delete('Second')
  assert.ok(target.hp>target.maxHp*.8&&target.hp<target.maxHp,`${target.hp} after three seconds of rifle rounds`)
  keys.add('Fire')
  run.step(4.2)
  assert.ok(target.wrecked,'two shells are enough')
})
