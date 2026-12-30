import {test} from 'node:test'
import assert from 'node:assert/strict'
import {vec,rot,ID,SIDE,FORWARD} from '../src/game/common.js'
import {Physics,stepSize as dt} from '../src/game/physics.js'
import {Craters} from '../src/game/craters.js'
import {Crowd} from '../src/game/crowd.js'
import {captureWalk,displayWalk} from '../src/game/crowd-motion.js'
import {TrafficGrid,drive} from '../src/game/traffic.js'
import {axleLost} from '../src/game/road-course.js'
import {approach,driveUnit} from '../src/game/dispatch.js'
import {buildUnit} from '../src/game/fleet.js'
import {Response} from '../src/game/response.js'

await Physics.ready()

function site(t){
  const physics=new Physics()
  t.after(()=>physics.dispose())
  physics.expandHarbor()
  const a={time:0,objects:[],active:new Set(),city:{towers:[],props:[]},cars:[],ruins:[],score:{},physics,
    emit(){},activate(o){physics.awaken(o);this.active.add(o)}}
  a.craters=new Craters(a)
  return a
}
function crowd(a){
  const c=a.crowd=new Crowd(a)
  while(c.people.length)c.remove(c.people.length-1)
  c.refreshBins()
  return c
}
function hit(a,x,z){
  return a.craters.hit(vec(x,a.craters.heightAt(x,z)??0,z),17,true)
}
function guided(z,truck=false){
  const s=truck?vec(2.4,3.14,9.4):vec(2,1.64,4.6)
  return {p:vec(-1.82,s.y*.5+.035,z),q:rot(0,Math.PI),s,axis:0,sign:1,street:SIDE,
    serial:1,speed:10,velocity:10,kind:truck?'tanker':'car',vehicle:true,peers:[],
    hulls:[{s,p:vec(),q:ID,weight:1}],body:{setNextKinematicTranslation(){},setNextKinematicRotation(){}}}
}
function advance(a,c,grid){
  a.time+=dt
  grid.update(a.active,null,[],[],[c],null,a.craters)
  return drive(c,dt,a.time,grid.streets[c.street],grid)
}

test('Civilian traffic stops at a fresh road crater and chooses a clear turn a block earlier',t=>{
  const a=site(t),grid=new TrafficGrid(),front=guided(4)
  const hole=hit(a,-1.82,32)
  for(let i=0;i<220;i++)assert.ok(!advance(a,front,grid))
  assert.ok(front.velocity<.1&&front.p.z>12&&front.p.z+front.s.z*.5<32-hole.radius)
  const second=guided(-26)
  a.time=0
  for(let i=0;i<425;i++)assert.ok(!advance(a,second,grid))
  assert.ok(second.axis===1&&Math.abs(second.p.x)>10&&Math.abs(second.p.z)<3)
})

test('A car already clearing a crater keeps moving while its rear axle has support',t=>{
  const a=site(t),grid=new TrafficGrid(),car=guided(10.95)
  const hole=hit(a,-1.82,0)
  assert.ok(car.p.z-car.s.z*.5<hole.radius&&!axleLost(a.craters,car))
  for(let i=0;i<30;i++)assert.ok(!advance(a,car,grid))
  assert.ok(car.p.z>14)
})

test('Excavating beneath one parked axle releases the guide without a center hit',t=>{
  const a=site(t),truck=guided(0,true),grid=new TrafficGrid(car=>a.activate(car))
  truck.speed=truck.velocity=0
  a.physics.attach(truck,true)
  grid.update(a.active,null,[],[],[truck],null,a.craters)
  hit(a,-2.84,9.43)
  assert.ok((a.craters.heightAt(truck.p.x,truck.p.z)??0)>-.1&&axleLost(a.craters,truck))
  grid.update(a.active,null,[],[],[truck],null,a.craters)
  assert.ok(a.active.has(truck)&&truck.body.isDynamic())
})

