import test from 'node:test'
import assert from 'node:assert/strict'
import {Arena} from '../src/game/arena.js'
import {Crowd} from '../src/game/crowd.js'
import {Physics} from '../src/game/physics.js'
import {Player} from '../src/game/player.js'
import {rot,vec} from '../src/game/common.js'
import {driveUnit} from '../src/game/dispatch.js'
import {abandonCar} from '../src/game/drivers.js'
import {Choices,createRules} from '../src/game/rules.js'
import {streetAt} from '../src/game/street-net.js'
import {Surroundings} from '../src/game/traffic-around.js'

await Physics.ready()
const away=(p,q)=>Math.hypot(p.x-q.x,p.z-q.z)

test('whatever throws a unit off its way, it does not go on along its route',()=>{
  const u={kind:'tank',active:true,p:vec(4,.9,30),v:vec(),q:rot(0,0),s:vec(3.6,2.6,7.2),speed:0,
    route:{travel:0,length:400,lead:0,brake:7.5}}
  driveUnit({craters:null,trafficGrid:null},u,1/60)
  assert.ok(u.route===null&&u.dislodged&&u.speed===0)
})

// One street on the island, and nobody but the cars of the list.
function street(waiting,dir=vec(0,0,-1)){
  const cars=[],eye=vec(0,2,0),grid={player:{dir},streets:Array.from({length:99},()=>[]),decks:[],deckOf:()=>null,count:0}
  const arena={cars,objects:[],time:0,trafficGrid:grid,physics:{attach(car){car.body={}}},remove(car){cars.splice(cars.indexOf(car),1)}}
  const around=new Surroundings(waiting)
  return {arena,cars,eye,around,run(seconds){
    for(let i=0;i<seconds*60;i++){arena.time+=1/60;around.step(arena,eye)}
  }}
}
const MAIN=streetAt(0,0)
const line=(z,sign,more)=>({kind:'suv',paint:0x445566,serial:7,axis:0,sign,street:MAIN,speed:10,x:-1.75*sign,z,...more})

test('whoever drives out of sight around a player who stays comes back',()=>{
  const {cars,around,run}=street([line(200,1)])
  run(1)
  const [car]=cars
  assert.ok(car)
  run(5)
  car.p.z=700
  run(1)
  assert.ok(cars.length===0&&around.waiting.length===1)
  run(30)
  // On the other lane, towards the player, and he is not sent away at once.
  assert.ok(cars.length===1&&cars[0].sign===-1&&Math.abs(cars[0].p.z-700)<=28&&Math.sign(cars[0].p.x)===-Math.sign(car.p.x))
  assert.ok(around.waiting.length===0&&cars[0].serial===car.serial)
  // A lorry has to stop behind whoever waits there.
  assert.ok(cars[0].velocity<=4)
})

test('who had no room before does not appear in front of the player',()=>{
  const {arena,cars,run}=street([line(-150,1),line(150,1,{serial:8})]),{streets}=arena.trafficGrid
  // The leap to this place is over, and as long something lay on both of them.
  streets[MAIN].push({p:vec(),rx:9,rz:300})
  run(4)
  assert.equal(cars.length,0)
  streets[MAIN].length=0
  run(2)
  assert.ok(cars.length===1&&cars[0].serial===8)
})

function docks(t){
  const arena=new Arena('free',()=>{},false,{areas:['docks']}),player=new Player()
  const crowd=arena.crowd=new Crowd(arena),rules=arena.rules=createRules(arena,player,new Choices({getItem:()=>null,setItem(){}}))
  t.after(()=>{rules.dispose();arena.dispose()})
  arena.systems=[rules]
  arena.trafficGrid.player=player
  // Nobody comes through a tunnel meanwhile.
  arena.trafficGrid.inflow={next:Infinity,gates:[],tunnels:[],serial:9000,most:9000}
  const go=(x,z)=>player.eye.set(x,2,z),run=seconds=>{
    for(let i=0;i<seconds*60;i++){
      arena.step(1/60,{origin:player.eye,dir:player.dir})
      crowd.step(1/60,player.eye,player)
    }
  }
  return {arena,crowd,player,rules,go,run}
}

test('the switches of the sandbox hold wherever the player goes, and leave nothing behind',t=>{
  const {arena,crowd,player,rules,go,run}=docks(t),{waiting}=arena.trafficGrid.around
  const drivers=()=>arena.cars.filter(c=>c.speed&&!c.active&&c.body).length+waiting.filter(a=>a.speed).length
  const near=()=>crowd.people.filter(a=>a.role==='civilian'&&!a.dead&&away(a.p,player.eye)<330).length
  go(6,96)
  run(.5)
  const usual=drivers(),people=crowd.people.length+crowd.sleep.size
  rules.set('traffic',1.4)
  rules.set('people',0)
  run(2)
  assert.ok(drivers()>usual+40&&near()<4)
  // Over to the docks, where nobody has been yet.
  go(-690,-20)
  run(2)
  assert.ok(near()<4)
  rules.reset()
  run(1.5)
  assert.ok(Math.abs(drivers()-usual)<8,`${drivers()} drivers instead of ${usual}`)
  const here=near()
  assert.ok(here>100&&crowd.people.length+crowd.sleep.size>people,`${here} people at the docks`)
  rules.set('people',1.5)
  run(1.5)
  assert.ok(near()>here*1.3,`${near()} people instead of ${here}`)
  rules.reset()
  run(.1)
  assert.ok(near()<here*1.1&&!crowd.sleep.list.some(a=>a.extra))
})

test('a driver at the docks gets out of the car like one on the island',t=>{
  const {arena,crowd,player,go,run}=docks(t)
  go(-690,-20)
  run(.5)
  let out=0,tried=0
  for(const car of arena.cars.filter(c=>c.occupied&&!c.turn&&!c.span&&c.p.x< -480&&away(c.p,player.eye)<200)){
    tried++
    if(abandonCar(arena,car,car.p,true))out++
  }
  assert.ok(tried>8&&out>tried*.6,`${out} of ${tried}`)
  const person=crowd.people.at(-1)
  run(4)
  assert.ok(!person.dead&&person.p.x< -470&&person.dest.p.x< -470)
})
