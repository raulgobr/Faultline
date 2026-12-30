import test from 'node:test'
import assert from 'node:assert/strict'
import {PITCH,SIDE,rot,vec} from '../src/game/common.js'
import {createBridge} from '../src/game/bridge-model.js'
import {TrafficGrid,drive,light,traffic} from '../src/game/traffic.js'

const dt=1/60,line=PITCH-11.35,far=PITCH+line
// The first moment with a fresh green light for the northern avenue at z=56.
let green=0
while(light(green,0,0,PITCH)===2)green+=dt
while(light(green,0,0,PITCH)!==2)green+=dt

function sedan(axis,at,sign,serial,extra={}){
  const lane=sign*(axis?1:-1)*1.82
  return {p:axis?vec(at,.845,PITCH+lane):vec(lane,.845,at),q:rot(0,(axis?-Math.PI/2:Math.PI)+(sign<0?Math.PI:0)),
    s:vec(2,1.62,4.56),axis,sign,street:axis?SIDE*3+2:SIDE,serial,speed:10,velocity:0,accel:0,denied:0,
    panicUntil:0,impactStopUntil:0,kind:'car',vehicle:true,parked:true,...extra}
}
const heading=c=>[-2*c.q.y*c.q.w,2*c.q.y*c.q.y-1]
function overlap(a,b){
  const fa=heading(a),fb=heading(b),dx=b.p.x-a.p.x,dz=b.p.z-a.p.z
  for(const [x,z] of [fa,[-fa[1],fa[0]],fb,[-fb[1],fb[0]]]){
    const half=(c,[fx,fz])=>(Math.abs(fz*x-fx*z)*c.s.x+Math.abs(fx*x+fz*z)*c.s.z)*.5
    if(Math.abs(dx*x+dz*z)>=half(a,fa)+half(b,fb))return false
  }
  return true
}
// The turner stops in the middle of its arc, as if someone crossed the road.
function hold(car,drivers,from,seconds,at,time=green){
  const grid=new TrafficGrid(),all=[car,...drivers]
  let held=false
  for(let i=0;i<seconds*60;i++){
    grid.update([],null,[],[],all,null)
    held||=car.turn?.travel>at
    car.impactStopUntil=held&&i<from*60?Infinity:0
    for(const c of drivers)c.impactStopUntil=held?0:Infinity
    for(const c of all)assert.ok(!drive(c,dt,time+i*dt,[],grid))
    for(const c of drivers)assert.ok(!overlap(car,c),`overlap after ${(i*dt).toFixed(1)} s`)
  }
}
const turning=sign=>{
  // Serial numbers decide who turns where at this junction.
  for(let n=1;n<60;n++){
    const c=sedan(1,-(line-3),1,n),grid=new TrafficGrid()
    grid.update([],null,[],[],[c],null)
    drive(c,dt,0,[],grid)
    if(c.turn?.sign===sign)return sedan(1,-(line-3),1,n)
  }
}

test('A driver standing a little past the stop line lets a car finish its turn into the same lane',()=>{
  // The other street has a green light first. This car waits 23 cm too far.
  let time=0
  while(light(time,1,0,PITCH)===2)time+=dt
  while(light(time,1,0,PITCH)!==2)time+=dt
  const turner=turning(1),waiting=sedan(0,line-2.28+.23,1,1),start=waiting.p.clone()
  assert.ok(turner)
  hold(turner,[waiting],14,30,5,time)
  assert.ok(turner.p.z>PITCH+20&&waiting.p.distanceTo(start)>24,'both have left the junction')
})

test('A driver behind a car that stops halfway round a corner leaves room for its tail',()=>{
  // Both start in the same lane. The first one turns off, the other goes on.
  let time=0
  while(light(time,1,0,PITCH)===2)time+=dt
  while(light(time,1,0,PITCH)!==2)time+=dt
  for(const sign of [1,-1]){
    const turner=turning(sign),next=sedan(1,-(line-3)-7,1,1)
    hold(turner,[next],9,32,6,time)
    assert.ok(Math.abs(turner.p.z-PITCH)>8&&next.p.x>0,'both have left the junction')
  }
})

// Standing cars fill a block from its far stop line back to the junction.
const queue=(axis,n,sign=1)=>Array.from({length:n},(_,i)=>sedan(axis,
  axis?sign*(line-2.4-i*6.17):far-2.4-i*6.17,sign,100+i,{speed:0}))
