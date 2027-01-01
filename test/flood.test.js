import test from 'node:test'
import assert from 'node:assert/strict'
import {vec} from '../src/game/common.js'
import {Flood,createFlood} from '../src/game/flood.js'
import {FloodField,ROWS} from '../src/game/flood-field.js'
import {CREST,DRAIN,EBB,STAND,arrivalAlong,surfaceAt} from '../src/game/flood-wave.js'
import {WATER} from '../src/game/world.js'

const dt=1/60
// A town of plain blocks on the lattice of the streets. The model of the water
// asks nothing else of a city than its footprints.
function town(gaps=[]){
  const towers=[]
  for(let i=-4;i<4;i++)for(let j=-4;j<4;j++)if(!gaps.includes(`${i},${j}`))
    towers.push({x:(i+.5)*56,z:(j+.5)*56,w:31.2,d:31.2,base:0,rows:[{}]})
  return {towers}
}
function scene(options={},city=town()){
  const cues=[],arena={city,revision:0,time:0,cars:[],objects:[],active:new Set(),viewer:vec(0,1.7,0),emit:(kind,p,size,dir,obj)=>cues.push({kind,p,size,obj})}
  const flood=new Flood(arena,{eye:arena.viewer,dir:vec(0,0,1)})
  assert.ok(flood.start({from:'south',...options}))
  const until=t=>{while(flood.active&&flood.time<t)flood.step(dt)}
  return {arena,flood,cues,until}
}
// The first moment at which water stands there.
function reached(flood,x,z){
  while(flood.active&&flood.depthAt(x,z)<.5)flood.step(dt)
  return flood.time
}

test('nothing happens before the start, and nobody pays for it',()=>{
  const flood=createFlood({city:town(),emit(){throw new Error('no event')}},null)
  flood.step(dt)
  assert.equal(flood.active,false)
  assert.equal(flood.field,null)
  assert.equal(flood.depthAt(0,0),0)
  assert.equal(flood.hud(),null)
})

test('sirens and a notice come first, then the sea draws back from the quays',()=>{
  const {flood,cues,until}=scene()
  assert.deepEqual(cues.map(c=>c.kind),['floodWarning','notice'])
  assert.match(cues[1].obj.sub,/south/)
  assert.ok(Math.abs(flood.levelAt(0,300)-WATER)<.05)
  until(10)
  assert.ok(flood.levelAt(0,300)<WATER-2.5,`${flood.levelAt(0,300)}`)
  assert.equal(flood.depthAt(0,0),0)
})

test('the front arrives in the street when the card says so, about 13 m/s fast',()=>{
  const {flood,until}=scene()
  until(12)
  const promised=flood.time+flood.hud().timer
  const far=reached(flood,0,140),near=reached(flood,0,0)
  assert.ok(Math.abs(near-promised)<2.5,`${near} instead of ${promised}`)
  assert.ok(near>30&&near<46,`${near}`)
  const speed=140/(near-far)
  assert.ok(speed>9.5&&speed<14.5,`${speed} m/s`)
})

test('the crest is about 7 m high in a street that runs with the wave',()=>{
  const {flood}=scene()
  reached(flood,0,0)
  let top=0
  for(let i=0;i<360;i++){
    flood.step(dt)
    top=Math.max(top,flood.depthAt(0,0))
  }
  assert.ok(top>5.2&&top<8.6,`${top}`)
})

test('behind a building the water comes later and stands lower',()=>{
  const {flood}=scene()
  // In the middle of the cross street behind a block, and in the street
  // beside it at the same distance from the sea.
  const lee=[28,2],open=[0,2]
  const first=reached(flood,...open)
  const later=reached(flood,...lee)
  assert.ok(later-first>.5,`${later-first}`)
  let a=0,b=0,peakA=0,peakB=0
  for(let i=0;i<60*40;i++){
    flood.step(dt)
    const p=flood.depthAt(...open),q=flood.depthAt(...lee)
    peakA=Math.max(peakA,p)
    peakB=Math.max(peakB,q)
    if(i<60*15)continue
    a+=p
    b+=q
  }
  assert.ok(peakB<peakA*.85,`${peakB} ${peakA}`)
  assert.ok(b<a*.92,`${b/a}`)
})

