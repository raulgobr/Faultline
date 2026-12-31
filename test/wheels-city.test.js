import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Physics} from '../src/game/physics.js'
import {board,alight,nearest} from '../src/game/pilot.js'
import {EDGE,rot,vec} from '../src/game/common.js'
import {heap} from '../src/game/ruins.js'
import {atTheWheel,flat,launch,stand,town,upright} from './helpers/wheels.js'

await Physics.ready()

const ahead=(o,metres,side=0)=>vec(side,0,-metres).applyQuaternion(o.q).add(o.p)
// A guided car on a straight road with nobody close behind or in front of it.
const inTraffic=(arena,speed=7)=>arena.cars.filter(c=>c.speed&&c.velocity>speed&&c.occupied&&!c.deck&&!c.quay&&!c.turn
  &&(c.kind==='car'||c.kind==='suv')&&Math.abs(c.p.x)<170&&Math.abs(c.p.z)<170&&(c.obstacle??99)>20)[0]

test('a lamp post, a sign and a bin give way to a car, and cost it a little',t=>{
  const world=town(t),{arena,player}=world
  const car=atTheWheel(world,'suv',{z:200,speed:19}),{craft}=player
  const posts=['lamp','sign','mailbox','hydrant'].map((kind,i)=>{
    const o=arena.city.props.find(o=>o.kind===kind&&!o.active&&o.collider)
    assert.ok(o,kind)
    const {y}=o.p
    arena.physics.remove(o)
    o.p.copy(ahead(car,14+i*9)).setY(y)
    arena.physics.mount(o)
    return o
  })
  world.run(2.6,'KeyW')
  assert.ok(posts.every(o=>o.active&&o.hit),'all of them are down: '+posts.map(o=>o.kind+!!o.active))
  assert.ok(player.craft===craft&&craft.speed>13&&upright(car)>.97,`${craft.speed} m/s behind them`)
  assert.ok(craft.hp<craft.maxHp&&craft.hp>craft.maxHp*.55,`${craft.hp} of ${craft.maxHp}`)
})

test('a car in traffic is pushed out of its lane, both are dented, and the player stays in',t=>{
  const world=town(t,{traffic:true}),{arena,player}=world
  world.run(1)
  const other=inTraffic(arena)
  assert.ok(other)
  const at=ahead(other,16),yaw=Math.atan2(2*other.q.y*other.q.w,1-2*other.q.y*other.q.y)+Math.PI
  const car=atTheWheel(world,'suv',{x:at.x,z:at.z,yaw,speed:11}),{craft}=player
  world.run(1.2,'KeyW')
  assert.ok(other.active&&!other.parked&&other.damage>.05,'it is an ordinary body now, with a dent')
  assert.ok(car.damage>.05&&craft.hp<craft.maxHp*.95&&craft.hp>0,`${craft.hp} of ${craft.maxHp}`)
  assert.ok(player.craft===craft&&world.count('crumple')>0)
})

test('drivers stop for the car of the player, honk, and do not run into it',t=>{
  const world=town(t,{traffic:true}),{arena,player}=world
  world.run(1)
  const other=inTraffic(arena,6),at=ahead(other,30)
  const yaw=Math.atan2(2*other.q.y*other.q.w,1-2*other.q.y*other.q.y)
  const car=atTheWheel(world,'car',{x:at.x,z:at.z,yaw}),hp=player.craft.hp
  let slowest=Infinity
  world.run(7,'',()=>{slowest=Math.min(slowest,other.velocity)})
  assert.ok(!other.active&&other.p.distanceTo(car.p)>3,'nobody was hit')
  assert.equal(player.craft.hp,hp)
  assert.ok(slowest<4,`slowed down to ${slowest}`)
  assert.ok(world.count('horn')>0)
})

test('people jump aside for a car, and whoever is hit falls',t=>{
  const world=town(t,{crowd:true}),{arena,player}=world,{crowd}=arena
  const car=atTheWheel(world,'car',{z:200,speed:12}),walkers=[]
  for(let i=0;i<8;i++){
    walkers.push(crowd.add(ahead(car,17+i*3,(i%4-1.5)*.45).setY(.02)))
  }
  const from=walkers.map(a=>a.p.x)
  world.run(2.6,'KeyW')
  const hit=walkers.filter(a=>a.dead).length
  const aside=walkers.filter((a,i)=>!a.dead&&Math.abs(a.p.x-from[i])>.7).length
  assert.ok(aside>=5,`${aside} of 8 got out of the way`)
  assert.ok(hit<=3,`${hit} were hit`)
  assert.ok(player.craft.speed>14)
})

