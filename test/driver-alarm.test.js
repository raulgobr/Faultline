import test from 'node:test'
import assert from 'node:assert/strict'
import {Arena} from '../src/game/arena.js'
import {Physics} from '../src/game/physics.js'
import {Crowd} from '../src/game/crowd.js'
import {MAT as M,PITCH,SIDE,rot,vec} from '../src/game/common.js'
import {TrafficGrid,traffic} from '../src/game/traffic.js'
import {district} from '../src/game/district.js'
import {styleOf} from '../src/game/automotive-parts.js'
import {openDoor} from '../src/game/car-door.js'
import {advanceDrill,backOff,canTurnBack,pullOver,roomToBack,turnBack} from '../src/game/car-drills.js'
import {DriverAlarm} from '../src/game/driver-alarm.js'

const dt=1/60,up=vec(0,1,0)
function sedan(z,sign=1,extra={}){
  return {p:vec(-1.82*sign,.845,z),q:rot(0,sign>0?Math.PI:0),s:vec(2,1.62,4.56),axis:0,sign,street:SIDE,
    serial:1,speed:10,velocity:0,accel:0,sway:0,lean:0,kind:'car',vehicle:true,parked:true,...extra}
}
function streetWith(...cars){
  const grid=new TrafficGrid()
  grid.update([],null,[],[],cars,null)
  return grid
}
// Corners of the body, measured across the street from its centre line.
function edges(car){
  const out=[]
  for(const x of [-1,1])for(const z of [-2.28,2.28])out.push(vec(x,0,z).applyQuaternion(car.q).add(car.p).x)
  return out
}

test('A three-point turn follows drivable arcs between the parked rows into the opposite lane',()=>{
  for(const sway of [0,.8]){
    const car=sedan(28,1,{sway}),grid=streetWith(car)
    car.p.x-=sway
    assert.ok(canTurnBack(car,grid))
    const drill=turnBack(car)
    let ticks=0,reach=0,backed=0
    for(let done=false;!done;ticks++){
      const p=car.p.clone(),q=car.q.clone()
      done=advanceDrill(car,drill,dt,grid)
      const moved=Math.hypot(car.p.x-p.x,car.p.z-p.z)
      assert.ok(moved<=Math.abs(car.velocity)*dt+.004&&Math.abs(car.velocity)<3)
      assert.ok(q.angleTo(car.q)<=moved/4.2+.004,'no axle turns tighter than this')
      reach=Math.max(reach,...edges(car).map(Math.abs))
      if(car.velocity<0)backed+=moved
      assert.ok(ticks<900)
    }
    assert.ok(reach<4.45,`corner ${reach} m from the centre line`)
    assert.ok(backed>1.5&&ticks>200)
    assert.ok(car.sign===-1&&!car.turn&&Math.abs(car.p.x-1.82)<1e-6)
    assert.ok(car.q.angleTo(rot(0,0))<1e-6)
  }
})

test('A crater that reroutes traffic does not interrupt a three-point turn',()=>{
  const car=sedan(28,1,{planned:56}),grid=streetWith(car),drill=turnBack(car)
  for(let i=0;i<900&&car.sign>0;i++){
    if(i%40===20)grid.reroute([car],null)
    advanceDrill(car,drill,dt,grid)
  }
  assert.ok(car.sign===-1&&car.planned===null)
})

test('A driver turns only with both lanes clear and waits in the turn for a pedestrian',()=>{
  const car=sedan(28)
  assert.ok(!canTurnBack(car,streetWith(car,sedan(35))),'no room behind a queue')
  assert.ok(!canTurnBack(car,streetWith(car,sedan(26,-1))),'the opposite lane is taken')
  assert.ok(!canTurnBack(car,streetWith(car,sedan(52,-1,{velocity:10}))),'an oncoming car cannot stop')
  assert.ok(canTurnBack(car,streetWith(car,sedan(52,-1))),'it can when it stands')
  const junction=sedan(5)
  assert.ok(!canTurnBack(junction,streetWith(junction)))
  const truck=sedan(28,1,{kind:'tanker'})
  assert.ok(!canTurnBack(truck,streetWith(truck)))
  const grid=streetWith(car),drill=turnBack(car)
  const walker={p:vec(2.2,.2,33),v:vec(),cells:[]}
  grid.hitBins=new Map()
  for(let x=-1;x<=1;x++)for(let z=1;z<=3;z++)grid.hitBins.set(x*128+z,new Set([walker]))
  for(let i=0;i<300;i++)advanceDrill(car,drill,dt,grid)
  assert.ok(drill.step===0&&Math.abs(car.velocity)<.01,'the walker stands in the way')
  walker.p.set(9,.2,33)
  for(let i=0;i<700&&car.sign>0;i++)advanceDrill(car,drill,dt,grid)
  assert.ok(car.sign===-1)
})

