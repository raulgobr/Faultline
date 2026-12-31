import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Arena} from '../src/game/arena.js'
import {Crowd} from '../src/game/crowd.js'
import {Player} from '../src/game/player.js'
import {Response} from '../src/game/response.js'
import {Physics,stepSize as dt} from '../src/game/physics.js'
import {buildUnit} from '../src/game/fleet.js'
import {board,alight,drive,nearest} from '../src/game/pilot.js'
import {headingOf} from '../src/game/pilot-tools.js'
import {PITCH,rot,vec} from '../src/game/common.js'

await Physics.ready()

// A city with a player at the wheel. `keys` are held down, `run` lets time pass.
function town(t,{crowd=false,response=false,traffic=false}={}){
  const events=[],arena=new Arena('free',(kind,p,size,dir,obj)=>{
    events.push({kind,obj})
    arena.crowd?.event?.(kind,p,size,dir,obj)
  })
  t.after(()=>arena.dispose())
  const player=new Player(),keys=new Set()
  if(response)arena.response=new Response(arena,player)
  if(crowd){
    arena.crowd=new Crowd(arena)
    while(arena.crowd.people.length)arena.crowd.remove(arena.crowd.people.length-1)
  }
  // Nobody else on the road, unless the test is about them.
  if(!traffic)for(const car of arena.cars.filter(c=>c.speed))arena.remove(car)
  const input={held:k=>keys.has(k),consumeFire:()=>false,stickX:0,stickY:0}
  const step=()=>{
    arena.step(dt,player.craft?drive(arena,player,input,dt):{origin:player.eye,dir:player.dir,weapon:0,fire:false,rate:1})
    arena.crowd?.step(dt,player.eye,player)
  }
  const run=(seconds,held='',each)=>{
    keys.clear()
    for(const k of held.split(' '))if(k)keys.add(k)
    for(let i=0;i<Math.round(seconds/dt);i++){
      step()
      if(each?.()===false)return
    }
  }
  return {arena,player,events,run,count:kind=>events.filter(e=>e.kind===kind).length}
}
// Put a parked car on a free stretch of road, facing along it, and get in.
function atTheWheel(world,kind='car',{x=3,z=20,yaw=0,speed=0}={}){
  const {arena,player}=world
  const car=arena.cars.find(c=>c.kind===kind&&!c.speed&&!c.active&&!c.deck)
  assert.ok(car,'a parked '+kind)
  car.p.set(x,car.s.y*.5+.03,z)
  car.q.copy(rot(0,yaw))
  arena.physics.guides.touch(car)
  car.body.setTranslation(car.p,true)
  car.body.setRotation(car.q,true)
  stand(player,car)
  assert.ok(board(arena,player),'in the '+kind)
  if(speed)car.body.setLinvel(vec(0,0,-speed).applyQuaternion(car.q),true)
  return car
}
const stand=(player,o)=>{
  player.flying=false
  player.eye.set(-(o.s.x*.5+1),0,0).applyQuaternion(o.q).add(o.p).setY(1.72)
}
const flat=o=>{const v=o.body.linvel();return Math.hypot(v.x,v.z)}
const upright=o=>vec(0,1,0).applyQuaternion(o.q).y

test('Z takes a parked car next to the player, and nothing that is out of reach or burnt out',t=>{
  const world=town(t),{arena,player}=world
  const car=arena.cars.find(c=>c.kind==='suv')
  stand(player,car)
  assert.ok(nearest(arena,player)?.obj===car&&nearest(arena,player).name==='SUV')
  player.eye.x+=player.eye.x>car.p.x?6:-6
  player.eye.y=40
  arena.time+=1
  assert.ok(!board(arena,player))
  stand(player,car)
  player.eye.y=car.p.y+car.s.y*.5+1.7
  player.eye.x=car.p.x
  player.eye.z=car.p.z
  assert.ok(board(arena,player),'from the roof')
  assert.ok(player.craft.obj===car&&car.active&&car.body.isDynamic())
  alight(arena,player)
  car.wrecked=true
  assert.ok(!board(arena,player))
})

