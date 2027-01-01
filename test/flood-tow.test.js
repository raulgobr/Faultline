import test from 'node:test'
import assert from 'node:assert/strict'
import {PITCH,rot,vec} from '../src/game/common.js'
import {Towing} from '../src/game/flood-tow.js'
import {laneCentre} from '../src/game/road-course.js'
import {streetUnder} from '../src/game/street-net.js'
import {carOf} from '../src/game/traffic.js'
import {line as lineAt,street} from './helpers/one-street.js'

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

test('whole cars are towed where nobody looks, but no wreck and nothing that belongs to the player',()=>{
  const {arena,cars,put,tow}=yard()
  const gone={behind:put(0,60),far:put(0,170)}
  const stays={ahead:put(0,-60),close:put(0,30),wreck:put(0,65,{wrecked:true}),old:put(0,300,{wrecked:true}),driven:put(0,80,{driven:true}),held:put(0,90),
    burning:put(0,70,{fuse:2}),roped:put(0,100)}
  arena.held=stays.held
  arena.trafficGrid.player.anchor={obj:stays.roped}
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
  const turning=put(centre+3,PITCH*2+4),parked=put(centre+3.6,-70,{speed:0}),pump=put(31,17,{speed:0,q:rot(0,.6),listed:false})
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
  assert.ok(again.listed&&!customer.listed,'who came from the list may go back into it, the others belong to the city')
  // The next flood finds the lost cars, but their drivers are back already.
  for(const car of lost)tow.keep(car)
  tow.begin(lost,150)
  assert.equal(waiting.length,3)
  assert.equal(tow.lost.length,5,'and no car is on the list twice')
})

test('the switch of the sandbox counts for those who come back',()=>{
  for(const [traffic,count] of [[1,1],[1.4,2]]){
    const {arena,put,tow,waiting}=yard(),lost=[put(0,20),put(0,-20,{extra:true})]
    arena.rules={traffic}
    for(const car of lost)tow.keep(car)
    tow.begin(lost,150)
    assert.equal(waiting.length,count,`${count} at ${traffic}`)
  }
})

test('a map jump, another flood or a change of traffic cannot rush a return into view',()=>{
  const {arena,cars,eye,around,run}=street([lineAt(150,1,{from:20})])
  run(18)
  eye.z=130
  run(2.2)
  assert.equal(cars.length,0,'still close when the driver is due')
  eye.z=240
  run(3)
  around.hasten()
  run(1)
  assert.equal(cars.length,0,'in sight on landing and after the traffic switch')
  arena.flood={active:true}
  eye.z=40
  run(1)
  assert.equal(cars.length,0,'another flood has started')
  arena.flood.active=false
  run(1)
  assert.equal(cars.length,1,'far enough behind on dry ground')
})

test('a refinery tanker returns to its off-road bay only while the ground is intact',()=>{
  const {arena,cars,eye,around,run}=street([])
  eye.set(-708,2,200)
  arena.trafficGrid.around=around
  const tanker=carOf(lineAt(287.7,1,{x:-708,y:1.835,q:rot(0,Math.PI/2),kind:'tanker',
    axis:1,street:streetUnder(1,-708,287.7),speed:0,listed:false}),arena.trafficGrid)
  assert.equal(tanker.street,-1)
  const tow=new Towing(arena)
  tow.keep(tanker)
  tow.begin([],150)
  arena.craters={list:[{}],heightAt:()=>-2}
  run(15)
  assert.equal(cars.length,0)
  arena.craters=null
  run(1)
  assert.equal(cars.length,1)
  assert.ok(cars[0].p.distanceTo(tanker.p)<1e-6&&cars[0].q.angleTo(tanker.q)<1e-6)
})

test('a truck needs its full width beside a stranded car',()=>{
  const {arena,cars,run}=street([lineAt(120,1,{kind:'armytruck'})])
  const beside=carOf(lineAt(120,1,{x:.38,speed:0}),arena.trafficGrid)
  cars.push(beside)
  run(1)
  assert.equal(cars.length,1)
  beside.p.x+=1
  run(1)
  assert.equal(cars.length,2)
})

test('nobody is back before his time, close to the player or on top of a car that lies across the lane',()=>{
  const soon=lineAt(150,1,{from:20}),{arena,cars,eye,around,run}=street([soon])
  run(5)
  assert.equal(cars.length,0)
  // Not even when the player lands there.
  eye.z=130
  run(1)
  assert.equal(cars.length,0)
  run(16)
  assert.equal(cars.length,0,'20 m behind the player')
  eye.z=60
  run(4)
  assert.ok(cars.length===1&&!around.waiting.length)
  // A car from another street that the water has left there.
  for(const [x,yaw,free] of [[-1,1.4,false],[-4.2,1.5,false],[-5.4,0,true],[1.8,0,true]]){
    const next=street([lineAt(200,1)]),lost=Object.assign(carOf({...lineAt(204,1),axis:1,street:3,x},next.arena.trafficGrid),{q:rot(0,yaw),speed:0,body:{}})
    next.cars.push(lost)
    next.run(4)
    assert.equal(next.cars.length,free?2:1,`${x} m, turned by ${yaw}`)
  }
  assert.ok(arena.time>20)
})
