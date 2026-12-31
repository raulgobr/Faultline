import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Arena} from '../src/game/arena.js'
import {Physics,stepSize as dt,halfExtent} from '../src/game/physics.js'
import {createSystems,hearSystems,closeSystems} from '../src/game/systems.js'
import {Player} from '../src/game/player.js'
import {Crowd} from '../src/game/crowd.js'
import {vec,UP} from '../src/game/common.js'
import {PLATFORM,RAIL,SPANS,ahead,spanAt} from '../src/game/viaduct-route.js'
import {BOGIE,LONG,MIDDLE,SPACING} from '../src/game/train-model.js'
import {members} from '../src/game/viaduct.js'
import {STAIR} from '../src/game/viaduct-parts.js'
import {needsHelp} from '../src/game/medic-duty.js'

await Physics.ready()

// The city with its railway and the systems that main.js starts.
function scene(t,{crowd=false,walk=false}={}){
  const events=[]
  const arena=new Arena('free',(kind,p,size,dir,obj)=>{
    events.push({kind,at:arena?.time,p:p?.clone?.(),size,obj})
    if(arena?.listeners)hearSystems(arena,kind,p,size,dir,obj)
  },false,{areas:['rail']})
  const player=new Player(arena)
  if(crowd)arena.crowd=new Crowd(arena)
  createSystems(arena,player)
  t.after(()=>{closeSystems(arena);arena.dispose()})
  const input={origin:vec(0,90,400),dir:vec(0,1,0)},line=arena.train,keys={stickX:0,stickY:0,held:()=>false}
  const run=(seconds,until=()=>false)=>{
    for(let i=0;i<seconds/dt;i++){
      if(walk)player.move(dt,keys,arena)
      arena.step(dt,input)
      arena.crowd?.step(dt,player.eye,player)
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
  // Takes the column at the far end of the span at `s`, and with it the track.
  const cut=s=>{
    const {next:i}=spanAt(s),steel=arena.structures.list.find(a=>a.name==='viaduct'&&a.def.block===Math.floor(i/4)),m=steel.ids.get('l'+i)
    arena.structures.strike(m,900,m.p.clone(),vec(0,0,1))
    return i
  }
  return {arena,player,keys,line,run,reach,cut,events,count:kind=>events.filter(e=>e.kind===kind).length}
}
const speed=car=>{const v=car.body.linvel();return Math.hypot(v.x,v.y,v.z)}

test('cars go over the edge when the track breaks right ahead, and come to rest as wrecks',t=>{
  const {arena,line,run,reach,cut,count}=scene(t),rake=reach(150,13),[first,second,third,last]=rake.cars
  assert.ok(first.body.isKinematic()&&!arena.objects.includes(first))
  const aboard=line.trains[0].cars.reduce((n,car)=>n+car.aboard,0)
  cut(rake.s+BOGIE+8)
  assert.ok(run(3,()=>line.derailed>0),'nothing left the rails')
  assert.ok(!first.rail&&first.body.isDynamic()&&arena.active.has(first)&&arena.objects.includes(first))
  assert.ok(speed(first)>7,`${speed(first)} m/s`)
  assert.ok(line.trains[0].derailed&&!line.trains[1].derailed)
  assert.equal(count('trainDerail'),line.derailed)
  // It tips over the edge. The coupling may hold it there, nose down.
  assert.ok(run(5,()=>first.p.y<RAIL+MIDDLE-1.5),`it is still up at ${first.p.y} m`)
  run(16)
  for(const car of [first,second,third,last]){
    assert.ok(Number.isFinite(car.p.x+car.p.y+car.p.z),'it left the world')
    if(car.rail)continue
    assert.ok(speed(car)<.6,`car ${car.index} still moves at ${speed(car)} m/s`)
    assert.ok(car.p.y>.5&&car.p.y<RAIL+4,`car ${car.index} lies at ${car.p.y}`)
  }
  assert.equal(arena.score.counts.train,line.derailed)
  const left=line.trains[0].cars.reduce((n,car)=>n+car.aboard,0)
  // Nobody disappears: whoever is not in a car any more has been counted.
  const lost=line.trains[0].cars.reduce((n,car)=>n+car.lost,0)
  assert.equal(left+lost,aboard)
  assert.ok(arena.score.fatalities.civilian>=lost)
})

test('a coupling holds two cars together until it tears',t=>{
  const {line,run,reach,cut}=scene(t),rake=reach(140,11),[first,second]=rake.cars
  cut(rake.s+BOGIE+3)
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
  const {arena,line,run,reach}=scene(t,{crowd:true}),{cars}=reach(150,6)
  const aboard=cars.reduce((n,car)=>n+car.aboard,0)
  // All of them are thrown down into the street.
  for(const car of cars.slice())arena.kick(car,vec(170,0,0).applyQuaternion(car.q),car.p.clone())
  assert.equal(line.derailed,4)
  run(9,()=>line.wrecks.length&&line.wrecks.every(car=>speed(car)<.5))
  const before=line.wrecks.reduce((n,car)=>n+car.aboard,0),{people}=arena.crowd
  const strangers=new Set(people),lost=cars.reduce((n,car)=>n+car.lost,0)
  assert.ok(lost<aboard*.6,`${lost} of ${aboard} did not survive`)
  assert.ok(arena.score.fatalities.civilian>=lost)
  // This is how medics.js hears of them.
  const calls=[]
  arena.score.onHurt=a=>calls.push(a)
  run(10)
  const after=line.wrecks.reduce((n,car)=>n+car.aboard,0),fresh=people.filter(a=>!strangers.has(a))
  assert.ok(after<before,`${before} people, and all of them stay in there`)
  assert.ok(fresh.length>0)
  assert.ok(calls.some(needsHelp),`${calls.length} of ${before-after} are hurt, and nobody needs an ambulance`)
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

const lying=(s,id)=>!s.ids.get(id).standing
const block=(arena,k)=>arena.structures.list.find(s=>s.name==='viaduct'&&s.def.block===k)
test('a broken column brings down the girder and both spans on it, and a train follows them',t=>{
  const {arena,line,run,reach,count}=scene(t),rake=reach(150,13)
  // The portal about twenty metres ahead of the first wheels.
  const i=spanAt(rake.s+30).i,s=block(arena,Math.floor(i/4)),column=s.ids.get('l'+i)
  assert.ok(column.standing&&!line.broken)
  arena.structures.strike(column,500,column.p.clone(),vec(0,0,1))
  assert.ok(lying(s,'l'+i)&&lying(s,'g'+i))
  run(.2)
  assert.ok(line.broken&&line.gone[i]&&line.gone[(i+47)%48],'both spans are still in place')
  assert.equal(line.gone.reduce((n,a)=>n+a,0),2,'more of the line has come down than hung on that column')
  assert.ok(run(8,()=>line.derailed>0),'the train could stop')
  assert.ok(count('trackBreak')===2)
  run(6)
  const car=line.trains[0].cars[0]
  assert.ok(!car.rail&&car.p.y<RAIL,`it is at ${car.p.y} m`)
})

test('spans without their girder come down to the street all around the loop',t=>{
  const {arena,run}=scene(t),steel=i=>block(arena,Math.floor(i/4)).ids
  const cuts=[2,8,14,20,25,31,37,43]
  for(const [k,i] of cuts.entries()){
    const column=steel(i).get((k%2?'l':'r')+i)
    arena.structures.strike(column,900,column.p.clone(),vec(k%2?1:-1,0,0))
  }
  run(5)
  // Two tight ones once held each other up like an arch.
  const up=cuts.flatMap(i=>[(i+47)%48,i]).filter(i=>{
    const w=steel(i).get('s'+i).wreck
    return w?.body&&w.p.y-halfExtent(w.s,w.q,UP)>1.5
  })
  assert.deepEqual(up,[],'still up there')
})

test('the last span of one structure goes down with the girder of the next',t=>{
  const {arena,line,run}=scene(t)
  const a=block(arena,2),b=block(arena,3)
  assert.ok(a.ids.get('s11').standing&&b.ids.get('g12').standing)
  arena.structures.strike(b.ids.get('g12'),900,b.ids.get('g12').p.clone(),vec(0,-1,0))
  run(.2)
  assert.ok(lying(a,'s11')&&lying(b,'s12'))
  assert.ok(a.ids.get('s10').standing&&b.ids.get('s13').standing)
  assert.ok(line.gone[11]&&line.gone[12]&&!line.gone[10]&&!line.gone[13])
})

test('a passenger stands on the roof all the way round a corner and into a station',t=>{
  const {player,line,run,reach}=scene(t,{walk:true}),rake=reach(214,8),car=rake.cars[1]
  const seat=vec(.4,MIDDLE+1.66,1),start=car.p.clone()
  player.eye.copy(seat).applyQuaternion(car.q).add(car.p)
  player.flying=false
  let airborne=0
  run(17,()=>{
    if(!player.grounded)airborne++
    return rake.wait>0
  })
  const now=player.eye.clone().sub(car.p).applyQuaternion(car.q.clone().conjugate())
  assert.ok(rake.wait>0&&car.p.distanceTo(start)>60,'the train has not come to its station')
  assert.ok(Math.hypot(now.x-seat.x,now.z-seat.z)<.4&&Math.abs(now.y-seat.y)<.12,`he is at ${now.toArray().map(a=>a.toFixed(2))} instead of ${seat.toArray()}`)
  assert.ok(airborne<20,`${airborne} steps without ground under his feet`)
  assert.match(line.hud().text,/Next stop/)
})

test('somebody on foot gets up the stairs of a station and on to its platform',t=>{
  const {player,keys,run}=scene(t,{walk:true}),{hulls:[landing,slab]}=members().find(m=>m.id==='t0-0')
  const down=vec(0,0,slab.s.z/2).applyQuaternion(slab.q)
  if(down.y>0)down.negate()
  const foot=slab.p.clone().add(down),out=down.clone().setY(0).normalize()
  const head=slab.p.clone().addScaledVector(out,-(STAIR.run+STAIR.from)/2)
  const inner=vec(-landing.s.x/2+1.6,0,0).applyQuaternion(landing.q).add(landing.p),waiting=inner.clone().addScaledVector(out,-5)
  player.eye.copy(foot).addScaledVector(out,1.4)
  player.eye.y=2
  player.flying=false
  keys.held=k=>k==='KeyW'
  for(const goal of [slab.p,head,inner,waiting])assert.ok(run(5,()=>{
    const dx=goal.x-player.eye.x,dz=goal.z-player.eye.z
    player.yaw=Math.atan2(-dx,-dz)
    return Math.hypot(dx,dz)<.45
  }),`he is stuck at ${player.eye.toArray().map(a=>a.toFixed(1))} on his way to ${goal.toArray().map(a=>a.toFixed(1))}`)
  assert.ok(Math.abs(player.eye.y-1.64-PLATFORM)<.12,`his feet are at ${player.eye.y-1.64}`)
})

for(const [who,unpaid] of [['a disaster',true],['the player',false]])test(`a track that ${who} breaks ${unpaid?'pays nobody':'pays'} for the train that falls there later`,t=>{
  const {arena,line,run,reach,cut}=scene(t),{score}=arena,rake=reach(150,13)
  arena.unpaid=unpaid
  cut(rake.s+BOGIE+8)
  arena.unpaid=false
  const {total}=score
  run(7)
  // Some of them go over the edge, others are pulled off by the first one.
  assert.ok(line.derailed>1,`${line.derailed} derailed`)
  assert.ok(line.wrecks.every(car=>!!car.unpaid===unpaid))
  if(unpaid)assert.deepEqual([score.total,score.counts.train],[total,0])
  else assert.ok(score.total>=total+650*line.derailed,`${score.total-total} points`)
})

test('a wreck hands its blame on to the car that it pulls off the rails',t=>{
  const {arena,line,run,reach}=scene(t),{cars}=reach(150,8),[first,second]=cars,{score}=arena
  arena.unpaid=true
  line.derail(line.trains[0],first)
  arena.unpaid=false
  const {total}=score
  second.torn=first
  run(.1)
  assert.ok(!first.rail&&!second.rail&&second.unpaid)
  assert.equal(score.total,total)
  line.derail(line.trains[1],line.trains[1].cars[0])
  assert.ok(score.total>=total+650,'the player is paid for his own train')
})
