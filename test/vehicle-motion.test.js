import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Arena} from '../src/game/arena.js'
import {MAT,PITCH,SIDE,UP,rot,vec} from '../src/game/common.js'
import {Physics,stepSize as dt} from '../src/game/physics.js'
import {traffic,TrafficGrid,drive,crumple,crashSeverity,updateCar,signalPhase} from '../src/game/traffic.js'
import {tileKey} from '../src/game/crowd-grid.js'

await Physics.ready()
const samples=traffic().filter(a=>a.speed)
function vehicle(kind='car',z=0){
  const [car]=samples.splice(samples.findIndex(a=>a.kind===kind),1)
  car.p.set(-1.82,car.s.y*.5+.025,z)
  car.q=rot(0,Math.PI)
  car.axis=0
  car.sign=1
  car.street=SIDE
  car.velocity=car.speed=10
  car.body={setNextKinematicTranslation(){},setNextKinematicRotation(){}}
  car.peers=[car]
  return car
}
function world(t){
  const physics=new Physics()
  t.after(()=>physics.dispose())
  return physics
}

test('R015 ordinary traffic stops short of an occupied crossing and gently restarts',()=>{
  const c=vehicle(),grid=new TrafficGrid()
  const person={p:vec(-1.82,.02,18),v:vec()}
  const bins=new Map([[tileKey(-1,1),[person]]])
  assert.equal(signalPhase(0,0),0)
  assert.equal(signalPhase(11,1),0)
  for(let i=0;i<220;i++){
    grid.update([],null,[],[],[c],bins)
    const prior=c.velocity
    assert.ok(!drive(c,dt,i*dt,[],grid))
    assert.ok(prior-c.velocity<=8.81*dt)
  }
  const gap=person.p.z-c.p.z-c.s.z*.5
  assert.ok(c.velocity<.02&&gap>1.5&&gap<2.3)
  person.p.x=1.75
  for(let i=220;i<320;i++){
    const prior=c.velocity
    drive(c,dt,i*dt,[],grid)
    assert.ok(c.velocity-prior<=3.11*dt)
  }
  assert.ok(c.velocity>4.5)
})

test('R015 a pedestrian stepping into the lane gets priority, but airborne and off-lane actors do not',()=>{
  const c=vehicle(),grid=new TrafficGrid()
  const person={p:vec(-4.75,.02,11),v:vec(2.15,0,0)}
  grid.update([],null,[],[],[c],new Map([[tileKey(-1,0),[person]]]))
  drive(c,dt,0,[],grid)
  assert.ok(c.accel<0)
  person.airborne=true
  drive(c,dt,dt,[],grid)
  assert.ok(c.accel>0)
  person.airborne=false
  person.v.x=-2.15
  drive(c,dt,dt*2,[],grid)
  assert.ok(c.accel>=0)
})

test('R016 a following sedan respects tanker braking and retains velocity at unavoidable contact',t=>{
  const ph=world(t),lead=vehicle('tanker',23),car=vehicle()
  car.velocity=11
  lead.peers=car.peers=[car,lead]
  for(let i=0;i<360;i++){
    lead.velocity=Math.max(0,lead.velocity-dt*6.7)
    lead.p.z+=lead.velocity*dt
    const before=car.velocity,z=car.p.z
    assert.ok(!drive(car,dt,i*dt))
    assert.ok(before-car.velocity<=dt*8.81)
    assert.ok(Math.abs(car.p.z-z-car.velocity*dt)<1e-6)
  }
  const half=(lead.s.z+car.s.z)*.5
  assert.ok(car.velocity<.15&&lead.p.z-car.p.z-half>1.35,`speed ${car.velocity}, gap ${lead.p.z-car.p.z-half}`)
  car.velocity=13
  lead.p.z=car.p.z+half+.16
  for(const a of [lead,car])ph.attach(a,true)
  assert.ok(drive(car,dt,4)&&car.queueContact===lead)
  ph.awaken(lead)
  ph.awaken(car)
  assert.ok(car.body.linvel().z>12.75)
  for(let i=0;i<9;i++)ph.step()
  assert.ok(lead.body.linvel().z>.25&&car.body.linvel().z<9)
})