test('whoever gets out leaves an ordinary car that rolls on and then stands in the way',t=>{
  const world=town(t),{arena,player}=world
  const car=atTheWheel(world,'car',{z:200,speed:9})
  world.run(.3,'KeyW')
  assert.ok(car.tyres)
  alight(arena,player)
  assert.ok(player.craft===null&&player.eye.distanceTo(car.p)>1)
  const from=car.p.clone(),speed=flat(car)
  world.run(1)
  const rolled=car.p.distanceTo(from)
  assert.ok(rolled>speed*.6,`rolled ${rolled} m in the first second`)
  world.run(16)
  assert.ok(car.p.distanceTo(from)>rolled+2&&flat(car)<.1&&upright(car)>.99)
  assert.ok(car.tyres===null&&arena.rolling.length===0&&arena.physics.driven===null)
  assert.ok(car.driven,'it stays the car of the player, see flood-tow.js')
  assert.ok(car.active&&car.body&&!car.occupied&&!car.wrecked&&!car.braking,'an abandoned car, a hazard for the others')
  stand(player,car)
  arena.time+=1
  assert.ok(nearest(arena,player)?.obj===car,'it can be taken again')
  assert.ok(board(arena,player)&&car.tyres)
  world.run(2,'KeyW')
  assert.ok(player.craft.speed>8)
})

// A vehicle of the city whose crew has got out, on a free stretch of road.
function atTheWheelOf(world,kind,{x=3,z=150}={}){
  const {arena,player}=world,u=arena.response.deploy(kind,vec(x,1.7,z))
  assert.ok(u,kind)
  Object.assign(u.p,{x,y:u.s.y*.5+.03,z})
  u.q.copy(rot(0,0))
  u.body.setTranslation(u.p,true)
  u.body.setRotation(u.q,true)
  arena.crowd.deployed.add(u)
  stand(player,u)
  arena.time+=1
  assert.ok(board(arena,player)&&player.craft.obj===u,'in the '+kind)
  return u
}
test('a police car is free once its crew has got out, and is lost to the response',t=>{
  const world=town(t,{response:true,crowd:true}),{arena,player}=world,{response,crowd}=arena
  const u=response.deploy('patrol',vec(3,1.7,150))
  assert.ok(u)
  Object.assign(u.p,{x:3,y:u.s.y*.5+.03,z:150})
  u.q.copy(rot(0,0))
  u.body.setTranslation(u.p,true)
  u.body.setRotation(u.q,true)
  u.crew=[]
  stand(player,u)
  assert.ok(nearest(arena,player)?.obj!==u&&!board(arena,player),'not with the crew inside')
  crowd.deployed.add(u)
  arena.time+=1
  assert.ok(board(arena,player)&&player.craft.obj===u)
  assert.equal(player.craft.name,'Police car')
  assert.ok(!response.units.includes(u)&&!response.parked.includes(u)&&response.reserve.patrol>arena.time)
  const {craft}=player,z=u.p.z
  world.run(3,'KeyW')
  assert.ok(craft.speed>14&&u.p.z<z-15,`${craft.speed} m/s`)
  // Into something solid: the damage of a unit is counted from the jolt.
  const hp=craft.hp
  const tower=arena.city.towers.filter(b=>Math.abs(b.x)<120&&Math.abs(b.z)<120)[0]
  for(const o of arena.city.props)if(o.p.z>tower.z&&o.p.z<tower.z+tower.d*.5+16&&Math.abs(o.p.x-tower.x)<5)arena.remove(o)
  u.body.setTranslation(vec(tower.x,u.s.y*.5+.25,tower.z+tower.d*.5+6),true)
  u.body.setRotation(rot(0,0),true)
  u.body.setLinvel(vec(0,0,-13),true)
  world.run(.8)
  assert.ok(craft.hp<hp*.9&&craft.hp>0,`${craft.hp} of ${hp}`)
  world.run(.5,'KeyS')
  alight(arena,player)
  world.run(1)
  assert.ok(u.hp>0&&u.hp<u.maxHp&&u.offDuty,'it keeps its dents and waits for the next driver')
})

test('off the quay the car sinks and the player comes up alive',t=>{
  const world=town(t),{arena,player}=world
  for(const o of [...arena.city.props])if(Math.abs(o.p.x-6)<9&&o.p.z>EDGE-26)arena.remove(o)
  const car=atTheWheel(world,'car',{x:6,z:EDGE-14,yaw:Math.PI,speed:24})
  world.run(3,'KeyW')
  assert.ok(player.craft===null&&player.arrival>0,'out of it')
  assert.ok(car.submerged||!car.body,'it is in the water')
  world.run(3)
  assert.ok(!car.tyres&&!arena.rolling.length,'nobody drives it any more')
  assert.ok(Number.isFinite(player.eye.y))
})

