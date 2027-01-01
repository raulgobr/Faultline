import test from 'node:test'
import assert from 'node:assert/strict'
import {Arena} from '../src/game/arena.js'
import {Physics} from '../src/game/physics.js'
import {Crowd} from '../src/game/crowd.js'
import {createAirTraffic} from '../src/game/airtraffic.js'
import {createRamp} from '../src/game/ramp.js'
import {TYPES} from '../src/game/airliner-types.js'
import {figures} from '../src/game/ramp-plan.js'
import {vec} from '../src/game/common.js'

await Physics.ready()
const DT=1/60
function field(x,z,people=false){
  const arena=new Arena('free',()=>{},false,{areas:['airfield','airport','concourse']}),player={eye:vec(x,3,z),dir:vec(0,0,-1)}
  arena.viewer=player.eye
  if(people)arena.crowd=new Crowd(arena)
  arena.airtraffic=createAirTraffic(arena,player)
  return {arena,player,traffic:arena.airtraffic,ramp:arena.ramp=createRamp(arena,player)}
}
const standing=(traffic,type,at=/^[AB]/)=>[...traffic.stands.values()].find(s=>s.state==='docked'&&s.plane.type===type&&at.test(s.stand.id))
const box=(p,q,w,l,x=0,z=0)=>{
  const yaw=2*Math.atan2(q.y,q.w),c=Math.cos(yaw),s=Math.sin(yaw)
  return {x:p.x+x*c+z*s,z:p.z-x*s+z*c,c,s,w,l}
}
// Metres between two boxes on the ground, less than nothing if they overlap.
function between(a,b){
  let most=-Infinity
  for(const r of [a,b])for(const [x,z] of [[r.c,-r.s],[r.s,r.c]]){
    const reach=o=>Math.abs(o.c*x-o.s*z)*o.w+Math.abs(o.s*x+o.c*z)*o.l
    most=Math.max(most,Math.abs((a.x-b.x)*x+(a.z-b.z)*z)-reach(a)-reach(b))
  }
  return most
}

for(const type of ['narrow','wide'])test(`a whole turnaround of ${type}: everybody comes, works and goes, and nobody touches anybody`,()=>{
  const {arena,player,traffic,ramp}=field(600,800),spot=standing(traffic,type),{stand,plane}=spot
  player.eye.set(stand.x,30,stand.z)
  const f=figures(type),{engines,gear}=TYPES[type],seen=new Set()
  let turn=null,steps=0
  for(;steps<60*240;steps++){
    arena.time+=DT
    traffic.time+=DT
    if(spot.state==='leaving')traffic.move(DT)
    ramp.step(DT)
    turn??=ramp.turns.get(stand.id)
    if(!turn)continue
    if(steps===60)turn.until=traffic.time+75
    if(turn.tug?.state==='hitched'&&spot.state==='docked'&&!plane.busy)traffic.push(spot)
    for(const j of turn.jobs)if(j.state==='work')seen.add(j.kind)
    if(turn.tug?.state==='homeward'||plane.state==='taxiout')break
    if(steps%12||steps<90)continue
    // Only this stand: the neighbours have theirs.
    const units=ramp.fleet.units.filter(u=>Math.hypot(u.car.p.x-stand.x,u.car.p.z-stand.z)<60),boxes=units.map(u=>box(u.car.p,u.car.q,u.car.s.x*.5,u.car.s.z*.5))
    for(const [i,u] of units.entries()){
      for(let k=i+1;k<units.length;k++){
        const o=units[k]
        if(o.leader===u||u.leader===o||u.leader&&u.leader===o.leader)continue
        assert.ok(between(boxes[i],boxes[k])>-.12,`${u.kind} and ${o.kind} overlap after ${(steps*DT).toFixed(0)} s`)
      }
      if(u===turn.tug)continue
      for(const [x,z] of gear.main)for(const s of [-1,1])assert.ok(between(boxes[i],box(plane.p,plane.q,.6,1.2,s*x,z))>-.05,`${u.kind} drives against a leg`)
      for(const [x,,z,r] of engines)for(const s of [-1,1])assert.ok(between(boxes[i],box(plane.p,plane.q,r,2.6,s*x,z+1.2))>-.05,`${u.kind} drives against an engine`)
      if(u.car.s.y>1.3)assert.ok(between(boxes[i],box(plane.p,plane.q,f.r*.72,f.long*.5-1))>-.05,`${u.kind} drives against the hull`)
    }
  }
  assert.ok(seen.has('fueller')&&seen.has('catering')&&seen.has('beltloader'),'somebody has never worked: '+[...seen].join())
  assert.ok(plane.pushed>20||plane.state==='taxiout','the tug has not pushed the plane away')
  assert.ok(steps<60*235,'the plane never leaves')
  ramp.dispose()
  arena.dispose?.()
})

