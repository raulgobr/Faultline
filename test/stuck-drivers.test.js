import test from 'node:test'
import assert from 'node:assert/strict'
import {MAT as M,PITCH,SIDE,rot,vec} from '../src/game/common.js'
import {TrafficGrid,drive,light,traffic} from '../src/game/traffic.js'
import {tileKey} from '../src/game/crowd-grid.js'
import {district} from '../src/game/district.js'
import {advanceDrill,canRetreat,retreat,turnBack} from '../src/game/car-drills.js'
import {takeSeat} from '../src/game/drivers.js'
import {Score} from '../src/game/score.js'
import {openDoor} from '../src/game/car-door.js'
import {DriverAlarm} from '../src/game/driver-alarm.js'
import {arcRoom} from '../src/game/obstacles.js'

const dt=1/60,line=PITCH-11.35
function sedan(z,sign=1,extra={}){
  return {p:vec(-1.82*sign,.845,z),q:rot(0,sign>0?Math.PI:0),s:vec(2,1.62,4.56),axis:0,sign,street:SIDE,
    serial:1,speed:10,velocity:0,accel:0,sway:0,lean:0,denied:0,refused:0,panicUntil:0,impactStopUntil:0,
    obstacle:Infinity,abandoned:false,tries:0,triedAt:0,kind:'car',vehicle:true,parked:true,...extra}
}
const debris=(x,z,rx=.5,rz=.5)=>({p:vec(x,.3,z),rx,rz,bottom:0,resting:true})
function streetWith(cars,...hazards){
  const grid=new TrafficGrid()
  grid.update([],null,[],[],cars,null)
  for(const h of hazards)grid.push(h)
  return grid
}
// An alarm in an empty city, with a few drivers of our own.
function alarmFor(cars,grid,extra={}){
  const arena={time:100,cars,trafficGrid:grid,viewer:null,emit(){},craters:null,...extra}
  const alarm=arena.alarm=new DriverAlarm(arena)
  if(grid)grid.alarm=alarm
  for(const car of cars)car.body={}
  return alarm
}
// Runs a turn and lets something come to rest behind or ahead of the car.
function blockedTurn(after,ahead,seconds=60){
  const car=sedan(28),grid=streetWith([car]),drill=turnBack(car)
  let done=false,ticks=0
  for(;ticks<after;ticks++)done=advanceDrill(car,drill,dt,grid)
  const yaw=drill.yaw+drill.angle,dir=ahead?1:-1
  grid.push(debris(car.p.x-Math.sin(yaw)*3*dir,car.p.z-Math.cos(yaw)*3*dir))
  for(;ticks<seconds*60&&!done;ticks++){
    const p=car.p.clone()
    done=advanceDrill(car,drill,dt,grid)
    assert.ok(car.p.distanceTo(p)<=Math.abs(car.velocity)*dt+.004)
  }
  return {car,drill,done,seconds:ticks/60}
}

test('A driver whose turn gets blocked goes back to the old lane',()=>{
  // Halfway through the first arc a block of concrete lands ahead.
  const {car,drill,done,seconds}=blockedTurn(75,true)
  assert.ok(done&&drill.undo&&!drill.wedged&&seconds<25,`${seconds} s`)
  assert.ok(car.sign===1&&!car.turn&&Math.abs(car.p.x+1.82)<1e-6&&Math.abs(car.p.z-28)<1e-6)
  assert.ok(car.q.angleTo(rot(0,Math.PI))<1e-6)
})

test('A driver who is blocked on both sides leaves one lane open',()=>{
  // Across the road with debris right behind: neither back nor on.
  const {car,drill,done,seconds}=blockedTurn(200,false)
  assert.ok(done&&drill.wedged&&seconds<30,`${seconds} s`)
  const alarm=alarmFor([car],null)
  car.nerve={mode:'wait',drill,turnAt:0,leaveAt:0,lamps:[]}
  alarm.finish(car,car.nerve)
  const {box}=car.nerve
  assert.ok(car.abandoned&&car.velocity===0&&car.sign===-1)
  // The lane it came from is free over the width of another car.
  assert.ok(box.p.x-box.rx> -.65&&box.p.x+box.rx<4.45)
  const next=sedan(12,1,{serial:2,velocity:7}),grid=new TrafficGrid()
  for(let i=0;i<60*9;i++){
    grid.update([],null,[],[],[car,next],null)
    grid.push(box)
    assert.ok(!drive(next,dt,i*dt,grid.streets[SIDE],grid))
  }
  assert.ok(next.p.z>40,`the next car stands at ${next.p.z}`)
})

