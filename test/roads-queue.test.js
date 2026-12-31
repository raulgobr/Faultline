import {test} from 'node:test'
import assert from 'node:assert/strict'
import {vec,quat} from '../src/game/common.js'
import {createBridge} from '../src/game/bridge-model.js'
import {roads} from '../src/game/harbor.js'
import {drive} from '../src/game/traffic.js'
import {sideTraffic} from '../src/game/quay-traffic.js'

const dt=1/60,guide={setNextKinematicTranslation(){},setNextKinematicRotation(){}}
function loop(k){
  const cars=[],bridge=createBridge(k,roads[k])
  sideTraffic({bridges:[bridge]},cars,(axis,i,x,sign,speed)=>{
    const c={axis,sign,speed,kind:'car',vehicle:true,street:13+i,s:vec(2,1.62,4.56),q:quat(),p:vec(),body:guide}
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
