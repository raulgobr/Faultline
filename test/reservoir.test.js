import test from 'node:test'
import assert from 'node:assert/strict'
import {Arena} from '../src/game/arena.js'
import {Physics} from '../src/game/physics.js'
import {createSystems,closeSystems,hearSystems} from '../src/game/systems.js'
import {vec} from '../src/game/common.js'
import {blame} from '../src/game/score.js'
import {groundAt,lakeAt,waterPoint} from '../src/game/world.js'
import {LEVEL} from '../src/game/reservoir-plan.js'

await Physics.ready()
const STEP=1/60,north=vec(0,0,-1)

// Stillwater Dam alone, with somebody who looks at it from the valley.
function dam(t,eye=vec(590,34,-1250)){
  const heard=[]
  const a=new Arena('free',(kind,p,size,dir,obj)=>{
    heard.push(kind)
    if(a?.listeners)hearSystems(a,kind,p,size,dir,obj)
  },false,{areas:['reservoir']})
  a.viewer=eye
  createSystems(a,null)
  t.after(()=>{closeSystems(a);a.dispose?.()})
  const run=seconds=>{for(let i=0;i<seconds*60;i++)a.step(STEP,{origin:eye,dir:north})}
  return {a,r:a.reservoir,heard,run}
}
const hit=({a,r},k,row)=>a.structures.blast(r.faceOf({k,row}),9.65,1,null,null)

test('the wall stands, closes the gorge from rock to rock and holds a lake',t=>{
  const {a,r}=dam(t)
  assert.equal(r.state,'whole')
  assert.equal(r.broken,false)
  assert.equal(r.level,LEVEL)
  assert.ok(r.depthAt(505,-1480)>12,'deep in the middle: '+r.depthAt(505,-1480))
  assert.equal(r.depthAt(560,-1180),0)
  // Along the crest nobody can look through between the wall and the rock. Trees in the valley do not count.
  const seen=(x,z)=>{
    const on=a.physics.ray(vec(x,20,z),north,1420+z)
    return on?.obj?.kind==='tree'&&on.p.z>-1400?seen(x,on.p.z-2):on
  }
  for(let x=455;x<=555;x+=2){
    const on=seen(x,-1280)
    const rock=[...Array(140).keys()].some(d=>groundAt(x,-1280-d)>20)
    assert.ok(on?.obj?.structure===r.dam||rock,'a gap at x='+x)
  }
})

test('a few bolts leave marks, many crack it, and then it breaks by itself',t=>{
  const d=dam(t),{r,run,heard}=d
  for(let i=0;i<5;i++)hit(d,i%3-1,2)
  run(1)
  assert.equal(r.state,'whole')
  assert.ok(r.hurt>.2,'it feels them: '+r.hurt)
  let shots=5
  for(;shots<60&&r.state==='whole';shots++){
    hit(d,shots%5-2,2+shots%2)
    run(.1)
    r.inspect()
  }
  assert.equal(r.state,'cracked')
  assert.ok(shots>12,'after '+shots+' bolts')
  assert.ok(heard.includes('damCrack')&&heard.includes('notice'))
  assert.ok(r.jets.length>=3)
  assert.equal(heard.includes('damBreak'),false)
  run(11)
  assert.ok(heard.includes('damBreak'))
  assert.equal(r.dam.down,true)
})

test('nothing is calculated as long as the wall stands',t=>{
  const {a,r,run}=dam(t,vec(0,2,0)),{field}=r,before=field.revision,bodies=a.physics.scene.bodies.len()
  run(2)
  assert.equal(field.awake,false)
  assert.equal(field.revision,before)
  assert.equal(r.waters.busy,false)
  assert.equal(r.wave.things.length,0)
  assert.equal(a.physics.scene.bodies.len(),bodies)
})

test('a shot down into the lake meets its surface and not the sea',t=>{
  const {r}=dam(t),p=waterPoint(vec(505,60,-1460),vec(0,-1,-.4).normalize(),200)
  assert.ok(p&&Math.abs(p.y-r.level)<.05,'at '+p?.y)
  assert.equal(waterPoint(vec(700,60,-1300),vec(0,-1,0),200),null)
})

test('the lake of the next run stays when the last run ends',t=>{
  const last=dam(t).a,next=dam(t).a
  closeSystems(last)
  assert.ok(next.reservoir.level===LEVEL)
  assert.equal(lakeAt(505,-1480),LEVEL)
  closeSystems(next)
  assert.equal(lakeAt(505,-1480),-Infinity)
})

test('the lake shoots through a single hole at once, and the wall goes within seconds',t=>{
  const d=dam(t),{a,r,run}=d,block=r.blocks.find(b=>b.k===0&&b.row===2)
  run(.5)
  a.structures.strike(block.m,1e4)
  run(.5)
  assert.equal(r.state,'cracked')
  assert.ok(r.jets.some(j=>j.k===0&&j.row===2&&j.size>1.4),'water from the hole')
  run(4)
  assert.ok(r.field.awake,'the lake runs out')
  assert.ok(r.depthAt(508,-1320)>1,'below the wall: '+r.depthAt(508,-1320))
})

// Three blocks out of the wall at once, by the player or by somebody else.
function breakIt(t,mine){
  const d=dam(t),{a,r,run}=d,before=a.score.total
  blame(a,!mine,()=>{for(const b of r.blocks)if(b.row===2&&Math.abs(b.k)<2)a.structures.strike(b.m,1e4)})
  run(9)
  assert.equal(r.state,'running')
  assert.equal(r.dam.down,true)
  assert.equal(!!a.unpaid,false)
  return a.score.total-before
}
test('who breaks the wall has the points for it',t=>{
  const points=breakIt(t,true)
  assert.ok(points>=2500,'points '+points)
})
test('nobody has points for a wall that an earthquake or the army broke',t=>{
  assert.equal(breakIt(t,false),0)
})