test('A car that stood across the road is only put back on an empty piece of road, out of sight',()=>{
  const {car,drill}=blockedTurn(200,false),home=vec(-1.82,.845,28)
  let hidden=()=>true
  const next=sedan(30,1,{serial:2,bodyParts:[]}),grid=new TrafficGrid()
  // The ray ends short of the car's place now or of the one where it began.
  const physics={ray:(from,dir,far)=>hidden(from.clone().addScaledVector(dir,far+3))?{obj:{kind:'tower'}}:null}
  const viewer=vec(30,2,28),player={eye:viewer,dir:vec(-1,0,0),velocity:vec()}
  const alarm=alarmFor([car,next],grid,{viewer,physics,response:{player,units:[]}})
  car.nerve=alarm.unsettle(car,0,60)
  Object.assign(car.nerve,{mode:'wait',drill})
  car.bodyParts=[]
  alarm.finish(car,car.nerve)
  const attempt=(bins=null,player=null)=>{
    grid.update([],null,[],[],[car,next],bins)
    grid.player=player
    Object.assign(car.nerve,{fetchAt:0})
    for(let i=0;i<32;i++)alarm.step(dt)
    return !car.abandoned
  }
  assert.ok(!attempt(),'another car stands there')
  next.p.z=80
  assert.ok(!attempt(new Map([[tileKey(-1,2),new Set([{p:vec(-2,.2,29),v:vec()}])]])),'somebody walks there')
  assert.ok(!attempt(null,{eye:vec(-1,1.7,30),velocity:vec()}),'the player stands there')
  hidden=at=>at.distanceTo(home)>4
  assert.ok(!attempt(),'the empty place is in sight')
  hidden=()=>true
  // A driver in the middle of a turn across that place holds its box.
  Object.assign(next.p,{x:1.82,z:31})
  Object.assign(next,{sign:-1,q:rot(0,0)})
  const other=turnBack(next)
  for(let i=0;i<95;i++)advanceDrill(next,other,dt,streetWith([next]))
  Object.assign(alarm.unsettle(next,0,60),{mode:'wait',drill:other})
  assert.ok(!attempt(),'another driver turns there')
  next.nerve.drill=null
  next.p.set(1.82,.845,90)
  assert.ok(attempt()&&car.sign===1&&!car.turn&&car.p.distanceTo(home)<1e-6)
})

test('Nobody is brought to safety twice in the same car',()=>{
  const score=new Score(),driver={driverId:7,skin:1,coat:2,state:'escaped',evacuating:{x:0}}
  const car={driver,occupied:false}
  score.evacuate(driver)
  takeSeat(car,score)
  assert.ok(car.occupied&&car.driver!==driver&&car.driver.state==='seated')
  assert.ok(!score.evacuate(car.driver)&&score.evacuated===1)
  // Back in the car before reaching the sidewalk: only the next escape counts.
  const late={...driver,evacuating:{x:0}}
  car.driver=late
  takeSeat(car,score)
  assert.ok(late.evacuating===null&&score.evacuate(car.driver)&&score.evacuated===2)
})

test('A driver between two blocked ends gives up after a few moves',()=>{
  const car=sedan(28,1,{bodyParts:[]}),ends=[debris(0,44,4,1),debris(0,12,4,1)]
  const arena={time:100},grid=new TrafficGrid(),alarm=alarmFor([car],grid,arena)
  grid.alarm=alarm
  Object.assign(alarm.unsettle(car,0,60),{mode:'wait'})
  let moves=0,last=null,late=0
  for(let i=0;i<60*90;i++){
    alarm.arena.time+=dt
    grid.update([],null,[],[],[car],null)
    for(const h of ends)grid.push(h)
    alarm.step(dt)
    if(!(car.nerve&&alarm.act(car,dt)))drive(car,dt,alarm.arena.time,grid.streets[SIDE],grid)
    const drill=car.nerve?.drill??null
    if(drill&&drill!==last){
      moves++
      // The fourth and last attempt begins after 57 to 64 s.
      if(i>60*70)late++
    }
    last=drill
  }
  assert.ok(moves>0&&moves<=4&&late===0,`${moves} moves, ${late} in the last twenty seconds`)
  assert.ok(car.velocity===0&&car.nerve.mode==='wait','it waits with the hazard lights on')
})

test('An abandoned car behind a junction leaves the crossing street open',()=>{
  const at=z=>{
    const grid=streetWith([sedan(z,1,{abandoned:true})])
    return grid.inBox.some(Boolean)
  }
  assert.ok(at(PITCH)&&at(PITCH+4),'on the lanes of the other street')
  assert.ok(!at(PITCH+5.8)&&!at(PITCH-5.8),'clear of them')
  assert.ok(streetWith([sedan(PITCH+5.8,1,{velocity:3})]).inBox.some(Boolean),'on the way across')
})

test('A driver who drives on switches the hazard lights off again',()=>{
  const car=sedan(20,1,{velocity:5,bodyParts:[]}),grid=streetWith([car]),alarm=alarmFor([car],grid)
  alarm.unsettle(car,0,60).mode='wait'
  car.impactStopUntil=99.5
  assert.ok(!alarm.act(car,dt)&&car.nerve.mode==='wait')
  alarm.arena.time=101
  assert.ok(!alarm.act(car,dt)&&car.nerve.mode==='after')
  // Closing up behind a driver who is stuck is not driving on.
  const lead=sedan(32,1,{serial:2,nerve:{mode:'wait'}}),queue=streetWith([car,lead])
  car.velocity=1
  car.nerve.mode='wait'
  alarm.arena.trafficGrid=queue
  assert.ok(!alarm.act(car,dt)&&car.nerve.mode==='wait')
})