// A heap of broken masonry across the road, 14 m wide.
function heapOnTheRoad(world,z){
  const {arena}=world
  heap(arena,arena.city.towers[0],'road',vec(3,0,z),14,13,75)
  world.run(4)
  const [r]=arena.ruins
  assert.ok(r&&r.s.y>1&&r.s.y<3,`${r?.s.y} m high`)
  return r
}
test('a slow car climbs over a heap of rubble, a fast one crashes into it',t=>{
  const world=town(t),{player}=world,r=heapOnTheRoad(world,170)
  const car=atTheWheel(world,'suv',{x:3,z:183}),{craft}=player
  let highest=0
  world.run(7,'KeyW',()=>{highest=Math.max(highest,car.p.y);return car.p.z>158})
  assert.ok(highest>r.s.y+.4,`up to ${highest} on ${r.s.y} m`)
  assert.ok(car.p.z<=158&&upright(car)>.9&&craft.hp>craft.maxHp*.6,`${car.p.z}, ${craft.hp}`)
})
test('a heap is a wall at speed',t=>{
  const world=town(t),{player}=world
  heapOnTheRoad(world,170)
  const car=atTheWheel(world,'suv',{x:3,z:186,speed:17}),{craft}=player
  world.run(.7,'KeyW')
  assert.ok(craft.hp<craft.maxHp*.75&&car.damage>.1,`${craft.hp} of ${craft.maxHp}`)
})

test('through a fresh crater, down and up again',t=>{
  const world=town(t),{arena,player}=world
  const car=atTheWheel(world,'suv',{x:3,z:190,speed:11}),{craft}=player
  const at=vec(3,0,170),bowl=arena.craters.hit(at,17,true)
  arena.excavate(bowl,at)
  assert.ok(arena.streetHeight(at)<-1,`a hole of ${arena.streetHeight(at)} m`)
  let lowest=9,tilt=1
  world.run(5,'KeyW',()=>{lowest=Math.min(lowest,car.p.y);tilt=Math.min(tilt,upright(car))})
  assert.ok(player.craft===craft&&car.body,'still driving')
  assert.ok(car.p.z<160,`got as far as ${car.p.z}`)
})

test('a car pushes another one out of its way from a standstill',t=>{
  const world=town(t),{arena,player}=world
  const other=arena.cars.find(c=>c.kind==='van'&&!c.speed&&!c.active&&!c.deck)
  const car=atTheWheel(world,'suv',{z:200}),{craft}=player
  other.p.copy(ahead(car,5.2,1)).setY(other.s.y*.5+.03)
  other.q.copy(rot(0,0))
  arena.physics.guides.touch(other)
  other.body.setTranslation(other.p,true)
  other.body.setRotation(other.q,true)
  const from=other.p.clone()
  world.run(5,'KeyW')
  assert.ok(other.p.distanceTo(from)>8,`moved it ${other.p.distanceTo(from)} m`)
  assert.ok(car.p.z<192&&craft.hp>craft.maxHp*.8,`${car.p.z}, ${craft.hp}`)
})

// Somebody who stands in the way and does not look.
function inTheWay(world,car,metres){
  const a=world.arena.crowd.add(ahead(car,metres,.3).setY(.02))
  a.trait=0
  a.wait=a.recover=9
  return a
}
for(const kind of ['suv','patrol'])test(`a slow ${kind} knocks somebody over, a fast one kills, and it costs the car a little`,t=>{
  const world=town(t,{crowd:true,response:kind==='patrol'}),{arena,player}=world
  const car=kind==='suv'?atTheWheel(world,kind,{z:200}):atTheWheelOf(world,kind,{z:200}),{craft}=player
  const slow=inTheWay(world,car,7)
  launch(car,5)
  world.run(1.2,'')
  assert.ok(!slow.dead&&(slow.injury?.down||slow.down>0),'down, but alive')
  const hp=craft.hp,fast=inTheWay(world,car,12)
  launch(car,17)
  const from=fast.p.clone()
  world.run(1.4,'')
  assert.ok(fast.dead&&fast.ragdoll,'with a body of joints')
  assert.ok(fast.p.distanceTo(from)>5,`carried ${fast.p.distanceTo(from)} m`)
  assert.ok(craft.hp<hp&&craft.hp>hp*.9,`${craft.hp} of ${hp}`)
})
