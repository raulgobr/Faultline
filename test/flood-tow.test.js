import test from 'node:test'
import assert from 'node:assert/strict'
import {PITCH,rot,vec} from '../src/game/common.js'
import {Towing} from '../src/game/flood-tow.js'
import {laneCentre} from '../src/game/road-course.js'
import {carOf} from '../src/game/traffic.js'

const grid=()=>({deckOf:()=>null,inflow:{serial:900},around:{waiting:[]},player:{eye:vec(0,1.7,0),dir:vec(0,0,-1)}})
const line={kind:'suv',paint:0x445566,serial:7,axis:0,sign:1,street:5,speed:9}
function yard(){
  const trafficGrid=grid(),cars=[],arena={cars,trafficGrid,viewer:trafficGrid.player.eye,time:100,held:null,
    remove(car){cars.splice(cars.indexOf(car),1)}}
  const put=(x,z,more)=>{
    const car=Object.assign(carOf({...line,x,z},trafficGrid),{body:{},...more})
    cars.push(car)
    return car
  }
  return {arena,cars,put,tow:new Towing(arena),waiting:trafficGrid.around.waiting}
}

test('whole cars are towed where nobody looks, wrecks only far away, and never the car of the player',()=>{
  const {arena,cars,put,tow}=yard()
  const gone={behind:put(0,60),far:put(0,170,{wrecked:true})}
  const stays={ahead:put(0,-60),close:put(0,30),wreck:put(0,60,{wrecked:true}),driven:put(0,80,{tyres:{}}),held:put(0,90),
    burning:put(0,70,{fuse:2})}
  arena.held=stays.held
  tow.begin([...cars],10)
  for(let i=0;i<600;i++)tow.step(1/60)
  for(const [name,car] of Object.entries(gone))assert.ok(!cars.includes(car),name+' is gone')
  for(const [name,car] of Object.entries(stays))assert.ok(cars.includes(car),name+' stays')
  // As soon as the player turns round, the one ahead can go as well.
  arena.trafficGrid.player.dir.set(0,0,1)
  for(let i=0;i<120;i++)tow.step(1/60)
  assert.ok(!cars.includes(stays.ahead)&&cars.includes(stays.close))
})

test('whoever lost a car comes back once, in the old street and clear of the junctions',()=>{
  const {arena,put,tow,waiting}=yard(),centre=laneCentre(line)
  // One in the middle of a turn, one parked, one at a petrol pump, one that had been left before.
  const turning=put(centre+3,PITCH*2+4),parked=put(centre+3.6,-70,{speed:0}),pump=put(31,17,{speed:0,q:rot(0,.6)})
  const lost=[turning,parked,pump,put(centre,20,{abandoned:true}),put(centre,-20,{quay:{}})]
  parked.p.y+=.12
  for(const car of lost){tow.keep(car);tow.keep(car);car.abandoned=true}
  tow.begin(lost,150)
  assert.equal(waiting.length,3)
  const [drives,stands,fills]=waiting
  assert.equal(drives.x,centre)
  assert.equal(drives.z,PITCH*2+18)
  assert.ok(waiting.every(l=>l.from>=arena.time+12&&l.from<=arena.time+150))
  assert.deepEqual(waiting.map(l=>l.serial),[900,901,902],'nobody shares a number with the car that still stands there')
  const again=carOf(stands,arena.trafficGrid),customer=carOf(fills,arena.trafficGrid)
  assert.ok(again.p.distanceTo(parked.p)<1e-6&&again.q.angleTo(parked.q)<1e-6&&!again.speed)
  assert.ok(customer.p.distanceTo(pump.p)<1e-6&&customer.q.angleTo(pump.q)<1e-6)
  // The next flood finds the lost cars, but their drivers are back already.
  for(const car of lost)tow.keep(car)
  tow.begin(lost,150)
  assert.equal(waiting.length,3)
  assert.equal(tow.lost.length,5,'and no car is on the list twice')
})
