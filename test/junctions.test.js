import test from 'node:test'
import assert from 'node:assert/strict'
import {PITCH,SIDE,rot,vec} from '../src/game/common.js'
import {TrafficGrid,drive,light} from '../src/game/traffic.js'

const dt=1/60,line=PITCH-11.35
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
  const turner=turning(1),waiting=sedan(0,line-2.28+.23,1,1)
  assert.ok(turner)
  hold(turner,[waiting],14,30,5,time)
  assert.ok(turner.p.z>PITCH+20&&waiting.p.z>PITCH+4,'both have left the junction')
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
