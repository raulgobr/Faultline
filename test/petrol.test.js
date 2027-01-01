import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Arena} from '../src/game/arena.js'
import {Craters} from '../src/game/craters.js'
import {Score} from '../src/game/score.js'
import {Physics,stepSize as dt} from '../src/game/physics.js'
import {TrafficGrid,traffic} from '../src/game/traffic.js'
import {petrolStations} from '../src/game/petrol-lots.js'
import {openStations} from '../src/game/petrol.js'
import {ID,MAT,rot,seeded,vec} from '../src/game/common.js'

await Physics.ready()

// The two stations of the old town with their customers, and nothing else.
function scene(t,seed=71){
  const city={props:[],towers:[],fixed:[],parks:[],bridges:[],expanded:false}
  petrolStations(city)
  const guests=new Set(city.petrol.flatMap(s=>s.customers.map(c=>`${c.p.x} ${c.p.z}`)))
  const events=[]
  const a=Object.assign(Object.create(Arena.prototype),{
    physics:new Physics(),city,cars:traffic(city).filter(c=>guests.has(`${c.p.x} ${c.p.z}`)),objects:[],score:new Score(),
    emit:(kind,p,size,dir,obj)=>events.push({kind,at:a.time,p:p?.clone?.(),size,obj}),time:0,random:seeded(seed),
    trafficGrid:new TrafficGrid(car=>a.activate(car)),active:new Set(),rubble:new Set(),changed:new Set(),ruinOwners:new Set(),settling:new Set(),
    strikes:[],projectiles:[],wells:[],meteors:[],bridges:[],lamps:[],ruins:[],falling:[],cooldowns:Array(8).fill(0),heat:0,overheat:0,cutDelay:0,
    unitImpacts:new WeakMap(),revision:0,ruinRevision:0,salvos:0,held:null,beam:null
  })
  t.after(()=>a.dispose())
  a.craters=new Craters(a)
  a.objects.push(...a.cars)
  openStations(a)
  a.setupColliders()
  const input={origin:vec(0,60,0),dir:vec(0,1,0)}
  const run=(seconds,until=()=>false,more={})=>{
    for(let i=0;i<Math.round(seconds/dt)&&!until();i++)a.step(dt,{...input,...more})
  }
  const count=kind=>events.filter(e=>e.kind===kind).length
  const [station]=a.petrol,pumps=station.pieces.filter(o=>o.role==='pump')
  return {a,events,count,run,station,pumps,first:kind=>events.find(e=>e.kind===kind)}
}
const burning=s=>s.station.jets.length>0

// From the open side of the forecourt, at the height of a pump.
function aimAt(pump,distance,from=vec(0,0,-1)){
  const origin=pump.p.clone().addScaledVector(from,distance)
  return {origin,dir:pump.p.clone().sub(origin).normalize()}
}
// The pump on the street side that no customer hides.
const front=s=>s.pumps.slice().sort((a,b)=>a.p.z-b.p.z||a.p.x-b.p.x)[0]

for(const [name,weapon,ticks] of [['an explosive bolt',0,1],['the arc cutter',1,40],['a gravity well',2,1],['a meteor',3,1],['machine gun fire',4,40]]){
  test(`${name} shears a pump and sets it alight`,t=>{
    const s=scene(t),shot=aimAt(front(s),7)
    s.run(ticks*dt,()=>burning(s),{...shot,weapon,fire:true})
    s.run(6,()=>burning(s),{...shot,weapon})
    assert.ok(burning(s),'no pump burns')
    const burn=s.first('petrolBurn')
    assert.ok(burn.size>0&&burn.obj===s.station.jets[0],'the jet is not reported')
    assert.ok(s.count('fire')>0,'nothing burns on the ground')
  })
}

