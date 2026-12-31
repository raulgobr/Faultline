import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createPower} from '../src/game/power.js'
import {YARDS,substations} from '../src/game/utilities-yards.js'
import {district} from '../src/game/district.js'
import {lineRoom} from '../src/game/junctions.js'
import {light,updateSignals} from '../src/game/signals.js'
import {TrafficGrid} from '../src/game/traffic.js'
import {MAT,PITCH,ID,vec} from '../src/game/common.js'

function scene(city={}){
  const events=[],arena={time:0,objects:city.props??[],city:{props:[],towers:[],structures:[],...city},trafficGrid:new TrafficGrid(),
    emit:(kind,p,size)=>events.push({kind,size})}
  return {arena,events,power:arena.power=createPower(arena),count:kind=>events.filter(e=>e.kind===kind).length}
}
const empty=()=>{const city={props:[],fixed:[],towers:[],structures:[]};substations(city);return city}

test('three substations stand on free ground, and only in the city with its new districts',()=>{
  const old=district(),city=empty()
  assert.equal(old.substations,undefined)
  assert.equal(city.substations.length,3)
  for(const {x,z,yaw} of YARDS){
    const turned=Math.abs(Math.sin(yaw))>.5,w=turned?5.2:2.1,d=turned?2.1:5.2
    const hits=(o,s)=>Math.abs(o.x-x)<w+s.x*.5&&Math.abs(o.z-z)<d+s.z*.5
    assert.ok(!old.props.some(o=>hits(o.p,o.kind==='tree'?vec(1.6,1,1.6):o.s)),`something stands in the yard at ${x}, ${z}`)
    assert.ok(!old.towers.some(b=>hits(b,{x:b.w,z:b.d})),'a building stands in the yard')
    // Streets are 15 m wide and stay clear.
    const near=(v,half)=>Math.abs(v-Math.round(v/PITCH)*PITCH)-half
    assert.ok(near(x,w)>7.4||near(z,d)>7.4,'the yard is in the street')
  }
})

test('a substation that loses one of its transformers darkens a quarter for good',()=>{
  const city=empty(),{arena,power,count}=scene(city),[west]=city.substations
  assert.ok(west.units.length===2&&west.units.every(o=>o.kind==='transformer'))
  west.units[1].uprooted()
  assert.ok(!power.lit(-28,-28)&&!power.lit(-196,-196))
  assert.ok(power.lit(28,28)&&power.lit(-28,28)&&power.lit(-28,-588))
  west.units[0].uprooted()
  assert.equal(count('transformerBlow'),1)
  arena.time=9999;power.step()
  assert.ok(!power.lit(-28,-28),'the quarter came back on its own')
})

test('the whole city goes dark when the halls of its power station come down',()=>{
  const hall=z=>({area:'power',place:'Turbine hall',x:534,z,rows:Array(5).fill(0)}),halls=[hall(-470),hall(-436),hall(-400)]
  const {arena,power,count}=scene({towers:halls}),run=()=>{arena.time+=1;power.step()}
  const [station]=power.sources
  assert.ok(power.sources.length===1&&station.kind==='station'&&station.alive&&Math.abs(station.p.x-534)<1)
  run()
  halls[0].rows.length=0;run()
  assert.ok(power.lit(28,28)&&station.alive,'one of three halls is enough')
  halls[1].rows.length=1;run()
  const dark=power.cells.reduce((n,c)=>n+!c,0)
  assert.ok(!station.alive&&dark>64*64*.9&&dark<64*64,'no generator has started')
  run();run()
  assert.equal(count('powerDown'),1)
  assert.equal(count('transformerBlow'),1)
})

test('the traffic lights around a dark block go out and come back with the power',()=>{
  const lens=param=>({param,signal:true,shape:'drum',s:vec(.2,.1,.2),color:0,mat:0})
  const lamp=(x,z)=>({kind:'lamp',p:vec(x,4,z),q:ID,parts:[lens(0),lens(1),lens(2)]})
  const dark=[lamp(8,8),lamp(48,48),lamp(-8,64)],other=lamp(-104,-104),{arena,power}=scene()
  const lamps=[...dark,other],glows=o=>o.parts.some(a=>a.mat===MAT.GLOW)
  updateSignals(lamps,3,power)
  assert.ok(lamps.every(glows))
  power.cut(28,28)
  updateSignals(lamps,3.1,power)
  assert.ok(!dark.some(glows),'a light still burns at a corner of the dark block')
  assert.ok(glows(other))
  arena.time=241;power.step()
  updateSignals(lamps,3.2,power)
  assert.ok(lamps.every(glows),'the lights stay out')
  assert.equal(arena.trafficGrid.power===power,true,'drivers do not know')
})

test('drivers halt at a dead light before they go on in turn',()=>{
  const {arena,power}=scene(),grid=arena.trafficGrid
  // Northward on the street at x=0, two seconds into its green phase.
  let time=0
  while(light(time,0,0,0)!==2||light(time+4,0,0,0)!==2)time+=.25
  const car={sign:1,axis:0,street:0,velocity:9,p:vec(1.9,0,-12),q:ID,s:vec(1.8,1.4,4.4),denied:0,refused:0,peers:[],slot:0,turn:null}
  const room=(gap,t)=>lineRoom(car,0,gap,-gap,'z','x',t,3,grid,.1,1/60)
  assert.equal(room(6,time),Infinity,'green, and the street is empty')
  power.cut(28,28)
  assert.equal(room(6,time),6,'runs a dead light')
  assert.equal(room(.4,time),.4,'still rolling')
  car.velocity=0
  room(.4,time)
  assert.equal(room(.4,time+.2),.4,'did not look around')
  assert.equal(room(.4,time+1),Infinity,'never goes on')
})
