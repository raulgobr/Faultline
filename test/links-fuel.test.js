import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Arena} from '../src/game/arena.js'
import {Craters} from '../src/game/craters.js'
import {Score} from '../src/game/score.js'
import {Physics,stepSize as dt} from '../src/game/physics.js'
import {TrafficGrid,traffic} from '../src/game/traffic.js'
import {petrolStations} from '../src/game/petrol-lots.js'
import {openStations} from '../src/game/petrol.js'
import {swiftness} from '../src/game/transit.js'
import {DRY,Lifelines,SHARE} from '../src/game/lifelines.js'
import {seeded,vec} from '../src/game/common.js'

await Physics.ready()

// The two stations of the old town and a tank farm of twenty vessels.
const works=n=>({gone:0,vessels:Array.from({length:n},()=>({p:vec(),state:0}))})
function scene(t){
  const city={props:[],towers:[],fixed:[],parks:[],bridges:[],expanded:false},events=[]
  petrolStations(city)
  const a=Object.assign(Object.create(Arena.prototype),{
    physics:new Physics(),city,cars:traffic(city).filter(()=>false),objects:[],score:new Score(),
    emit:(kind,p,size,dir,obj)=>events.push({kind,obj}),time:0,random:seeded(71),
    trafficGrid:new TrafficGrid(car=>a.activate(car)),active:new Set(),rubble:new Set(),changed:new Set(),ruinOwners:new Set(),settling:new Set(),
    strikes:[],projectiles:[],wells:[],meteors:[],bridges:[],lamps:[],ruins:[],falling:[],cooldowns:Array(8).fill(0),heat:0,overheat:0,cutDelay:0,
    unitImpacts:new WeakMap(),revision:0,ruinRevision:0,salvos:0,held:null,beam:null
  })
  t.after(()=>a.dispose())
  a.craters=new Craters(a)
  openStations(a)
  a.setupColliders()
  a.refinery=works(20)
  const lines=new Lifelines(a)
  a.response={player:{eye:vec(0,60,0)},lines,event(){},damage(){},step(){lines.step()}}
  // The farm is looked for once, as soon as a run has structures. Here it needs none.
  a.structures={list:[]}
  lines.step()
  a.structures=null
  const run=seconds=>{for(let i=0;i<seconds/dt;i++)a.step(dt,{origin:vec(0,60,0),dir:vec(0,1,0)})}
  const wait=seconds=>{for(let i=0;i<seconds;i++){a.time+=1;lines.step()}}
  const news=()=>events.filter(e=>e.kind==='notice').map(e=>e.obj.text)
  return {a,lines,run,wait,news,count:kind=>events.filter(e=>e.kind===kind).length}
}

test('with most of Cinder Point gone the stations run dry two minutes later, and only burn',t=>{
  const {a,lines,run,wait,news,count}=scene(t),[station]=a.petrol,[pump]=station.pieces.filter(o=>o.role==='pump')
  a.refinery.gone=20*SHARE-1
  wait(200)
  assert.ok(!lines.dead('fuel')&&!station.dry)
  a.refinery.gone++
  wait(DRY-5)
  assert.ok(lines.dead('fuel')&&!station.dry)
  assert.deepEqual(news(),['Cinder Point burns'])
  wait(10)
  assert.ok(a.petrol.every(s=>s.dry))
  assert.deepEqual(news(),['Cinder Point burns','Petrol stations are dry'])
  a.activate(pump)
  a.blast(station.tank.clone().setY(1),14)
  run(12)
  assert.ok(count('fire')>0,'nothing burns')
  assert.equal(count('petrolBlast'),0)
  assert.ok(station.alive)
})
test('a station that leaks already still blows up',t=>{
  const {a,run,wait,count}=scene(t),[station]=a.petrol,[pump]=station.pieces.filter(o=>o.role==='pump')
  a.refinery.gone=20
  wait(DRY-1)
  a.activate(pump)
  run(12)
  assert.ok(!station.dry&&a.petrol[1].dry)
  assert.equal(count('petrolBlast'),1)
})
test('tanks, carriers and trucks take a third longer on their way then, the police do not',()=>{
  const u={kind:'truck',route:{out:false},p:vec(0,1,-600)},arena={trafficGrid:{player:{eye:vec()}},refinery:works(10),structures:{list:[]},
    petrol:[],time:0,emit(){},response:{player:{eye:vec()}}}
  const lines=arena.response.lines=new Lifelines(arena),pace=kind=>swiftness(arena,{...u,kind})
  const before=pace('truck')
  arena.refinery.gone=6
  lines.step()
  for(const kind of ['truck','tank','apc'])assert.ok(Math.abs(before/pace(kind)-1.3)<1e-6,kind)
  for(const kind of ['patrol','engine','ambulance'])assert.equal(pace(kind),before)
})