test('the streets stand 1 to 2.5 m deep for about 70 seconds, with a current',()=>{
  const {flood}=scene(),out=vec()
  const start=reached(flood,0,0)
  let wet=0,low=9,high=0,slow=9
  while(flood.active){
    flood.step(dt)
    const d=flood.depthAt(0,0)
    if(d>.8)wet+=dt
    if(flood.time>start+18&&flood.phase==='standing'){
      low=Math.min(low,d)
      high=Math.max(high,d)
      slow=Math.min(slow,flood.flowAt(0,0,out).length())
    }
  }
  assert.ok(wet>62&&wet<92,`${wet}`)
  assert.ok(low>.95&&high<2.75,`${low} to ${high}`)
  assert.ok(slow>.7,`${slow}`)
})

test('the current runs with the wave and back to the sea when it drains',()=>{
  const {flood,until}=scene(),out=vec()
  reached(flood,0,0)
  assert.ok(flood.flowAt(0,0,out).z<-6)
  until(flood.ebb+8)
  assert.ok(flood.depthAt(0,0)>.2)
  assert.ok(flood.flowAt(0,0,out).z>1.5,`${out.z}`)
})

test('everything drains after two and a half minutes, and mud stays behind',()=>{
  const {flood}=scene()
  while(flood.active)flood.step(dt)
  const all=flood.time||0
  assert.equal(flood.depthAt(0,0),0)
  assert.equal(flood.field,null)
  assert.equal(flood.hud(),null)
  assert.equal(all,0)
  assert.ok(flood.mud>.95)
  const longest=arrivalAlong(0)+STAND+DRAIN+EBB
  assert.ok(longest>130&&longest<160,`${longest}`)
  for(let i=0;i<60*200;i++)flood.step(dt)
  assert.equal(flood.mud,0)
})

test('the harbour is back at its old level when the flood ends',()=>{
  const ebb=100
  assert.ok(Math.abs(surfaceAt(80,1,ebb+DRAIN+EBB,0,ebb)-WATER)<1e-6)
  assert.ok(Math.abs(surfaceAt(-5,1,ebb+DRAIN+EBB,0,ebb)-WATER)<1e-6)
  assert.ok(surfaceAt(1,1,40,0,ebb)>CREST*.9)
})

test('a fallen building lets the water through',()=>{
  const {arena,flood,until}=scene()
  until(5)
  const b=arena.city.towers.find(a=>a.x===28&&a.z===28)
  assert.ok(flood.field.inside(b.x,b.z))
  const before=flood.field.arrival(b.x,b.z)
  b.rows=[]
  arena.revision++
  flood.step(dt)
  assert.ok(!flood.field.inside(b.x,b.z))
  assert.ok(flood.field.arrival(b.x,b.z)<before-1)
})

test('the wave can come from three sides, and never from behind dry land',()=>{
  for(const [from,x,z] of [['east',300,0],['west',-300,0],['south',0,300]]){
    const {flood}=scene({from}),out=vec()
    assert.equal(flood.from,from)
    reached(flood,x,z)
    assert.equal(flood.depthAt(-x,-z),0)
    flood.flowAt(x,z,out)
    assert.ok(out.x*x+out.z*z<0)
  }
  const flood=createFlood({city:town(),emit(){},revision:0},{eye:vec(640,2,0),dir:vec(-1,0,0)})
  flood.start()
  assert.equal(flood.from,'east')
})

test('the map of arrival times is ready before the wave is, in small helpings',()=>{
  const field=new FloodField(town(),'south',vec())
  let steps=0,worst=0
  while(!field.ready){
    const t=performance.now()
    field.advance(ROWS)
    worst=Math.max(worst,performance.now()-t)
    steps++
  }
  assert.ok(steps*dt<3,`${steps*dt} s`)
  // Open water is not held up by anything.
  assert.ok(Math.abs(field.arrival(0,300)-arrivalAlong(-300))<1)
  assert.ok(field.arrival(0,-200)>arrivalAlong(200))
})
