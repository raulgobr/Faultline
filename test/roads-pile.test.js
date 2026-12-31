import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Arena} from '../src/game/arena.js'
import {Physics,stepSize} from '../src/game/physics.js'
import {seeded,vec} from '../src/game/common.js'

await Physics.ready()
const aim={origin:vec(6,1.8,96),dir:vec(0,0,-1)}

function city(t){
  const arena=new Arena('free',()=>{})
  t.after(()=>arena.dispose())
  arena.random=seeded(82)
  const bridge=arena.bridges.find(b=>b.k===1)
  const run=seconds=>{for(let i=0;i<seconds/stepSize;i++)arena.step(stepSize,aim)}
  const put=(car,x,z)=>{
    arena.activate(car)
    car.p.set(x,car.p.y+.05,z)
    car.body.setTranslation(car.p,true)
    car.body.setLinvel({x:0,y:0,z:0},true)
  }
  return {arena,bridge,run,put}
}
const weakest=bridge=>Math.min(...bridge.deck.map(u=>u.condition))
const whole=bridge=>bridge.roadOpen&&bridge.units.every(u=>u.standing)

test('a pile-up that burns out on a side bridge scorches the deck and leaves the crossing open',t=>{
  const {arena,bridge,run,put}=city(t)
  const cars=arena.cars.filter(c=>c.quay&&c.p.x<-255&&c.p.x>-450&&c.mass<3).slice(0,12)
  cars.forEach((car,i)=>put(car,-357+(i%3)*5.2,[51.1,54.2,57.8,60.9][Math.floor(i/3)]))
  run(1)
  arena.ignite(cars[0],.1)
  run(5)
  assert.ok(cars.filter(c=>c.wrecked).length>=8,'the fire goes from car to car')
  assert.ok(whole(bridge),'every part of the bridge stands')
  assert.ok(weakest(bridge)<.95,'the road shows it')
})

test('a fuel tanker that goes up on a side bridge still cuts it',t=>{
  const {arena,bridge,run,put}=city(t)
  const tanker=arena.cars.find(c=>c.kind==='tanker')
  put(tanker,-350,54.2)
  tanker.q.setFromAxisAngle(vec(0,1),Math.PI/2)
  tanker.body.setRotation(tanker.q,true)
  run(.5)
  arena.ignite(tanker,.1)
  run(4)
  assert.ok(tanker.wrecked&&!whole(bridge)&&!bridge.roadOpen)
})

test('burning cars finish no deck that a weapon has weakened, and never mend it',t=>{
  const {arena,bridge}=city(t)
  const deck=bridge.deck[14],cell=deck.cells[2],at=cell.p.clone().setY(1.2)
  cell.health=.3
  const car={vehicle:true,mass:1.5,kind:'car'}
  for(let i=0;i<6;i++)arena.blast(at.clone(),5.5,null,null,car)
  assert.ok(cell.alive&&cell.health===.3)
  assert.ok(deck.cells.every(c=>c.alive))
  // The next weapon meets the weaker road.
  arena.blast(at.clone(),5.5)
  assert.ok(!cell.alive)
})