test('Lamps that broke while they flashed stay dark',()=>{
  const lamp=z=>({mat:M.GLOW,p:vec(.7,.1,z),color:0x112233})
  const car=sedan(20,1,{bodyParts:[lamp(2),lamp(-2)]}),alarm=alarmFor([car],streetWith([car]))
  alarm.unsettle(car,0,60).mode='wait'
  for(let i=0;i<60;i++){alarm.arena.time+=dt;alarm.blink(car,car.nerve)}
  Object.assign(car.bodyParts[0],{mat:M.PLAIN,color:0x0a0a0a})
  alarm.steady(car,car.nerve)
  assert.equal(car.bodyParts[0].color,0x0a0a0a)
  assert.equal(car.bodyParts[1].color,0x112233)
})

test('A turning driver looks along the arc and leaves a blocked corner again',()=>{
  let time=0
  while(light(time,0,0,PITCH)===2)time+=dt
  while(light(time,0,0,PITCH)!==2)time+=dt
  const start=()=>{
    for(let serial=1;serial<60;serial++){
      const car=sedan(line-3,1,{serial})
      drive(car,dt,time,[],streetWith([car]))
      if(car.turn&&!car.turn.left)return car
    }
  }
  // Straight ahead beyond the junction lies a heap. The turn passes it.
  const car=start(),heap=debris(-1.82,PITCH+9,3,3)
  assert.ok(arcRoom(car,car.turn,streetWith([car],heap),car.p.z-car.turn.enter,20)===Infinity)
  let grid,passed=0
  for(let i=0;i<60*7&&car.axis===0;i++,passed++){
    grid=streetWith([car],heap)
    assert.ok(!drive(car,dt,time+i*dt,grid.streets[SIDE],grid))
  }
  assert.ok(car.axis===1&&passed<60*6)
  // Then something falls into the corner while the next car turns.
  const next=start()
  let block=[]
  for(let i=0;i<60*6;i++){
    grid=streetWith([next],...block)
    if(next.turn.travel>3&&!block.length)block=[debris(-9.5,PITCH-1.82,1,1)]
    assert.ok(!drive(next,dt,time+i*dt,grid.streets[SIDE],grid))
  }
  assert.ok(next.turn.committed&&next.velocity===0&&next.obstacle<2.2&&canRetreat(next,grid))
  const drill=retreat()
  let ticks=0
  for(let done=false;!done;ticks++){
    const p=next.p.clone()
    next.along=next.p.z
    done=advanceDrill(next,drill,dt,grid)
    assert.ok(next.p.distanceTo(p)<=Math.abs(next.velocity)*dt+.02&&ticks<900)
    // Somebody closes up from behind for a moment. That never pushes it on.
    if(ticks!==40)continue
    const travel=next.turn.travel,follower=sedan(next.p.z-3,1,{serial:9})
    advanceDrill(next,drill,dt,streetWith([follower,next],...block))
    assert.ok(next.turn.travel===travel)
  }
  assert.ok(!next.turn.committed&&Math.abs(next.p.x+1.82)<1e-6&&next.p.z+2.28<line+.05)
  grid=streetWith([next],...block)
  assert.ok(!grid.claims.some(Boolean)&&!grid.inBox.some(Boolean),'the junction is free for others')
})

test('The owner fetches an abandoned car when nobody looks, and shuts the door',()=>{
  const car=traffic(district()).find(c=>c.kind==='car'&&c.speed)
  const grid=streetWith([car]),wall={kind:'section'}
  let hit={obj:wall}
  const viewer=vec(car.p.x+40,2,car.p.z+30),player={eye:viewer,dir:car.p.clone().sub(viewer).normalize()}
  const alarm=alarmFor([car],grid,{viewer,physics:{ray:()=>hit},response:{player,units:[]}})
  const nerve=alarm.unsettle(car,car.p.x,car.p.z),parts=car.bodyParts.length,full=car.full.length
  nerve.mode='wait'
  // As `leave` does it, without a crowd to join.
  Object.assign(car,{abandoned:true,occupied:false,velocity:0})
  openDoor(car,-1)
  assert.ok(car.bodyParts.length>parts)
  Object.assign(car.driver,{state:'escaped',dead:true})
  alarm.gone=1
  nerve.fetchAt=300
  const look=()=>{for(let i=0;i<32;i++)alarm.watch()}
  look()
  assert.ok(car.abandoned,'too early')
  alarm.arena.time=301
  hit=null
  look()
  assert.ok(car.abandoned,'in plain sight')
  hit={obj:wall}
  look()
  assert.ok(!car.abandoned&&car.occupied&&car.driver.state==='seated'&&!car.driver.dead&&alarm.gone===0)
  alarm.step(dt)
  assert.ok(!car.nerve&&car.bodyParts.length===parts&&car.full.length===full)
})
