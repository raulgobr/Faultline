import assert from 'node:assert/strict'
import {Arena} from '../src/game/arena.js'
import {Physics,stepSize} from '../src/game/physics.js'
import {Player} from '../src/game/player.js'
import {Crowd} from '../src/game/crowd.js'
import {Response} from '../src/game/response.js'
import {Effects} from '../src/game/effects.js'
import {seeded} from '../src/game/common.js'
import {crossingAt} from '../src/game/navigation.js'

// Observe only the original street population. Occupants, evacuees and
// emergency crews cannot inflate the result. Run two complete light cycles
// plus time for pedestrians leaving the last crossing.
await Physics.ready()
const original=Math.random
Math.random=seeded(10987)
const p=new Player(),fx=new Effects()
p.eye.set(4.5,1.86,82)
p.yaw=.12
p.pitch=.05
p.orient()
const a=new Arena('free',(k,x,r,d,o)=>{
  fx.emit(k,x,r,p.eye,d,o)
  a.crowd?.event(k,x,r,d,o)
  a.response?.event(k,x,r)
})
a.detail=2
a.fx=fx
const crowd=a.crowd=new Crowd(a)
a.response=new Response(a,p)
// Those who serve or wait at the petrol stations stay where they are.
const people=crowd.people.filter(person=>person.from).map(person=>({person,start:person.p.clone(),last:person.p.clone(),travel:0,max:0}))
const v=p.view({quality:'high',fov:72})
v.aspect=16/9
const central=people.filter(o=>!o.person.from.block.north).length
const report={walkers:people.length,central,northbank:people.length-central,
  promenade:people.filter(o=>o.person.from.block.quay).length,indoor:crowd.occupants.count,samples:[]}

// Keep the initial civilian fleet separate from later dispatches. A car
// waiting at a red light is still capable of moving. Count it as rolling
// above 1 m/s, using actual horizontal travel once the clock starts.
const fleet=a.cars.filter(c=>c.speed>0).map(car=>({car,x:car.p.x,z:car.p.z,rolled:false}))
const traffic=report.traffic={total:a.cars.length,capable:fleet.length,parked:a.cars.length-fleet.length,
  rollingAny:0,meanRolling:0,averageDistanceM:0,samples:[]}
const bridgeName={0:'northbank',1:'west',3:'east'}
let distance=0,rollingSum=0
function observeCars(tick){
  const bridges=tick%600===0?{
    northbank:{total:0,rolling:0},west:{total:0,rolling:0},east:{total:0,rolling:0}
  }:null
  let rolling=0
  for(const item of fleet){
    const {car}=item,{x,z}=car.p
    const dx=x-item.x,dz=z-item.z
    const delta=Math.sqrt(dx*dx+dz*dz)
    const moving=tick?delta>stepSize:car.velocity>1
    distance+=delta
    item.x=x
    item.z=z
    if(moving){
      rolling++
      if(tick)item.rolled=true
    }
    if(!bridges)continue
    // Test the vehicle center against the deck, excluding both approaches
    // and the ferry turnarounds even when the car has a bridge route.
    const deck=crossingAt(x,z)
    if(!deck)continue
    const b=bridges[bridgeName[deck.k]]
    b.total++
    if(moving)b.rolling++
  }
  if(tick)rollingSum+=rolling
  if(bridges)traffic.samples.push({seconds:tick/60,rolling,bridges})
}

const sim=[],walk=[],build=[]
try{
  observeCars(0)
  for(let n=0;n<3600;n++){
    const t0=performance.now()
    a.step(stepSize,{origin:p.eye,dir:p.dir,weapon:0,fire:false})
    const t1=performance.now()
    crowd.step(stepSize,p.eye)
    const t2=performance.now()
    fx.step(stepSize,a)
    const t3=performance.now()
    if(n>=120){sim.push(t3-t0);walk.push(t2-t1)}
    if(n%6===0){
      crowd.build(v)
      if(n>=120)build.push(performance.now()-t3)
    }
    observeCars(n+1)
    if((n+1)%30===0)for(const item of people){
      const o=item.person
      if(o.dead)continue
      item.travel+=item.last.distanceTo(o.p)
      item.max=Math.max(item.max,item.start.distanceTo(o.p))
      item.last.copy(o.p)
      assert.ok(Number.isFinite(item.max))
    }
    if((n+1)%600===0){
      const active=people.filter(x=>!x.person.dead)
      const sample={
        seconds:(n+1)/60,alive:active.length,walking:active.filter(x=>x.person.speed>.34).length,
        moved5m:people.filter(x=>x.max>5).length,travel10m:people.filter(x=>x.travel>10).length,
        streetParts:crowd.parts.length,indoorDrawn:crowd.occupants.visible.length,
        MiB:Math.round(process.memoryUsage.rss()/1048576)}
      console.log(sample)
      report.samples.push(sample)
    }
  }
  const metrics=list=>{
    list.sort((a,b)=>a-b)
    const q=f=>Number(list[Math.floor(f*(list.length-1))].toFixed(3))
    return {median:q(.5),p95:q(.95),p99:q(.99)}
  }
  report.simMs=metrics(sim)
  report.crowdMs=metrics(walk)
  report.buildMs=metrics(build)
  report.speedMps=metrics(people.map(x=>x.travel/60))
  report.moved=people.filter(x=>x.max>1).length
  traffic.rollingAny=fleet.filter(item=>item.rolled).length
  traffic.meanRolling=Number((rollingSum/3600).toFixed(2))
  traffic.averageDistanceM=Number((distance/fleet.length).toFixed(2))
  console.log(JSON.stringify(report))
  for(const entry of people.filter(x=>x.travel<=10||x.max<=5||x.person.dead).slice(0,8)){
    const o=entry.person
    const position=p=>p?.toArray().map(x=>+x.toFixed(2))
    console.log('low mobility',o.id,position(entry.start),position(o.p),entry.travel.toFixed(1),o.dead,
      'from',position(o.from?.p),'to',position(o.dest?.p),o.signalWait)
  }
  assert.equal(report.central,160*5,'exactly five times the original central street population')
  assert.equal(report.northbank,240,'additional pedestrians in Northbank')
  assert.equal(report.promenade,24,'both quays have pedestrians')
  assert.equal(traffic.total,888,'six of them stand at the pumps')
  assert.equal(traffic.capable,702)
  assert.equal(traffic.parked,186)
  assert.equal(traffic.rollingAny,traffic.capable,'every original driver entered motion')
  assert.ok(Number.isFinite(traffic.averageDistanceM)&&traffic.averageDistanceM>0)
  for(const sample of traffic.samples){
    for(const crossing of Object.values(sample.bridges)){
      assert.ok(crossing.total>=20&&crossing.rolling>0,'each intact crossing carries a moving stream')
    }
  }
  assert.equal(report.moved,people.length,'every original walker left the starting position')
  assert.equal(report.samples.at(-1).travel10m,people.length,'all pedestrians walked at least ten metres')
  assert.equal(report.samples.at(-1).alive,people.length,'quiet traffic must yield without casualties')
}finally{
  a.dispose()
  Math.random=original
}