test('R017 sustained axle loads give tires grip on asphalt, a pavement and a terrace, never in midair',t=>{
  const ph=world(t),cars=[]
  for(const [x,height] of [[-16,0],[-5,.22],[6,1.67],[17,0]]){
    const c=vehicle()
    c.p.set(x,c.s.y*.5+height+.021,0)
    if(height===.22)ph.solid(vec(x,height/2,0),vec(8,height,12),{kind:'ground'})
    if(height>1)ph.terrace({kind:'ruin'},{p:vec(x,height/2,0),s:vec(8,height,12)})
    if(x===17)c.p.y=25
    ph.attach(c)
    c.active=true
    cars.push(c)
  }
  for(let i=0;i<32;i++)ph.step()
  for(const car of cars){
    ph.read(car)
    car.body.setLinvel(vec(3.2,0,.5),true)
    const support=ph.wheelSupport(car)
    updateCar(car,car.p,dt,ph)
    const v=car.body.linvel()
    if(car.p.x>12){
      assert.ok(!support&&Math.abs(v.x-3.2)<1e-4)
    }else{
      assert.ok(support?.load>0&&support.normal.y>.98)
      assert.ok(v.x<3.16&&Math.abs(v.y)<.001,`side ${v.x}, y ${v.y}, height ${car.p.y}, load ${support.load}`)
      assert.ok(Math.abs(car.velocity-.5)<.01)
    }
  }
})

test('R017 a banked support plane redirects tire force without a vertical launch',t=>{
  const ph=world(t),car=vehicle(),bank=rot(0,0,.19)
  const up=UP.clone().applyQuaternion(bank),side=vec(1,0,0).applyQuaternion(bank)
  ph.solid(vec(0,1.5,0),vec(10,.5,12),{kind:'ground'},bank)
  car.p.set(0,1.5,0).addScaledVector(up,.25+car.s.y*.5+.025)
  car.q=bank.clone()
  ph.attach(car)
  car.active=true
  for(let i=0;i<32;i++)ph.step()
  ph.read(car)
  const support=ph.wheelSupport(car)
  assert.ok(support&&support.normal.dot(up)>.999)
  const before=side.clone().multiplyScalar(3)
  car.body.setLinvel(before,true)
  updateCar(car,car.p,dt,ph)
  const delta=vec().copy(car.body.linvel()).sub(before)
  assert.ok(delta.dot(side)<-.02&&Math.abs(delta.dot(up))<1e-4)
})

test('R018 an offset post hit preserves the far rail, headlamp and bumper corner',()=>{
  function crash(x){
    const c=vehicle()
    c.q.identity()
    const lamps=c.bodyParts.filter(a=>a.mat===MAT.GLOW&&a.p.z< -1.8)
      .sort((a,b)=>a.p.x-b.p.x)
    const lip=c.full.find(a=>a.loose&&!a.hood&&a.p.z<0)
    crumple(c,c.p.clone().add(vec(x,-.1,-2.23)),vec(0,0,1),.43)
    const point=d=>vec(d*lip.s.x/2,0,0).applyQuaternion(lip.q).add(lip.p).z
    const shell=c.full.find(a=>a.coachwork)
    const code=Math.fround(shell.param)
    assert.equal(code>>>12,32+64*32)
    return {lamp:lamps[0].p.z-lamps[1].p.z,lip:point(-1)-point(1),rail:c.hulls[1].s.z-c.hulls[0].s.z,
      bend:((code&63)-((code>>>6)&63))/32}
  }
  const center=crash(0),corner=crash(-.86)
  for(const k of ['lamp','lip','rail']){
    assert.ok(Math.abs(center[k])<.001,k)
    assert.ok(corner[k]>.19,k)
  }
})

test('R019 a thrown sedan retains fuel after clipping a bin but ignites against masonry at equal speed',t=>{
  const physics=world(t)
  const a=Object.assign(Object.create(Arena.prototype),{physics,active:new Set(),time:1,emit(){},award(){},range(){return .1}})
  const bin={kind:'bin',s:vec(.78,.97,.78),q:rot(),p:vec(0,.48,-2.65)}
  physics.mount(bin)
  function impact(other,x){
    const c=vehicle()
    c.p.x=x
    c.q.identity()
    physics.attach(c)
    c.active=true
    c.thrown=3
    c.beforeW=vec()
    c.beforeV=vec(0,0,-39)
    a.resolve(c,other,{point:vec(x,.65,-2.22),normal:vec(0,0,1)})
    return c
  }
  const glancing=impact(bin,0),headOn=impact({kind:'ground'},12)
  assert.ok(glancing.damage<headOn.damage&&!glancing.fuse&&!glancing.thrown)
  assert.ok(bin.active&&Number.isFinite(headOn.fuse))
  const fuel=glancing.p.clone().add(vec(.87,-.23,1.04))
  const front=glancing.p.clone().add(vec(0,0,-2.2))
  assert.ok(crashSeverity(glancing,fuel,10,74)>crashSeverity(glancing,front,10,74))
})

