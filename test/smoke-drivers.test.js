import test from 'node:test'
import assert from 'node:assert/strict'
import {Arena} from '../src/game/arena.js'
import {Physics} from '../src/game/physics.js'
import {Crowd} from '../src/game/crowd.js'
import {SIDE,rot,vec} from '../src/game/common.js'
import {TrafficGrid} from '../src/game/traffic.js'
import {DriverAlarm} from '../src/game/driver-alarm.js'
import {SmokeSight} from '../src/game/smoke-sight.js'

const dt=1/60,up=vec(0,1,0)
const blaze=(x,z,r=4.2,y=.4)=>({p:vec(x,y,z),r,life:9,fuel:90,obj:null})
const sedan=(z,sign=1)=>({p:vec(-1.82*sign,.845,z),q:rot(0,sign>0?Math.PI:0),s:vec(2,1.62,4.56),axis:0,sign,street:SIDE,
  serial:1,speed:10,velocity:9,accel:0,sway:0,lean:0,along:z*sign,kind:'car',vehicle:true,obstacle:Infinity,refused:0,warned:0,nerve:null,body:{}})
// An open avenue with a fire on it and the given cars.
function avenue(cars,...fires){
  const arena={time:0,cars,fx:{fires},trafficGrid:new TrafficGrid()}
  arena.trafficGrid.update([],null,[],[],cars,null)
  const smoke=new SmokeSight({arena,nodes:[],people:[],blocks:new Map(),get time(){return arena.time}})
  arena.crowd={smoke}
  const alarm=arena.alarm=new DriverAlarm(arena)
  const look=(seconds=1)=>{for(let i=0;i<seconds*60;i++){arena.time+=dt;smoke.step();alarm.step(dt)}}
  return {arena,alarm,smoke,look}
}

test('SMOKE-12 a driver notices smoke ahead within 90 m, not behind, not further and not twice',()=>{
  const toward=sedan(-60),behind=sedan(60),far=sedan(-108),oncoming=sedan(70,-1)
  const {alarm,look}=avenue([toward,behind,far,oncoming],blaze(0,0))
  look()
  assert.ok(toward.nerve&&oncoming.nerve)
  assert.ok(!behind.nerve&&!far.nerve)
  assert.ok(Math.hypot(toward.nerve.x,toward.nerve.z)<1,'afraid of the fire itself')
  const {warned}=toward
  toward.nerve.mode='calm'
  look(3)
  assert.ok(!toward.nerve&&toward.warned===warned)
  assert.ok(alarm.nervous.every(c=>c===oncoming))
})

test('SMOKE-13 the street beside a fire is shut while it burns, and a site keeps its own time',()=>{
  const {arena,alarm,look}=avenue([],blaze(0,0))
  look(4)
  assert.equal(alarm.zones.length,1)
  assert.ok(alarm.closed(0,0,-56,0)&&!alarm.closed(0,56,-56,0),'only this street')
  arena.fx.fires.length=0
  look(12)
  assert.equal(alarm.zones.length,0)
  // A fire in the ruin does not keep the whole site shut.
  alarm.shut(vec(28,0,28),50,10)
  arena.fx.fires.push(blaze(24,24))
  look(8)
  assert.ok(alarm.zones.length===1&&alarm.zones[0].full===50)
  look(4)
  assert.ok(alarm.zones.length===1&&alarm.zones[0].full<25,'then only the surroundings of the fire')
  // On an upper floor it blocks nothing.
  arena.fx.fires.splice(0,1,blaze(0,0,4.2,18))
  look(12)
  assert.equal(alarm.zones.length,0)
})

test('SMOKE-14 traffic keeps away from a burning tanker on the avenue',async()=>{
  await Physics.ready()
  const a=new Arena('free',(kind,p,s,dir,obj)=>a.crowd?.event(kind,p,s,dir,obj)),eye=vec(3,1.7,70)
  const crowd=a.crowd=new Crowd(a),fire=blaze(0,-2)
  const step=()=>{a.step(dt,{origin:eye,dir:up});crowd.step(dt,eye)}
  a.fx={fires:[]}
  for(let i=0;i<30;i++)step()
  a.fx.fires.push(fire)
  const cars=a.cars.filter(c=>c.speed),modes=new Set()
  // Heading for the fire on its own street.
  const facing=c=>{
    const dx=fire.p.x-c.p.x,dz=fire.p.z-c.p.z,ahead=(c.axis?dx:dz)*c.sign
    return !c.active&&!c.turn?.travel&&ahead>8&&ahead<90&&Math.abs(c.axis?dz:dx)<8
  }
  let driven=0,nearest=99
  for(let i=0;i<60*20;i++){
    step()
    for(const c of cars){
      if(c.nerve)modes.add(c.nerve.drill?.kind??c.nerve.mode)
      if(!facing(c)||c.velocity<2)continue
      driven+=c.velocity*dt
      if(i>480)nearest=Math.min(nearest,c.p.distanceTo(fire.p))
    }
  }
  assert.ok(driven<320,Math.round(driven)+' m driven towards it')
  // Whoever still comes closer stops at the edge of the shut street.
  assert.ok(nearest>19,'a car drives on '+nearest.toFixed(1)+' m from it')
  assert.ok(modes.has('brake')&&modes.has('turn')&&modes.has('back'),[...modes].join())
  assert.ok(a.alarm.gone<=4,'hardly anyone gives up the car')
  assert.ok(cars.every(c=>!c.active),'and nobody crashes')
  a.physics.dispose()
})