test('a grabbed pump and a crashing car do the same',t=>{
  const s=scene(t),pump=front(s),two=s.a.petrol[1]
  const other=two.pieces.filter(o=>o.role==='pump').sort((a,b)=>a.p.x-b.p.x||b.p.z-a.p.z)[0]
  const {origin,dir}=aimAt(pump,4)
  assert.ok(s.a.grab(origin,dir)&&s.a.held===pump,'the pump cannot be grabbed')
  assert.equal(s.station.jets.length,1)
  // One of its own customers rams a pump of the second station.
  const car=s.a.cars.find(c=>c.kind!=='tanker'&&c.p.distanceTo(two.p)<20)
  s.a.activate(car)
  car.body.setTranslation(vec(other.p.x-4.6,car.p.y,other.p.z),true)
  car.body.setRotation(rot(0,-Math.PI/2),true)
  car.body.setLinvel(vec(17),true)
  s.run(1,()=>two.jets.length>0)
  assert.ok(two.jets.length>0,'the crash left the pump standing')
})
test('debris that falls on a pump shears it',t=>{
  const s=scene(t),pump=front(s)
  s.a.addRubble({p:pump.p.clone().add(vec(0,1.9,0)),q:ID.clone(),s:vec(.8,.8,.8),kind:'rubble',active:true,rubble:true,mass:1.2,
    parts:[]},vec(0,-16,0))
  s.run(1.5,()=>burning(s))
  assert.ok(burning(s))
})

test('the fire takes three to eight seconds to the tanks',t=>{
  for(const seed of [71,72,73]){
    const s=scene(t,seed)
    s.a.activate(s.pumps[0])
    s.run(9,()=>!s.station.alive)
    const wait=s.first('petrolBlast')?.at-s.first('petrolBurn').at
    assert.ok(wait>=2.95&&wait<8.1,`${wait}`)
    assert.ok(s.station.jets.every(j=>j.out),'a jet burns on without fuel')
  }
})
test('a strong hit reaches the tanks at once, one from afar does not',t=>{
  const s=scene(t),far=s.station.tank.clone().add(vec(0,1,-34))
  s.a.blast(far,13)
  s.run(1)
  assert.ok(s.station.alive&&!burning(s))
  s.a.blast(s.pumps[1].p.clone().add(vec(1.5,0,0)),13)
  s.run(.5,()=>!s.station.alive)
  assert.ok(!s.station.alive)
})
test('a small charge on the fillers is enough',t=>{
  const s=scene(t)
  s.a.blast(s.station.fill.clone().setY(.4),4)
  s.run(.5,()=>!s.station.alive)
  assert.ok(!s.station.alive)
})

test('the tanks tear the station apart, dig a crater and set the cars alight',t=>{
  const s=scene(t),car=s.a.cars.filter(c=>c.kind!=='tanker').sort((a,b)=>a.p.distanceTo(s.station.tank)-b.p.distanceTo(s.station.tank))[0]
  s.a.activate(s.pumps[0])
  s.run(9,()=>!s.station.alive)
  const loose=s.station.pieces.filter(o=>o.active&&o.body)
  assert.ok(loose.length>20&&loose.length<=45,`${loose.length} loose pieces`)
  const canopy=loose.filter(o=>o.role==='canopy'),column=loose.find(o=>o.role==='column')
  assert.equal(canopy.length,8)
  assert.ok(canopy.every(o=>o.body.linvel().y>2),'the canopy is not lifted')
  assert.ok(column,'the columns stay')
  s.run(.2)
  assert.equal(s.a.craters.list.length,1)
  assert.ok(s.a.streetHeight(s.station.tank)<-1.5)
  s.run(4)
  assert.ok(car.wrecked,'the nearest car did not explode')
  assert.ok(s.count('blast')>=3)
  assert.equal(s.count('petrolBlast'),1)
})