test('a driver in traffic is pulled out, runs, and the car keeps its speed',t=>{
  const world=town(t,{crowd:true,traffic:true}),{arena,player}=world
  const car=arena.cars.find(c=>c.kind==='cab'&&c.speed&&c.velocity>5&&c.occupied&&!c.deck&&!c.quay&&Math.abs(c.p.x)<150&&Math.abs(c.p.z)<150)
  const before=arena.crowd.people.length,trapped=arena.score.trapped||0
  stand(player,car)
  const speed=car.velocity
  assert.ok(board(arena,player))
  assert.equal(player.craft.name,'Taxi')
  assert.ok(!car.occupied&&car.driver.state==='escaped'&&!car.driver.dead)
  assert.equal(arena.crowd.people.length,before+1)
  const driver=arena.crowd.people.at(-1)
  assert.ok(driver.down>0||driver.act,'stumbles or protests')
  world.run(.2)
  assert.ok(flat(car)>speed*.8,`${flat(car)} of ${speed}`)
  world.run(5)
  assert.ok(driver.dead||driver.p.distanceTo(car.p)>4)
  assert.equal(arena.score.trapped||0,trapped)
})

test('a car accelerates, brakes with its lamps on and stands',t=>{
  const world=town(t),car=atTheWheel(world,'car',{z:200})
  const {player}=world
  let squat=0,dive=0
  const pitch=()=>vec(0,0,-1).applyQuaternion(car.q).y
  world.run(4,'KeyW',()=>{squat=Math.max(squat,pitch())})
  assert.ok(player.craft.speed>16&&player.craft.speed<26,`${player.craft.speed} m/s after 4 s`)
  assert.ok(car.p.z<175&&Math.abs(car.p.x-3)<.5&&upright(car)>.99)
  assert.ok(player.craft.gear>1&&player.craft.throttle>.9&&!car.braking)
  assert.ok(player.eye.distanceTo(car.p)<2.4,'the player moves along')
  const from=car.p.z,v=player.craft.speed
  world.run(.5,'KeyS')
  assert.ok(car.braking&&car.lights.some(a=>a.color===0xff4924))
  world.run(4,'KeyS',()=>{dive=Math.min(dive,pitch());return player.craft.speed>.2})
  assert.ok(from-car.p.z<v*v/(2*7)+v*.2,`stopped after ${from-car.p.z} m`)
  assert.ok(squat>.01&&dive< -.01,`squat ${squat}, dive ${dive}`)
  const at=car.p.clone()
  world.run(1)
  assert.ok(car.p.distanceTo(at)<.1&&!car.braking,'it stands on its brakes')
  world.run(1.5,'KeyS')
  assert.ok(player.craft.speed< -2,'and backs up')
})

test('steering gets narrower with speed, the body leans outwards and the wheels turn',t=>{
  const world=town(t),car=atTheWheel(world,'car',{z:200}),{player}=world
  // Alone on a wide open plate.
  for(const o of [...world.arena.objects])if(o!==car)world.arena.remove(o)
  world.arena.city.towers.length=0
  const slow=[],fast=[]
  world.run(.7,'KeyW KeyA')
  slow.push(car.tyres.steer,car.steering[0].angle)
  assert.ok(slow[0]>.3&&slow[1]===slow[0])
  car.p.set(3,car.p.y,200)
  car.body.setTranslation(car.p,true)
  car.body.setRotation(rot(0,0),true)
  car.body.setAngvel(vec(),true)
  car.body.setLinvel(vec(0,0,-34),true)
  let lean=0
  world.run(1,'KeyD',()=>{lean=Math.min(lean,vec(1,0,0).applyQuaternion(car.q).y)})
  fast.push(car.tyres.steer)
  assert.ok(fast[0]<0&&fast[0]> -.2,`${fast[0]} rad at 34 m/s`)
  assert.ok(headingOf(car.q)< -.1&&upright(car)>.98)
  assert.ok(lean<-.03,'leans to the left in a right turn')
  assert.ok(player.craft.speed>30)
})