function run(cars,drivers,seconds,each){
  const grid=new TrafficGrid(),live=cars.map(c=>Object.assign(c,{speed:c.speed||1,stands:!c.speed}))
  for(let i=0;i<seconds*60;i++){
    grid.update([],null,[],[],live,null)
    for(const c of drivers)assert.ok(!drive(c,dt,green+i*dt,[],grid))
    if(each?.(i*dt,grid)===false)return
  }
}
const front=c=>c.along+c.s.z*.5
const inBox=c=>c.axis===0&&!c.turn?.committed&&front(c)>line+.15&&c.p.z-c.s.z*.5<PITCH+4&&c.velocity<.1

test('A driver waits at the line until the block beyond has room, then goes',()=>{
  const car=sedan(0,line-9,1,1),full=[...queue(0,6),...queue(1,6),...queue(1,6,-1)]
  run([car,...full],[car],7,t=>{
    assert.ok(!inBox(car)&&front(car)<line+.15,`standing in the junction after ${t} s`)
  })
  assert.ok(line-front(car)<1.2)
  // Two cars drive off at the far end and the others close up.
  const shorter=[...queue(0,4),...queue(1,6),...queue(1,6,-1)]
  run([car,...shorter],[car],6)
  assert.ok(car.p.z-car.s.z*.5>PITCH+6&&car.velocity<2&&!car.turn)
})

test('Cars that are still on the move count for the space beyond a junction',()=>{
  // Three spaces are left in the block for a platoon of five.
  const platoon=Array.from({length:5},(_,i)=>sedan(0,line-4-i*6.4,1,[1,2,6,7,3][i]))
  const sides=[...queue(1,6),...queue(1,6,-1)]
  run([...platoon,...queue(0,3),...sides],platoon,8,()=>platoon.every(c=>!inBox(c)))
  const over=platoon.filter(c=>c.p.z>PITCH).length
  assert.ok(over>=2&&over<=3,`${over} cars crossed`)
  assert.ok(platoon.every(c=>!inBox(c)))
})

test('A driver who is refused for a few seconds of green takes a street that has room',()=>{
  const car=sedan(0,line-3,1,1)
  run([car,...queue(0,6),...queue(1,6)],[car],9)
  assert.ok(car.axis===1&&car.sign===-1&&car.p.x< -7,`${car.axis} ${car.sign} ${car.p.x}`)
})

test('A left turn against a steady stream uses the end of the green light or another way',()=>{
  // Serial 4 turns left at this junction, against six oncoming cars.
  const make=()=>[3,4,5,8,9,10,13,14,15,18,19].map(n=>sedan(0,line-3,1,n))
  const car=make().find(c=>{
    run([c],[c],dt*2)
    return c.turn?.left
  })
  assert.ok(car)
  Object.assign(car,{velocity:0,turn:null,planned:null})
  car.p.z=line-3
  const oncoming=Array.from({length:6},(_,i)=>sedan(0,far+6+i*9,-1,[1,2,6,7,11,12][i],{velocity:9}))
  run([car,...oncoming],[car,...oncoming],11)
  assert.ok(car.axis===1||car.p.z>PITCH,'still at the line after a whole green light')
})

test('The whole city keeps moving when nobody touches it',()=>{
  const bridge=createBridge(0,PITCH)
  const cars=traffic({expanded:true,towers:[],props:[],bridges:[bridge]}).filter(c=>c.speed)
  const grid=new TrafficGrid(),hz=20,still=new Float64Array(cars.length)
  for(const c of cars)c.body={setNextKinematicTranslation(){},setNextKinematicRotation(){}}
  let moving=0,samples=0,boxed=0
  for(let i=0;i<240*hz;i++){
    grid.update([],null,[],[],cars)
    for(let k=0;k<cars.length;k++){
      const c=cars[k]
      if(drive(c,1/hz,i/hz,grid.streets[c.street],grid))assert.fail(`collision of car ${c.serial}`)
      still[k]=c.velocity>.3?0:still[k]+1/hz
    }
    if(i<180*hz||i%hz)continue
    samples++
    moving+=cars.filter(c=>c.velocity>.5).length/cars.length
    boxed+=cars.filter((c,k)=>{
      const d=c.along-Math.round(c.along/PITCH)*PITCH
      return !c.quay&&!c.turn?.committed&&still[k]>5&&Math.abs(d)<6
    }).length
  }
  // Without the rules above it is 36 %, and a hundred cars stand for a minute.
  assert.ok(moving/samples>.47,`${(100*moving/samples).toFixed()} % moving in the fourth minute`)
  assert.ok(still.filter(t=>t>60).length<12)
  assert.ok(boxed/samples<3)
})