test('a tanker over the fillers goes up with the tanks, a far station does not',t=>{
  const s=scene(t),[one,two]=s.a.petrol,tanker=s.a.cars.find(c=>c.kind==='tanker')
  one.due=0;s.a.leaks.add(one)
  s.run(3)
  assert.ok(!one.alive&&tanker.wrecked,'the tanker at the fillers survived')
  assert.ok(two.alive&&!s.a.leaks.has(two))
})
test('stations next to each other light one another',t=>{
  const s=scene(t),[one,two]=s.a.petrol
  two.tank.copy(one.tank).add(vec(-45,0,0))
  s.a.activate(s.pumps[0])
  s.run(9,()=>!one.alive)
  assert.ok(two.alive)
  s.run(1.5,()=>!two.alive)
  assert.ok(!two.alive)
  assert.equal(s.a.score.counts.petrol,2)
})

test('a station counts once, and only when the player had a hand in it',t=>{
  const s=scene(t),[one,two]=s.a.petrol
  s.a.activate(s.pumps[0])
  s.a.unpaid=true
  s.a.activate(two.pieces.find(o=>o.role==='pump'))
  s.a.unpaid=false
  s.run(9,()=>!one.alive&&!two.alive)
  assert.ok(!one.alive&&!two.alive)
  assert.equal(s.a.score.counts.petrol,1)
  const total=s.a.score.total
  s.a.blast(one.tank.clone().setY(1),13)
  s.run(.5)
  assert.equal(s.a.score.counts.petrol,1)
  assert.ok(total>=3500)
})

// An untouched car that goes up while a disaster rages counts for nobody, but these do not
// go up because of that.
test('the cars that a station takes with it belong to whoever has set it alight',t=>{
  for(const unpaid of [true,false]){
    const s=scene(t),[one]=s.a.petrol,cars=s.a.cars.filter(c=>c.p.distanceTo(one.tank)<20)
    s.a.disasters={upsets:true}
    s.a.unpaid=unpaid
    s.a.activate(s.pumps[0])
    s.a.unpaid=false
    s.run(9,()=>!one.alive)
    s.run(5)
    assert.ok(cars.some(c=>c.kind==='tanker'&&c.wrecked)&&cars.some(c=>c.kind!=='tanker'&&c.wrecked),'they went up')
    assert.deepEqual([...new Set(cars.filter(c=>c.wrecked).map(c=>c.unpaid))],[unpaid])
    assert.equal(s.a.score.counts.traffic>0&&s.a.score.counts.tanker>0,!unpaid)
  }
})

test('columns carry the canopy and walls carry the roof of the shop',t=>{
  const s=scene(t),of=role=>s.station.pieces.filter(o=>o.role===role),loose=role=>of(role).filter(o=>o.active).length
  s.a.activate(of('column')[0])
  assert.equal(loose('canopy'),2)
  s.a.activate(of('column')[1])
  assert.equal(loose('canopy'),8)
  assert.equal(loose('roof'),0)
  for(const o of [...of('wall'),...of('glazing')].filter(o=>o.bay[0]===0))if(!o.active)s.a.activate(o)
  assert.equal(loose('roof'),1)
  // Close fittings fly along, and a tray in the air has no light any more.
  const pump=s.pumps[0],own=pump.parts.length,fittings=pump.streetDetail.length
  s.a.activate(pump)
  assert.ok(fittings>10&&pump.parts.length===own+fittings&&!pump.streetDetail)
  assert.ok(of('canopy').every(o=>o.parts.every(a=>a.mat!==MAT.GLOW)))
})

test('an intact station costs nothing: no body, no step ever looks at it',t=>{
  const s=scene(t)
  let looks=0
  s.a.petrol=s.a.petrol.map(station=>new Proxy(station,{get(o,key){looks++;return o[key]}}))
  s.run(1)
  assert.equal(looks,0)
  assert.equal(s.a.leaks.size,0)
  assert.ok(s.station.pieces.every(o=>o.collider&&!o.body&&!o.active))
  assert.equal(s.a.active.size,0)
})
