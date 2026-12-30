import {test,after} from 'node:test'
import assert from 'node:assert/strict'
import {PITCH,EDGE,vec} from '../src/game/common.js'
import {Crowd} from '../src/game/crowd.js'
import {approach} from '../src/game/dispatch.js'
import {buildUnit} from '../src/game/fleet.js'
import {end} from '../src/game/harbor.js'
import {createBridge} from '../src/game/bridge-model.js'
import {TrafficGrid,traffic,drive} from '../src/game/traffic.js'

const bridge=createBridge(0,PITCH)
const city={expanded:true,towers:[],props:[],bridges:[bridge]}
const cars=traffic(city)
after(()=>{cars.length=0})
const onDeck=c=>c.p.z< -EDGE&&c.p.z> -end
const body={setNextKinematicTranslation(){},setNextKinematicRotation(){}}
for(const c of cars)c.body=body

function overlaps(a,b){
  const dx=b.p.x-a.p.x,dz=b.p.z-a.p.z
  const x=-2*a.q.y*a.q.w,z=2*a.q.y*a.q.y-1
  const fx=-2*b.q.y*b.q.w,fz=2*b.q.y*b.q.y-1
  const sin=Math.abs(x*fz-z*fx),cos=Math.abs(x*fx+z*fz)
  return Math.abs(x*dx+z*dz)<(a.s.z+cos*b.s.z+sin*b.s.x)*.5&&
    Math.abs(x*dz-z*dx)<(a.s.x+cos*b.s.x+sin*b.s.z)*.5&&
    Math.abs(fx*dx+fz*dz)<(b.s.z+cos*a.s.z+sin*a.s.x)*.5&&
    Math.abs(fx*dz-fz*dx)<(b.s.x+cos*a.s.x+sin*a.s.z)*.5
}

// Project both oriented chassis onto all four separating axes. A local
// index also lets us sample live junctions without a quadratic scan.
function checkSpacing(){
  const index=new Map()
  for(const c of cars){
    const x=Math.floor(c.p.x/10),z=Math.floor(c.p.z/10)
    const key=x*256+z
    for(let i=x-1;i<=x+1;i++)for(let j=z-1;j<=z+1;j++){
      const bin=index.get(i*256+j)
      if(bin)for(const d of bin)if(overlaps(c,d))assert.fail(`overlap between cars ${c.serial} and ${d.serial}`)
    }
    let bin=index.get(key)
    if(!bin)index.set(key,bin=[])
    bin.push(c)
  }
}

test('Both districts open with populated curb lanes, moving queues and usable crosswalks',()=>{
  let central=0,north=0,parked=0,northParked=0
  for(const c of cars){
    if(onDeck(c))continue
    if(c.p.z< -end)c.speed?north++:northParked++
    else c.speed?central++:parked++
    const along=c.axis?c.p.x:c.p.z
    if(c.p.z>= -EDGE||c.p.z<= -504)assert.ok(Math.abs(along-PITCH*Math.round(along/PITCH))-c.s.z*.5>11)
  }
  checkSpacing()
  assert.ok(central>=420&&north>=170&&parked>=100&&northParked>=70)
  const span=cars.filter(onDeck)
  assert.ok(span.length>=30&&span.length<=40)
  for(const sign of [-1,1]){
    const flow=span.filter(c=>c.sign===sign)
    assert.ok(flow.length>=14&&flow.every(c=>c.velocity>0))
    assert.ok(flow.some(c=>Math.abs(c.p.x-PITCH)>4.4)&&flow.some(c=>Math.abs(c.p.x-PITCH)<2))
    for(const c of flow)assert.ok(bridge.surfaceAt(c.p,c.s.x*.5)!==null)
  }
})

test('All starting pedestrians have space and responders can still find a clear route',()=>{
  const arena={city,cars,time:0,objects:cars,ruins:[],response:{units:[]}}
  const people=new Crowd(arena).people
  for(const c of cars){
    const rx=(c.axis?c.s.z:c.s.x)*.5+.45,rz=(c.axis?c.s.x:c.s.z)*.5+.45
    for(const a of people)if(Math.abs(a.p.x-c.p.x)<rx)assert.ok(Math.abs(a.p.z-c.p.z)>rz)
  }
  for(const [x,z,kind] of [[0,0,'patrol'],[56,-524,'engine'],[-56,56,'tank']]){
    assert.ok(approach(arena,buildUnit(kind),vec(x,0,z),2),kind)
  }
})

test('Through traffic replenishes the Northbank crossing over three full light cycles',()=>{
  const moving=cars.filter(c=>c.speed)
  const grid=new TrafficGrid(),hz=25,dt=1/hz
  const arrived=[0,0],departed=[0,0]
  let occupancy=0,rolling=0
  for(let i=0;i<66*hz;i++){
    grid.update([],null,[],[],moving)
    for(const c of moving){
      const on=onDeck(c)
      if(drive(c,dt,i*dt,grid.streets[c.street],grid))assert.fail(`unforced collision for car ${c.serial}`)
      c.distance=(c.distance||0)+dt*c.velocity
      if(on!==onDeck(c))(on?departed:arrived)[Number(c.sign>0)]++
    }
    if(i%hz===hz-1){
      checkSpacing()
      const span=moving.filter(onDeck)
      occupancy+=span.length
      rolling+=span.filter(c=>c.velocity>1).length
      for(const sign of [-1,1])assert.ok(span.some(c=>c.sign===sign))
    }
  }
  // Both ways, and in total. Who turns onto the bridge first is chance.
  assert.ok([...arrived,...departed].every(n=>n>=5))
  assert.ok(arrived[0]+arrived[1]>=20&&departed[0]+departed[1]>=20)
  assert.ok(occupancy/66>22&&rolling/66>12)
  assert.ok(moving.filter(c=>c.distance>24).length>.95*moving.length)
})