test('the handbrake and Shift let the tail slide out, and it does not spin on its roof',t=>{
  const world=town(t),car=atTheWheel(world,'car',{z:120})
  for(const o of [...world.arena.objects])if(o!==car)world.arena.remove(o)
  const slip=()=>{
    const v=vec().copy(car.body.linvel())
    return Math.abs(Math.atan2(v.dot(vec(1,0,0).applyQuaternion(car.q)),v.dot(vec(0,0,-1).applyQuaternion(car.q))))
  }
  const slide=(held,seconds)=>{
    car.body.setTranslation(vec(3,car.s.y*.5+.03,120),true)
    car.body.setRotation(rot(0,0),true)
    car.body.setAngvel(vec(),true)
    car.body.setLinvel(vec(0,0,-17),true)
    let most=0
    world.run(seconds,held,()=>{most=Math.max(most,slip());assert.ok(upright(car)>.9)})
    return most
  }
  const grip=slide('KeyW KeyA',1.2),drift=slide('KeyW KeyA ShiftLeft',1.2),hand=slide('KeyA Space',1.2)
  assert.ok(grip<.15,`holds the road: ${grip}`)
  assert.ok(drift>.35&&drift<1.2,`drifts: ${drift}`)
  assert.ok(hand>.5,`handbrake turn: ${hand}`)
  assert.ok(car.tyres.sliding>.2)
})

// Drives a car into the middle of a facade and returns what is left of it.
function intoTheWall(t,speed,kind='car'){
  const world=town(t),{arena}=world
  const b=arena.city.towers.filter(b=>b.rows.length>9&&Math.abs(b.x)<120&&Math.abs(b.z)<120).sort((a,c)=>c.w-a.w)[0]
  for(const o of arena.city.props)if(o.p.z>b.z&&o.p.z<b.z+b.d*.5+16&&Math.abs(o.p.x-b.x)<5)arena.remove(o)
  const car=atTheWheel(world,kind,{x:b.x,z:b.z+b.d*.5+5})
  const hp=world.player.craft.hp
  car.body.setLinvel(vec(0,0,-speed),true)
  const craft=world.player.craft
  world.run(1,'')
  return {world,car,craft,share:craft.hp/hp}
}
test('a wall leaves a scratch, a dent or a wreck, depending on the speed',t=>{
  const soft=intoTheWall(t,4)
  assert.ok(soft.share>.95&&soft.car.damage<.05,`at 4 m/s: ${soft.share}`)
  assert.ok(soft.world.player.craft===soft.craft)
})
test('at 12 m/s the front is pushed in and the car still drives',t=>{
  const hard=intoTheWall(t,12)
  assert.ok(hard.share<.85&&hard.share>.4,`at 12 m/s: ${hard.share}`)
  assert.ok(hard.car.damage>.1&&hard.world.count('crumple')>0)
  assert.ok(hard.world.player.craft===hard.craft)
  const z=hard.car.p.z
  hard.world.run(2,'KeyS')
  assert.ok(hard.car.p.z>z+1.5,'backs away from the wall')
})
test('at 34 m/s the car blows up and the player is out of it, alive',t=>{
  const dead=intoTheWall(t,34),{player,arena}=dead.world
  assert.equal(dead.share,0)
  assert.ok(player.craft===null&&player.arrival>0)
  dead.world.run(1)
  assert.ok(dead.car.wrecked&&dead.world.count('blast')>0)
  assert.ok(player.eye.distanceTo(dead.car.p)>2)
  assert.ok(arena.physics.driven===null&&!dead.car.tyres)
})
