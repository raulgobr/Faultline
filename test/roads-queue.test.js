import {test} from 'node:test'
import assert from 'node:assert/strict'
import {vec,quat} from '../src/game/common.js'
import {createBridge} from '../src/game/bridge-model.js'
import {roads} from '../src/game/harbor.js'
import {drive} from '../src/game/traffic.js'
import {inTunnel,sideTraffic} from '../src/game/quay-traffic.js'
import {SirenLane} from '../src/game/siren-lane.js'
import {Way} from '../src/game/route-legs.js'

const dt=1/60,guide={setNextKinematicTranslation(){},setNextKinematicRotation(){}}
function loop(k){
  const cars=[],bridge=createBridge(k,roads[k])
  sideTraffic({bridges:[bridge]},cars,(axis,i,x,sign,speed)=>{
    const c={axis,sign,speed,kind:'car',vehicle:true,street:13+i,s:vec(2,1.62,4.56),q:quat(),p:vec(),body:guide,sway:0}
    cars.push(c)
    return c
  })
  return cars
}

test('two cars side by side before the merge do not hide each other from the next one',()=>{
  const cars=loop(1),{quay}=cars[0]
  // One car has stopped before the outer turn, and the lanes may overtake.
  quay.passing=true
  const first=cars.reduce((a,b)=>Math.abs(b.course-215)<Math.abs(a.course-215)?b:a)
  first.impactStopUntil=1e9
  for(let i=0;i<50/dt;i++)for(const car of cars)
    assert.ok(!drive(car,dt,1+i*dt),`car ${car.quayIndex} hit another one after ${(i*dt).toFixed(1)} s`)
  for(const lane of [1.82,4.88]){
    const queue=cars.filter(c=>c.quayLane===lane&&c.course<=first.course&&c.velocity<.1).sort((a,b)=>b.course-a.course)
    assert.ok(queue.length>4)
    for(let i=1;i<queue.length;i++)assert.ok(queue[i-1].course-queue[i].course>4.56,`${i} of lane ${lane}`)
  }
})

test('ahead of a column with sirens both lanes of a bridge make room and nobody touches anybody',()=>{
  const cars=loop(1),{quay}=cars[0],sirens=new SirenLane(),grid={alarm:{sirens}},grounded=c=>Math.abs(c.p.x)>240&&Math.abs(c.p.x)<460
  quay.passing=true
  // Seven tanks, 2.4 seconds apart, on the way from the tunnel to the first street.
  const way=new Way(-590,56,1,0)
  way.ahead(366)
  const column=Array.from({length:7},(_,i)=>({speed:21,hp:1,stopped:false,at:-i*50,p:{},
    route:{legs:way.legs,lead:366,length:400,travel:0,half:3.8,width:1.76,waiting:0}}))
  let standing=0,moved=0
  for(let i=0;i<30/dt;i++){
    for(const u of column)u.route.travel=Math.max(0,u.at+=u.speed*dt)
    sirens.update(column.filter(u=>u.at>0&&u.at<366),null)
    const all=cars.filter(c=>c.body)
    for(const car of all){
      assert.ok(!drive(car,dt,1+i*dt,[],grid),`car ${cars.indexOf(car)} was hit after ${(i*dt).toFixed(1)} s`)
      if(car.sway>.2)moved++
      // Whoever has driven out through the tunnel is taken away there.
      if(!inTunnel(car))continue
      car.body=null
      quay.outward.cars.splice(quay.outward.cars.indexOf(car),1)
    }
    if(i%6)continue
    const deck=all.filter(grounded)
    for(const a of deck){
      for(const b of deck)if(a!==b&&Math.abs(a.p.x-b.p.x)<4.4)
        assert.ok(Math.abs(a.p.z-b.p.z)>2.05,`two cars at ${a.p.x.toFixed(0)} are ${Math.abs(a.p.z-b.p.z).toFixed(2)} m apart`)
      // The pylons stand 6.82 m from the middle.
      assert.ok(Math.abs(a.p.z-56)+1.03<6.75)
      for(const u of column)if(u.at>30&&u.at<366&&Math.abs(-590+u.at-a.p.x)<6)
        assert.ok(Math.abs(a.p.z-56)-1.03>1.76,`a tank touches a car at ${a.p.x.toFixed(0)}`)
    }
    standing=Math.max(standing,deck.filter(c=>c.sign<0&&c.velocity<.2).length)
  }
  assert.ok(moved>500&&standing<4,`${standing} cars stand in the way out`)
})

test('where the bridge road turns round, drivers let a unit on its way home pass and keep their lane',()=>{
  const cars=loop(1),{quay}=cars[0],sirens=new SirenLane(),grid={alarm:{sirens}}
  quay.passing=true
  // An ambulance drives in the lane, from the street over the bridge to the tunnel.
  const way=new Way(-224,54.18,-1,0)
  way.ahead(366)
  const unit={speed:12,hp:1,stopped:false,p:{},route:{legs:way.legs,length:366,travel:0,half:3.3,width:1.1,waiting:0,out:true}}
  let crossed=0
  for(let i=0;i<34/dt;i++){
    const r=unit.route
    r.travel=Math.max(0,(i*dt-4)*unit.speed)
    sirens.update(r.travel>0&&r.travel<366?[unit]:[],null)
    const x=-224-r.travel
    for(const car of cars.filter(c=>c.body)){
      drive(car,dt,1+i*dt,[],grid)
      assert.equal(car.sway,0)
      // In a turn, and so across the lane, while the ambulance comes by.
      if(r.travel>20&&r.travel<366&&car.turn&&Math.abs(car.p.x-x)<6&&Math.abs(car.p.z-54.18)<2.4)crossed++
      if(!inTunnel(car))continue
      car.body=null
      quay.outward.cars.splice(quay.outward.cars.indexOf(car),1)
    }
  }
  assert.ok(crossed<3,`a car crossed the bow of the ambulance for ${crossed} steps`)
})