test('An approaching unit stages before a sudden crater and new dispatches plan clear of it',t=>{
  const a=site(t),u={...buildUnit('patrol'),military:true,hp:75}
  assert.ok(approach(a,u,vec(3,0,96),1))
  const p=u.p.clone().addScaledVector(FORWARD.clone().applyQuaternion(u.q),29)
  const hole=hit(a,p.x,p.z)
  for(let i=0;i<430&&!u.stopped;i++){
    a.time+=dt
    driveUnit(a,u,dt)
    assert.ok(Math.hypot(u.p.x-p.x,u.p.z-p.z)>hole.radius+u.s.x*.5)
  }
  assert.ok(u.stopped&&u.route.travel<20)
  for(let i=0;i<7;i++)hit(a,p.x,p.z)
  const large=a.craters.list[0],backup={...buildUnit('patrol'),military:true,hp:75}
  assert.ok(approach(a,backup,p,2))
  const goal=backup.route.goal
  assert.ok(Math.hypot(goal.x-p.x,goal.z-p.z)>large.radius+backup.s.x*.5)
})

test('Ground responders drop into a new excavation under their own weight without losing hull momentum',t=>{
  const a=site(t)
  const response=a.response=new Response(a,{eye:vec(2,4,0),vanished:false})
  const u=response.deploy('patrol',vec(3,0,96))
  const height=u.p.y,speed=u.speed
  hit(a,u.p.x,u.p.z)
  response.step(dt)
  assert.ok(u.dislodged&&u.body.isDynamic()&&a.active.has(u)&&!u.route)
  assert.ok(Math.abs(u.body.linvel().x-u.v.x)<.001&&Math.abs(u.v.length()-speed)<.02)
  for(let i=0;i<24;i++){
    a.physics.step()
    a.physics.read(u)
    a.time+=dt
    response.step(dt)
  }
  assert.ok(u.p.y<height-.4&&u.hp>0)
})

test('Crater growth closes sidewalk links, moves crew stations and gives pedestrians room to skirt the lip',t=>{
  const a=site(t),c=crowd(a)
  const origin=vec()
  const start=c.nodes[0],end=start.links[0]
  const p=start.p.clone().lerp(end.p,.5)
  const unit={kind:'patrol',p:p.clone().add(vec(20,1,0)),hp:75}
  a.response={units:[unit],hidden:true}
  const officer=c.add(p.clone().add(vec(0,0,14)),'patrol',unit)
  officer.station=p.clone()
  hit(a,p.x,p.z)
  c.updatePiles()
  assert.ok(!start.open.includes(end)&&!end.open.includes(start)&&!c.buried(officer.station))
  const bowl=hit(a,0,0)
  const w=c.add(vec(-17,.02,0))
  w.exit=vec(17,.02,0)
  w.pace=2.5
  let lateral=0
  for(let i=0;i<1400&&w.exit;i++){
    c.step(dt,origin)
    lateral=Math.max(lateral,Math.abs(w.p.z))
    assert.ok(Math.hypot(w.p.x,w.p.z)>=bowl.radius)
  }
  assert.ok(w.p.x>16&&lateral>bowl.radius)
})

test('People over a disappearing street fall to the local triangles, including settled bodies on a second strike',t=>{
  const a=site(t),c=crowd(a),origin=vec()
  const person=c.add(vec(0,.02,0)),still=c.add(vec(1.4,.02,.4))
  c.kill(still,vec(1,0,0),0)
  still.settled=true
  hit(a,0,0)
  c.step(dt,origin)
  assert.ok(person.airborne&&still.airborne&&!still.settled&&person.p.y> -1)
  for(let i=0;i<68;i++)c.step(dt,origin)
  for(const w of [person,still]){
    assert.ok(!w.airborne&&w.p.y< -2.5)
    assert.ok(Math.abs(w.p.y-a.craters.heightAt(w.p.x,w.p.z))<.025)
  }
  const last=still.p.y
  person.face.set(0,0,1)
  person.phase=Math.PI
  person.speed=1.35
  person.recover=0
  captureWalk(person,dt)
  const pose=displayWalk(person,{},dt,0,a.craters)
  const planted=pose.feet[0]
  assert.ok(pose.p.y< -2.5)
  assert.ok(Math.abs(pose.p.y+planted.height*person.style.size-a.craters.heightAt(planted.x,planted.z))<.003)
  hit(a,0,0)
  c.step(dt,origin)
  assert.ok(still.airborne&&!still.settled)
  for(let i=0;i<65;i++)c.step(dt,origin)
  assert.ok(still.p.y<last-.5&&!still.airborne)
})