test('Backing off stops short of the next car and of the crosswalk',()=>{
  const car=sedan(34),behind=sedan(25)
  let grid=streetWith(car,behind)
  const room=roomToBack(car,grid)
  assert.ok(room>3&&room<3.5)
  const drill=backOff(car,9)
  for(let i=0;i<400&&!advanceDrill(car,drill,dt,grid);i++){
    car.along=car.p.z
    assert.ok(car.velocity<=0&&car.velocity> -2.6)
  }
  assert.ok(car.p.z-behind.p.z>5.5&&car.p.z<31.5&&car.velocity===0)
  const alone=sedan(16)
  grid=streetWith(alone)
  assert.ok(roomToBack(alone,grid)<2.2)
})

test('A driver pulls toward the kerb without a jump and straightens out while driving on',()=>{
  const car=sedan(20,1,{velocity:9})
  let least=0
  for(let i=0;i<90;i++){
    const x=car.p.x
    car.velocity=Math.max(0,car.velocity-6*dt)
    pullOver(car,.8,dt)
    assert.ok(Math.abs(car.p.x-x)<=car.velocity*dt*.21)
    least=Math.min(least,car.p.x)
  }
  assert.ok(least< -2.45&&least> -2.75)
  car.velocity=6
  for(let i=0;i<240;i++)pullOver(car,0,dt)
  assert.ok(Math.abs(car.p.x+1.82)<1e-6&&car.sway===0&&car.lean===0&&car.q.angleTo(rot(0,Math.PI))<1e-6)
})

test('Every body gets a door that fits it, and a van keeps its weight',()=>{
  const seen=new Set()
  for(const car of traffic(district())){
    if(seen.has(car.kind)||car.kind==='tanker')continue
    seen.add(car.kind)
    const n=car.bodyParts.length,half=styleOf(car.kind).caster.s.x*.5
    openDoor(car,-1)
    const door=car.bodyParts.slice(n),shut=door[0]
    assert.ok(car.door===-1&&door.length>5&&door.every(a=>car.full.includes(a)))
    // The opening lies flat on the driver's side, the leaf stands clear of it.
    assert.ok(shut.p.x<-.8&&-shut.p.x<half+.03,`${car.kind} opening at ${shut.p.x}`)
    assert.ok(door[1].p.x<shut.p.x-.2)
    for(const a of door)assert.ok(a.p.y+car.s.y*.5>.2&&a.p.y<car.s.y*.5)
    assert.ok(car.kind!=='van'||car.mass>2)
  }
  assert.ok(seen.size===5)
})

test('The driver of a tanker gets out too, although its door is not drawn open',()=>{
  const tanker=traffic(district()).find(c=>c.kind==='tanker'),{bodyParts,full}=tanker
  openDoor(tanker,1)
  assert.ok(tanker.door===1&&tanker.bodyParts===bodyParts&&tanker.full===full)
})

test('A shut area holds cars at its edge and only leaves the way out open',()=>{
  const alarm=new DriverAlarm({time:0,cars:[]})
  alarm.shut(vec(28,0,28),44,60)
  const zone=alarm.zones[0]
  zone.r=zone.full
  // Along x = 0 the area starts 34 m short of the block centre.
  const room=alarm.room(sedan(-40),-40)
  assert.ok(room>10&&room<30)
  assert.equal(alarm.room(sedan(40,-1),-40+80),Infinity)
  assert.equal(alarm.room(sedan(80),80),Infinity,'leaving it behind')
  assert.ok(alarm.closed(0,0,-PITCH*0,PITCH),'the street beside the site')
  assert.ok(!alarm.closed(0,0,0,-PITCH),'the way out')
  assert.ok(!alarm.closed(0,-PITCH*2,0,PITCH))
  alarm.shut(vec(32,0,30),40,60)
  assert.equal(alarm.zones.length,1,'one site is one area')
})