test('R046 a waterfront taxi and an interior driver turn continuously onto legal connected lanes',()=>{
  for(const [start,serial] of [[197,3],[25,5]]){
    const c=vehicle('cab'),grid=new TrafficGrid()
    c.serial=serial
    c.p.set(start,c.p.y,1.82)
    c.axis=1
    c.street=SIDE*3+1
    c.q=rot(0,-Math.PI/2)
    let turning=0,steered=false
    for(let i=0;i<540&&c.axis===1;i++){
      const prev=c.p.clone(),q=c.q.clone()
      grid.update([],null,[],[],[c])
      assert.ok(!drive(c,dt,11+i*dt,[],grid))
      updateCar(c,c.p,dt)
      const [left,right]=c.steering
      if(c.turn?.travel&&Math.abs(left.angle-right.angle)>.02){
        steered=true
        assert.ok(c.turn.left?left.angle>right.angle&&right.angle>0:right.angle<left.angle&&left.angle<0)
      }
      assert.ok(c.p.distanceTo(prev)<.18&&c.q.angleTo(q)<.05)
      if(c.turn?.travel)turning++
    }
    assert.ok(steered&&turning>50&&c.axis===0)
    assert.ok(Math.abs(c.p.x+c.sign*1.82-(start>100?4:1)*PITCH)<1e-5)
    assert.equal(c.street,SIDE+(start>100?4:1))
  }
})

test('R046 drivers wait for a blocked outgoing lane and elevated rubble never occupies a street',()=>{
  const c=vehicle('cab'),grid=new TrafficGrid()
  c.serial=3
  c.p.set(197,c.p.y,1.82)
  c.axis=1
  c.street=SIDE*3+1
  c.q=rot(0,-Math.PI/2)
  const pile={p:vec(225.82,0,-13),s:vec(3,1.62,5)}
  for(let i=0;i<180;i++){
    grid.update([],null,[],[pile],[c])
    assert.ok(!drive(c,dt,11+i*dt,grid.streets[c.street],grid))
  }
  assert.ok(!c.turn.committed&&c.p.x<211&&c.velocity<.1)
  pile.elevated=true
  for(let i=180;i<530&&c.axis===1;i++){
    grid.update([],null,[],[pile],[c])
    assert.ok(!grid.streets.some(s=>s.length))
    assert.ok(!drive(c,dt,11+i*dt,grid.streets[c.street],grid))
  }
  assert.ok(c.axis===0&&c.sign<0)
})

test('R015 and R046 a turning taxi waits for a walker outside the initial tangent of the turn',()=>{
  const c=vehicle('cab'),grid=new TrafficGrid()
  c.serial=5
  c.p.set(25,c.p.y,1.82)
  c.axis=1
  c.street=SIDE*3+1
  c.q=rot(0,-Math.PI/2)
  const walker={p:vec(PITCH-1.82,.02,9.42),v:vec()}
  const bins=new Map([[tileKey(4,0),[walker]]])
  for(let i=0;i<420;i++){
    grid.update([],null,[],[],[c],bins)
    drive(c,dt,11+i*dt,[],grid)
    assert.ok(c.p.distanceTo(walker.p)>3.7)
  }
  assert.ok(c.turn?.travel&&c.velocity<.1)
  bins.clear()
  for(let i=420;i<550;i++)drive(c,dt,11+i*dt,[],grid)
  assert.ok(c.axis===0&&c.velocity>3)
})

test('R047 rear damage preserves the driver through surviving glazing until a local crush obscures it',()=>{
  const c=vehicle()
  c.q.identity()
  const windshield=c.full.find(a=>a.cabin)
  const head=c.cabin.find(a=>a.shape==='face')
  const start=head.p.clone()
  for(let i=0;i<2;i++)crumple(c,c.p.clone().add(vec(.62,-.3,2.24)),vec(0,0,-1),.21)
  assert.ok(c.damage>.38&&!c.cabinObscured&&windshield.mat===MAT.GLASS)
  assert.ok(head.p.distanceTo(start)<.03&&windshield.cabin===head.cabin)
  crumple(c,c.p.clone().add(vec(0,.72,.15)),UP,.56)
  assert.ok(c.cabinObscured&&windshield.mat===MAT.PLAIN)
})

test('R046 front spokes stay on the steered axle through release and longitudinal crumpling',t=>{
  const ph=world(t),car=vehicle()
  ph.attach(car,true)
  car.turn={travel:3,radius:7,left:true}
  for(let i=0;i<20;i++)updateCar(car,car.p,dt,ph)
  const wheel=car.steering[0],tyre=wheel.parts[0]
  const spoke=wheel.parts.find(a=>a.spoke)
  assert.ok(wheel.angle>.25)
  const axle=UP.clone().applyQuaternion(tyre.q)
  const aligned=()=>Math.abs(vec(1).applyQuaternion(spoke.q).dot(axle))>.9999
  assert.ok(aligned())
  ph.awaken(car)
  updateCar(car,car.p,dt,ph)
  assert.ok(aligned())
  crumple(car,car.p.clone().add(vec(.87,-.1,2.18)),vec(0,0,-1),.29)
  const prior=spoke.q.clone()
  updateCar(car,car.p,dt,ph)
  assert.ok(aligned()&&prior.angleTo(spoke.q)>.1)
})