test('a closed airport stands still, and goes on when it opens again',()=>{
  const {arena,traffic,ramp}=field(946,760)
  const run=seconds=>{for(let i=0;i<seconds*60;i++){arena.time+=DT;ramp.step(DT)}}
  run(14)
  const places=()=>ramp.fleet.units.map(u=>[u,u.car.p.x,u.car.p.z]),moved=list=>list.filter(([u,x,z])=>Math.hypot(u.car.p.x-x,u.car.p.z-z)>.3).length
  let before=places()
  run(3)
  assert.ok(moved(before)>2,'nobody drives on an open airport')
  traffic.closed='runway'
  run(6)
  before=places()
  run(4)
  assert.equal(moved(before),0,'somebody still drives')
  traffic.closed=null
  run(6)
  assert.ok(moved(before)>2,'nobody goes on')
  ramp.dispose()
  arena.dispose?.()
})

test('when the reactor calls, a bus fetches the crews and leaves the field with them',()=>{
  const {arena,player,traffic,ramp}=field(946,770,true)
  const run=(seconds,until)=>{for(let i=0;i<seconds*60;i++){arena.time+=DT;ramp.step(DT);arena.crowd.step(DT,player.eye,player);if(until?.())return i*DT}return Infinity}
  run(16)
  const crew=[...ramp.turns.values()].flatMap(t=>t.gang?.people??[])
  assert.ok(crew.length>3,'no crew works here')
  traffic.closed='reactor'
  assert.ok(run(75,()=>ramp.errands.rescue.some(r=>r.state==='away'))<74,'no bus has left')
  assert.ok(crew.some(a=>!arena.crowd.people.includes(a)),'nobody has got on')
  const {unit}=ramp.errands.rescue.find(r=>r.state==='away')
  run(30)
  assert.ok(unit.car.p.z>930||unit.gone,'the bus is still at the stands')
  ramp.dispose()
  arena.dispose?.()
})

test('whoever works on the apron runs from a blast, and a vehicle that is hit is a car like any other',()=>{
  const {arena,player,ramp}=field(946,770,true)
  const run=seconds=>{for(let i=0;i<seconds*60;i++){arena.time+=DT;ramp.step(DT);arena.crowd.step(DT,player.eye,player)}}
  run(20)
  const crew=[...ramp.turns.values()].flatMap(t=>t.gang?.people??[]).filter(a=>!a.dead)
  assert.ok(crew.length>3)
  // It goes off beside them, far enough to leave everybody on his feet.
  const at=crew[0].p.clone().add(vec(13,0,0)),near=crew.filter(a=>a.p.distanceTo(at)<30),before=near.map(a=>a.p.distanceTo(at))
  arena.crowd.impact(at,3,6)
  arena.crowd.event('blast',at,6)
  run(6)
  const fled=near.filter((a,i)=>!a.dead&&a.p.distanceTo(at)>before[i]+5)
  assert.ok(fled.length>=near.length*.6,`${fled.length} of ${near.length} have run away`)
  const unit=ramp.fleet.units.find(u=>u.kind==='fueller'||u.kind==='towtug')??ramp.fleet.units[0],{car}=unit
  arena.activate(car)
  arena.kick(car,vec(0,car.mass*3,car.mass*7),car.p)
  run(1)
  assert.ok(unit.gone&&!ramp.fleet.units.includes(unit),'the fleet still leads it')
  assert.ok(car.active||car.body,'it has vanished')
  ramp.dispose()
  arena.dispose?.()
})
