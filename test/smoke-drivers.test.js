import test from 'node:test'
import assert from 'node:assert/strict'
import {Arena} from '../src/game/arena.js'
import {Physics} from '../src/game/physics.js'
import {Crowd} from '../src/game/crowd.js'
import {SIDE,rot,vec} from '../src/game/common.js'
import {TrafficGrid} from '../src/game/traffic.js'
import {DriverAlarm} from '../src/game/driver-alarm.js'
import {SmokeSight} from '../src/game/smoke-sight.js'
import {approachCrossing} from '../src/game/crowd-routing.js'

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

// A patrol car on its way along an avenue, and one that has arrived.
const patrol=(x,z,sign=1,extra={})=>({kind:'patrol',hp:75,p:vec(x,.8,z),q:rot(0,sign>0?Math.PI:0),route:{waiting:0},stopped:false,...extra})

test('SMOKE-16 nobody stops for smoke in front of a siren, and whoever has stopped drives on',()=>{
  const ahead=sedan(-60),{arena,look}=avenue([ahead],blaze(0,0))
  arena.response={units:[patrol(-1.82,-90)]}
  look()
  assert.ok(!ahead.nerve,'the siren behind is more urgent')
  // An empty lane, a parked patrol car or one going the other way change nothing.
  for(const units of [[],[patrol(-1.82,-90,1,{stopped:true})],[patrol(1.82,-90,-1)],[patrol(-1.82,-30)]]){
    const car=sedan(-60),street=avenue([car],blaze(0,0))
    street.arena.response={units}
    street.look()
    assert.ok(car.nerve,'afraid of the smoke')
  }
  const held=sedan(-60),street=avenue([held],blaze(0,0))
  street.look()
  Object.assign(held.nerve,{mode:'calm',drill:null,until:1e3,turnAt:1e3,leaveAt:1e3})
  street.arena.response={units:[patrol(-1.82,-95)]}
  street.look(.1)
  assert.ok(!held.nerve||held.nerve.mode==='after')
})

test('SMOKE-17 walkers let a siren pass before they step on the road, and hurry off it',()=>{
  // From the corner of one block across the avenue, on a green walk signal.
  const from={p:vec(-7.9,.22,20)},dest={p:vec(7.9,.22,20)},near=[patrol(1.8,-10)]
  const walker=(x,extra)=>({p:vec(x,.22,20),from,dest,lane:0,crossing:false,panic:0,...extra})
  const goes=(units,time,a=walker(-8))=>{approachCrossing(a,time,vec(),1.4,units);return a.crossing}
  const green=Array.from({length:60},(_,i)=>i*.5).find(time=>goes([],time))
  assert.ok(green!==undefined)
  assert.ok(!goes(near,green),'a siren is coming')
  assert.ok(!goes(near,green,walker(-8,{panic:3})),'not even in fear')
  for(const units of [[patrol(1.8,-40)],[patrol(1.8,26)],[patrol(1.8,-10,1,{stopped:true})],[patrol(1.8,-10,1,{hp:0})],[patrol(1.8,-10,1,{route:{waiting:9}})]])
    assert.ok(goes(units,green),'this one is no reason to wait')
  const late=walker(1,{crossing:true})
  assert.ok(approachCrossing(late,green,vec(),1.4,near)>3)
  assert.ok(approachCrossing(late,green,vec(),1.4,[])<2)
})

test('SMOKE-20 drivers clear a junction before they stop, and nobody leaves the car there',()=>{
  const line=11.35+2.28,at=car=>car.p.z-Math.round(car.p.z/56)*56
  let stopped=0
  for(let z=-80;z<-30;z+=1.5)for(const temper of [.2,.95]){
    const car=sedan(z),{arena,alarm}=avenue([car],blaze(0,20))
    const nerve=alarm.unsettle(car,0,20)
    Object.assign(nerve,{temper,at:0,until:12,leaveAt:0})
    for(let i=0;i<60*4&&(nerve.mode==='heard'||nerve.mode==='brake');i++){
      arena.time+=dt
      alarm.act(car,dt)
      if(arena.time<car.impactStopUntil)car.velocity=Math.max(0,car.velocity-8.8*dt)
      car.p.z+=car.velocity*dt
      car.along=car.p.z
    }
    if(car.velocity>0)continue
    stopped++
    assert.ok(Math.abs(at(car))>line-.05,`from ${z} to ${car.p.z.toFixed(1)}`)
    // Room for the one behind, who would otherwise wait on the junction.
    assert.ok(at(car)<0||at(car)>line+6,`${at(car).toFixed(1)} m past the middle`)
  }
  assert.ok(stopped>40)
  // Whoever is held on a junction by others stays in the car.
  const car=sedan(3),{arena,alarm}=avenue([car],blaze(0,30)),nerve=alarm.unsettle(car,0,30)
  arena.time=5
  assert.equal(alarm.leave(car,nerve),false)
  assert.ok(!car.abandoned&&nerve.leaveAt>arena.time)
})