function overlap(a,b){
  const dx=b.p.x-a.p.x,dz=b.p.z-a.p.z
  if(dx*dx+dz*dz>100||Math.abs(a.p.y-b.p.y)>2)return false
  const face=c=>[-2*(c.q.x*c.q.z+c.q.y*c.q.w),2*(c.q.x*c.q.x+c.q.y*c.q.y)-1],sides=[face(a),face(b)]
  for(const [fx,fz] of sides)for(const [x,z] of [[fx,fz],[-fz,fx]]){
    let r=0
    for(const [i,c] of [a,b].entries())r+=Math.abs(sides[i][0]*x+sides[i][1]*z)*c.s.z*.5+Math.abs(sides[i][0]*z-sides[i][1]*x)*c.s.x*.5
    if(Math.abs(dx*x+dz*z)>=r-.02)return false
  }
  return true
}

// Open defect: with the new bodies one pair leaves the junction in the same
// lane, 2.6 m inside each other for 8 s.
test('After a collapse drivers brake, turn round or run, and the streets around it empty',{todo:'two cars leave a junction inside each other'},async()=>{
  await Physics.ready()
  const horns=[],a=new Arena('free',(kind,p,s,dir,obj)=>{
    if(kind==='horn')horns.push(obj)
    a.crowd?.event(kind,p,s,dir,obj)
  })
  const crowd=a.crowd=new Crowd(a),site=vec(28,0,28),eye=vec(3,1.7,70)
  const step=()=>{a.step(dt,{origin:eye,dir:up});crowd.step(dt,eye)}
  for(let i=0;i<30;i++)step()
  const cars=a.cars.filter(c=>c.speed),near=()=>cars.filter(c=>c.p.distanceTo(site)<62)
  const before=near().length,at=cars.map(c=>c.p.clone())
  a.emit('collapse',vec(28,60,28),10)
  const drills=new Set(),lamps=new Set()
  let braking=0,fleeing=0,late=0
  for(let i=0;i<60*30;i++){
    if(i===150)a.emit('impact',vec(28,1,28),18,up)
    step()
    for(let k=0;k<cars.length;k++){
      const c=cars[k],moved=Math.hypot(c.p.x-at[k].x,c.p.z-at[k].z)
      at[k].copy(c.p)
      if(moved>Math.abs(c.velocity)*dt+.03)late++
      if(c.nerve?.drill)drills.add(c.nerve.drill.kind)
      if(c.nerve?.mode==='brake')braking++
      if(c.nerve?.mode==='flee')fleeing++
      if(c.nerve?.mode==='wait')lamps.add(c.lights.find(l=>l.mat===M.GLOW).color)
    }
    if(i%40===0){
      const some=near()
      for(let n=0;n<some.length;n++)for(let m=n+1;m<some.length;m++)assert.ok(!overlap(some[n],some[m]))
    }
  }
  assert.equal(late,0,'every car moves by its own speed')
  assert.ok(cars.every(c=>!c.active),'nobody is hit without a cause')
  assert.ok(braking>0&&fleeing>0&&drills.has('turn')&&drills.has('back'))
  assert.ok(horns.length>3&&lamps.size>=2)
  const after=near(),moving=after.filter(c=>Math.abs(c.velocity)>.5)
  assert.ok(after.length<before*.7,`${after.length} of ${before} cars are still there`)
  assert.ok(moving.length<=2)
  // A few drivers left their cars for good.
  const empty=cars.filter(c=>c.abandoned)
  assert.ok(empty.length>0&&empty.length===a.alarm.gone,`${empty.length} empty cars`)
  for(const c of empty){
    assert.ok(!c.occupied&&c.driver.state==='escaped'&&c.velocity===0&&Math.abs(c.door)===1)
    assert.ok(c.full.length>c.trimParts.length-1&&!c.cabin?.some(p=>p.rider))
    assert.ok(c.p.distanceTo(site)<80)
  }
  // A standing car that something strikes is an ordinary wreck from then on.
  const standing=cars.find(c=>c.nerve&&!c.nerve.drill)
  a.activate(standing)
  step()
  assert.ok(standing.active&&!standing.nerve&&!a.alarm.nervous.includes(standing))
  // The area opens again. Nobody goes on waiting without a reason.
  for(const zone of a.alarm.zones)zone.until=a.time
  const held=cars.filter(c=>c.nerve&&!c.abandoned&&!c.active)
  for(let i=0;i<60*9;i++)step()
  assert.equal(a.alarm.zones.length,0)
  const idle=held.filter(c=>c.nerve?.mode==='wait'&&!c.nerve.drill&&!c.velocity)
  assert.ok(idle.every(c=>a.alarm.stuck(c,a.trafficGrid)))
  a.physics.dispose()
})
