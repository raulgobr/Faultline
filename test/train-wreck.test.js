import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Arena} from '../src/game/arena.js'
import {Physics,stepSize as dt} from '../src/game/physics.js'
import {createSystems,hearSystems,closeSystems} from '../src/game/systems.js'
import {Player} from '../src/game/player.js'
import {Crowd} from '../src/game/crowd.js'
import {vec} from '../src/game/common.js'
import {RAIL,SPANS,ahead,spanAt} from '../src/game/viaduct-route.js'
import {BOGIE,LONG,MIDDLE,SPACING} from '../src/game/train-model.js'
import {loseSpan} from '../src/game/train-track.js'

await Physics.ready()

// The city with its railway and the systems that main.js starts.
function scene(t,{crowd=false}={}){
  const events=[]
  const arena=new Arena('free',(kind,p,size,dir,obj)=>{
    events.push({kind,at:arena?.time,p:p?.clone?.(),size,obj})
    if(arena?.listeners)hearSystems(arena,kind,p,size,dir,obj)
  },false,{areas:['rail']})
  const player=new Player(arena)
  if(crowd)arena.crowd=new Crowd(arena)
  createSystems(arena,player)
  t.after(()=>{closeSystems(arena);arena.dispose()})
  const input={origin:vec(0,90,400),dir:vec(0,1,0)},line=arena.train
  const run=(seconds,until=()=>false)=>{
    for(let i=0;i<seconds/dt;i++){
      arena.step(dt,input)
      arena.crowd?.step(dt,player.eye,player)
      for(const system of arena.systems)system.step?.(dt)
      if(until())return true
    }
    return false
  }
  // The trains alone, which costs nothing, until the first one is at `s`.
  const reach=(s,v)=>{
    const [rake]=line.rakes
    for(let i=0;i<20000&&ahead(s,rake.s)>1;i++)line.step(dt)
    if(v!==undefined)rake.v=v
    return rake
  }
  return {arena,player,line,run,reach,events,count:kind=>events.filter(e=>e.kind===kind).length}
}
const speed=car=>{const v=car.body.linvel();return Math.hypot(v.x,v.y,v.z)}

test('cars go over the edge when the track breaks right ahead, and come to rest as wrecks',t=>{
  const {arena,line,run,reach,count}=scene(t),rake=reach(150,13),[first,second,third,last]=rake.cars
  assert.ok(first.body.isKinematic()&&!arena.objects.includes(first))
  const aboard=line.trains[0].cars.reduce((n,car)=>n+car.aboard,0)
  loseSpan(line,spanAt(rake.s+BOGIE+8).i)
  assert.ok(run(3,()=>line.derailed>0),'nothing left the rails')
  assert.ok(!first.rail&&first.body.isDynamic()&&arena.active.has(first)&&arena.objects.includes(first))
  assert.ok(speed(first)>7,`${speed(first)} m/s`)
  assert.ok(line.trains[0].derailed&&!line.trains[1].derailed)
  assert.equal(count('trainDerail'),line.derailed)
  assert.ok(run(5,()=>first.p.y<4.5),'it hangs in the air')
  run(16)
  for(const car of [first,second,third,last]){
    assert.ok(Number.isFinite(car.p.x+car.p.y+car.p.z),'it left the world')
    if(car.rail)continue
    assert.ok(speed(car)<.6,`car ${car.index} still moves at ${speed(car)} m/s`)
    assert.ok(car.p.y>.5&&car.p.y<RAIL+4,`car ${car.index} lies at ${car.p.y}`)
  }
  assert.equal(arena.score.counts.train,line.derailed)
  const left=line.trains[0].cars.reduce((n,car)=>n+car.aboard,0)
  assert.ok(left<aboard,'nobody has left the train')
  assert.ok(arena.score.fatalities.civilian>0&&arena.score.fatalities.civilian<aboard*.6,`${arena.score.fatalities.civilian} of ${aboard}`)
})

test('a coupling holds two cars together until it tears',t=>{
  const {line,run,reach}=scene(t),rake=reach(140,9),[first,second]=rake.cars
  loseSpan(line,spanAt(rake.s+BOGIE+3).i)
  assert.ok(run(3,()=>!first.rail))
  const gap=()=>vec(0,.62-MIDDLE,LONG/2+.36).applyQuaternion(first.q).add(first.p)
    .distanceTo(vec(0,.62-MIDDLE,-LONG/2-.36).applyQuaternion(second.q).add(second.p))
  let longest=0,held=0
  run(4,()=>{
    if(first.uncoupled)return true
    longest=Math.max(longest,gap())
    held++
    return false
  })
  assert.ok(held>20,`it held for ${held} steps`)
  assert.ok(longest<.6,`${longest} m apart and still coupled`)
})

test('a blast throws a car off the rails, one further away does not',t=>{
  const {arena,line,run,reach}=scene(t),{cars}=reach(150,10)
  const car=cars[1],side=vec(1,0,0).applyQuaternion(car.q)
  arena.emit('blast',car.p.clone().addScaledVector(side,17),9.65)
  assert.equal(line.derailed,0)
  arena.emit('blast',car.p.clone().addScaledVector(side,2.4),9.65)
  assert.ok(!car.rail,'it is still on the rails')
  assert.ok(vec().copy(car.body.linvel()).dot(side)<-1.5,'it was not thrown away from the blast')
  // The rest of the train is two halves now, and both stop.
  assert.ok(line.rakes.length>=2)
  run(9)
  for(const rake of line.rakes)if(!rake.whole)assert.equal(rake.v,0)
})

test('rounds wear a car out until it gives way',t=>{
  const {arena,line,reach}=scene(t),{cars}=reach(150,10),car=cars[2]
  const hit=()=>arena.emit('pierce',car.p.clone().addScaledVector(vec(1,0,0).applyQuaternion(car.q),1.43),1,vec(1,0,0))
  for(let i=0;i<6;i++)hit()
  assert.ok(car.rail&&car.hp<100)
  let shots=6
  while(car.rail&&shots<200){hit();shots++}
  assert.ok(shots>12&&shots<80,`${shots} rounds`)
  assert.equal(line.derailed,1)
})

test('people climb out of a wreck and join the crowd',t=>{
  const {arena,line,run,reach}=scene(t,{crowd:true}),rake=reach(150,7)
  loseSpan(line,spanAt(rake.s+BOGIE+2).i)
  run(9,()=>line.wrecks.length&&line.wrecks.every(car=>speed(car)<.5))
  const before=line.wrecks.reduce((n,car)=>n+car.aboard,0),{people}=arena.crowd
  const strangers=new Set(people)
  run(8)
  const after=line.wrecks.reduce((n,car)=>n+car.aboard,0),fresh=people.filter(a=>!strangers.has(a))
  assert.ok(after<before,`${before} people, and all of them stay in there`)
  assert.ok(fresh.length>0)
  assert.ok(line.wrecks.every(car=>car.aboard>=0))
})

test('a push from a lorry does not move a train, a falling house does',t=>{
  const {arena,line,reach}=scene(t),{cars}=reach(150,10),car=cars[0]
  arena.kick(car,vec(20,0,0),car.p.clone())
  arena.activate(car)
  assert.ok(car.rail&&car.body.isKinematic())
  assert.ok(!arena.grab(car.p.clone().add(vec(0,8,0)),vec(0,-1,0)),'it could be picked up from the rails')
  arena.kick(car,vec(160,0,0),car.p.clone())
  assert.ok(!car.rail&&car.body.isDynamic())
})
