import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Physics} from '../src/game/physics.js'
import {alight,board} from '../src/game/pilot.js'
import {headingOf} from '../src/game/pilot-tools.js'
import {burstTyres} from '../src/game/car-pellets.js'
import {MAT,rot,vec} from '../src/game/common.js'
import {atTheWheel,flat,launch,stand,town,upright} from './helpers/wheels.js'

await Physics.ready()

// How the drive can go wrong, and that the player always comes out of it alive.

const tyresOf=car=>car.full.filter(a=>a.mat===MAT.TIRE)
const worldOf=(car,a)=>a.p.clone().applyQuaternion(car.q).add(car.p)

test('a tyre that is shot through lets its corner sink, and the car pulls to that side',t=>{
  const world=town(t),car=atTheWheel(world,'car',{z:230}),{arena,player,run}=world
  run(.5)
  const height=car.p.y,tyre=tyresOf(car).find(a=>a.p.x<0&&a.p.z>0),sound=tyre.s.x
  burstTyres(arena,car,worldOf(car,tyre))
  assert.ok(tyre.burst&&tyresOf(car).filter(a=>a.burst).length===1)
  run(1.5)
  const down=vec(1,0,0).applyQuaternion(car.q).y
  assert.ok(down>.012&&height-car.p.y>.008,`leans ${down}, sinks ${height-car.p.y}`)
  // The wheel stands on the road all the same, not in it.
  for(const a of tyresOf(car)){
    const bottom=worldOf(car,a).y-a.s.x*.5
    assert.ok(Math.abs(bottom)<.012,`${bottom} m above the road`)
  }
  launch(car,20)
  run(2.5,'KeyW')
  assert.ok(car.p.x<2&&headingOf(car.q)>.03,`${car.p.x-3} m to the side`)
  assert.ok(player.craft.hp===player.craft.maxHp&&upright(car)>.99)
  // Without the springs, the rim is back where the shot has left it.
  run(4,'KeyS',()=>player.craft.speed>.4)
  alight(arena,player)
  run(2.5)
  const bottom=a=>worldOf(car,a).y-a.s.x*.5
  assert.ok(!car.tyres&&tyre.s.x<sound)
  for(const a of tyresOf(car))assert.ok(Math.abs(bottom(tyre)-bottom(a))<.05,`${bottom(a)} and ${bottom(tyre)} m`)
})

// The middle of a lane at one piece of a bridge, and the direction along it.
function laneOf(b,k){
  const a=b.deck[0].p,z=b.deck.at(-1).p,dir=vec().subVectors(z,a).setY(0).normalize()
  const p=b.deck[k].p.clone().add(vec(-dir.z,0,dir.x).multiplyScalar(3))
  return {x:p.x,z:p.z,yaw:Math.atan2(-dir.x,-dir.z)}
}
test('a car crosses a bridge at speed without a scratch',t=>{
  const world=town(t),{arena,player,run}=world,b=arena.bridges[0],end=b.deck.at(-3).p
  const car=atTheWheel(world,'suv',{...laneOf(b,2),speed:28}),{craft}=player
  let low=1
  run(14,'KeyW',()=>{low=Math.min(low,upright(car));return car.p.distanceTo(end)>9})
  assert.ok(car.p.distanceTo(end)<=9,`${car.p.distanceTo(end)} m from the other end`)
  assert.ok(craft.hp===craft.maxHp&&low>.97&&player.craft===craft,`${craft.hp} points, upright ${low}`)
})
test('through the gap in a broken bridge the car sinks and the player comes up alive',t=>{
  const world=town(t),{arena,player,run}=world,b=arena.bridges[0]
  for(const k of [12,13,14,15])arena.blast(b.deck[k].p.clone(),16,vec(0,-1,0))
  run(5)
  const gap=b.deck.findIndex(u=>!u.standing)
  assert.ok(gap>7,'there is a gap')
  const car=atTheWheel(world,'suv',{...laneOf(b,gap-7),speed:28})
  run(12,'KeyW',()=>!!player.craft)
  assert.ok(!player.craft&&car.submerged,'out of the car, which is under water')
  run(1)
  assert.ok(player.eye.y>.5&&!player.dead,`${player.eye.y} m`)
})

test('whoever jumps out at speed runs on for a few steps, and the car goes on alone',t=>{
  const world=town(t),car=atTheWheel(world,'car',{z:215}),{arena,player,run}=world
  launch(car,25)
  run(.2,'KeyW')
  alight(arena,player)
  const from=player.eye.clone(),at=car.p.z
  assert.ok(!player.craft&&Math.abs(from.x-car.p.x)>car.s.x*.5+.2,'beside it')
  const pace=Math.hypot(player.velocity.x,player.velocity.z)
  assert.ok(pace>6&&pace<=9.01&&player.arrival>1,`${pace} m/s`)
  run(1)
  assert.ok(player.eye.y<2.2&&!player.flying,'on the street')
  assert.ok(at-car.p.z>15&&Math.abs(car.p.x-3)<1&&upright(car)>.99&&car.damage===0,`${at-car.p.z} m on`)
})

test('an engine that is shot up loses breath, then burns, and throws the player out before it blows up',t=>{
  const world=town(t),car=atTheWheel(world,'van',{z:225}),{player,run,count}=world,{craft}=player
  const pace=share=>{
    craft.hp=craft.maxHp*share
    launch(car,.1)
    run(3,'KeyW')
    return craft.speed
  }
  const sound=pace(1),weak=pace(.3)
  assert.ok(weak<sound-2.5&&weak>5,`${weak} m/s instead of ${sound}`)
  assert.equal(count('fire'),0)
  craft.hp=craft.maxHp*.1
  launch(car,3)
  let seconds=0
  run(9,'',()=>{seconds+=1/60;return !!player.craft})
  assert.ok(count('fire')>0&&seconds>1.5&&seconds<8,`out after ${seconds} s`)
  assert.ok(!player.craft&&!player.dead&&!car.wrecked,'the car is still whole at that moment')
  run(3)
  assert.ok(car.wrecked&&!player.dead&&player.eye.distanceTo(car.p)>3)
})

test('a police car that nobody drives any more is damaged by the wall it runs into',t=>{
  const world=town(t,{crowd:true,response:true}),{arena,player,run}=world
  const u=arena.response.deploy('patrol',vec(3,1.7,150))
  const tower=arena.city.towers.find(b=>Math.abs(b.x)<120&&Math.abs(b.z)<120),front=tower.z+tower.d*.5
  for(const o of arena.city.props)if(o.p.z>tower.z&&o.p.z<front+40&&Math.abs(o.p.x-tower.x)<5)arena.remove(o)
  u.p.set(tower.x,u.s.y*.5+.25,front+9)
  u.q.copy(rot(0,0))
  u.body.setTranslation(u.p,true)
  u.body.setRotation(u.q,true)
  arena.crowd.deployed.add(u)
  stand(player,u)
  assert.ok(board(arena,player))
  launch(u,13)
  run(.1)
  alight(arena,player)
  const hp=u.hp
  run(2)
  assert.ok(u.hp<hp-10&&flat(u)<3,`${hp} to ${u.hp}`)
})
