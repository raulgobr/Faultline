import test from 'node:test'
import assert from 'node:assert/strict'
import {yard,vec} from '../tools/steel-yard.mjs'
import {timberHouse} from '../src/game/areas/hills-houses.js'
import {MAST,barn,mast,wires} from '../src/game/areas/hills-works.js'
import {church} from '../src/game/areas/hills-centre.js'
import {nameOf,recipes} from '../src/game/audio-recipes.js'
import {MAT} from '../src/game/common.js'
import {Tornado} from '../src/game/tornado.js'

// How the light structures of Fernhill come down, each on an empty yard.
const at=(def,x=0,z=0)=>({name:'',category:'structure',x,y:0,z,yaw:0,...def})
const house=(form='cottage')=>at({name:'House',members:timberHouse(form,'white').members})
const standing=s=>s.members.filter(m=>m.standing).map(m=>m.id)
const break_=(sys,m,dir=vec(0,0,-1))=>sys.strike(m,1000,m.p.clone(),dir)

test('a house stands by itself and costs nothing until somebody comes',async t=>{
  const {a,s,run}=await yard(t,[house(),{...house('colonial'),x:30}])
  const bodies=a.physics.scene.bodies.len()
  run(1)
  assert.ok(s.list.every(h=>standing(h).length===h.members.length))
  assert.equal(a.physics.scene.bodies.len(),bodies)
  assert.equal(a.active.size,0)
})
test('one bolt blows a wall of a house into panels and leaves the rest standing',async t=>{
  const {a,s,run}=await yard(t,[house()]),[h]=s.list,front=h.ids.get('fl')
  a.blast(front.p.clone().add(vec(0,0,.4)),9.65)
  run(2)
  const left=standing(h)
  assert.ok(!left.includes('fl')&&!left.includes('porch'),left.join(' '))
  assert.ok(left.includes('bl')||left.includes('br'),'the back is still there: '+left.join(' '))
  assert.ok(left.length>=4&&left.length<=h.members.length-4,left.join(' '))
  assert.ok(s.wrecks.size+a.rubble.size>=4,`${s.wrecks.size} panels and ${a.rubble.size} bits`)
})
test('a bolt in the living room blows out the front and the back',async t=>{
  const {a,s,run}=await yard(t,[house()]),[h]=s.list
  a.blast(vec(0,1.5,0),9.65)
  run(2)
  // The end of a wall may still stand, but nothing carries a roof any more.
  assert.ok(!standing(h).some(id=>/^(fl|fr|bl|br|inside|roof\w*)$/.test(id)),standing(h).join(' '))
  assert.ok(standing(h).includes('chimney'),'brick holds')
})
test('walls of boards break into boards and sound like it, steel does not',async t=>{
  const {a,s,events}=await yard(t,[house(),at({name:'Mast',members:mast().members},60)]),[h,m]=s.list
  break_(s,h.ids.get('bl'))
  const boards=[...a.rubble].filter(o=>o.parts.length===1&&o.parts[0].mat===MAT.WOOD&&o.s.z>o.s.y*8)
  assert.ok(boards.length>=2,boards.length+' boards')
  const told=events.find(e=>e.kind==='steelBreak')
  assert.equal(nameOf(told.kind,told.obj),'timberBreak')
  assert.ok(recipes.timberBreak,'there is a sound of that name')
  assert.equal(nameOf('steelBreak',m.members[0]),'steelBreak')
})
test('the roof stays on two of its walls and comes down with the next',async t=>{
  const {s,run}=await yard(t,[house()]),[h]=s.list
  break_(s,h.ids.get('fl'))
  run(.2)
  assert.ok(h.ids.get('roofL').standing,'gable and partition still carry it')
  break_(s,h.ids.get('inside'))
  run(.2)
  assert.ok(!h.ids.get('roofL').standing)
  assert.ok(h.ids.get('roofBR').standing,'the other side rests on its own walls')
})
test('the mast falls when a guy is cut',async t=>{
  const {s,run}=await yard(t,[at(mast())]),[m]=s.list
  run(.5)
  assert.equal(standing(m).length,18)
  break_(s,m.ids.get('guy40'),vec(1))
  run(.1)
  assert.ok(!m.ids.get('mast5').standing&&!m.ids.get('mast8').standing)
  assert.ok(m.ids.get('mast4').standing&&m.ids.get('guy10').standing,'the lower part still stands')
  const top=()=>Math.max(...[...s.wrecks].map(w=>w.p.y))
  const before=top()
  // Slowly at first, like a tree.
  run(14)
  assert.ok(top()<before*.35,`the upper part is down, from ${before.toFixed(0)} to ${top().toFixed(0)} m`)
})
test('the mast falls as a whole when its foot goes, and lies far out',async t=>{
  const {a,s,run}=await yard(t,[at(mast())]),[m]=s.list
  break_(s,m.ids.get('mast0'),vec(-1))
  run(.1)
  assert.ok(standing(m).every(id=>id.startsWith('mast0')),standing(m).join(' '))
  run(15)
  const pieces=[...s.wrecks],far=Math.max(...pieces.map(w=>Math.hypot(w.p.x,w.p.z)))
  assert.ok(pieces.every(w=>w.p.y<MAST.high*.2),pieces.map(w=>w.p.y.toFixed(0)).join(' '))
  assert.ok(far>MAST.high*.2,'its head lies '+far.toFixed(0)+' m away')
  assert.ok(a.score.counts.structure===1)
})
test('a pole takes the wires on both sides with it',async t=>{
  const {s,run}=await yard(t,[at(wires(4,30))]),[line]=s.list
  break_(s,line.ids.get('pole1'),vec(1))
  run(.2)
  assert.deepEqual(standing(line).filter(id=>id.startsWith('span')),['span2'])
})
test('the steeple falls with its tower, and the nave stays',async t=>{
  const {s,run}=await yard(t,[at(church())]),[c]=s.list
  break_(s,c.ids.get('tower'),vec(0,0,-1))
  run(.1)
  assert.ok(!c.ids.get('spire').standing&&!c.ids.get('belfry').standing&&c.ids.get('back').standing)
  run(6)
  assert.ok([...s.wrecks].every(w=>w.p.y<9),[...s.wrecks].map(w=>w.p.y.toFixed(1)).join(' '))
})
test('a barn loses a side and keeps its other half',async t=>{
  const {s,run}=await yard(t,[at(barn())]),[b]=s.list
  break_(s,b.ids.get('front'))
  break_(s,b.ids.get('east1'))
  run(.2)
  assert.ok(!b.ids.get('roofeast1').standing&&b.ids.get('roofeast0').standing&&b.ids.get('roofwest1').standing,standing(b).join(' '))
})
test('a tornado takes a house apart from the roof down and carries the panels away',async t=>{
  const {a,run}=await yard(t,[house(),{...house('ranch'),x:120}]),[h,far]=a.structures.list
  const storm=new Tornado(a,{eye:vec(0,1.7,150)},{at:vec(-30,0,0),wide:30})
  const order=[],high=new Set()
  // It stands over the house, at full strength.
  storm.age=20
  storm.walk=()=>storm.p.set(2,0,1)
  for(let i=0;i<60*6;i++){
    storm.step(1/60)
    run(1/60)
    for(const m of h.members)if(!m.standing&&!order.includes(m.id))order.push(m.id)
    for(const w of a.structures.wrecks)if(w.p.y>9)high.add(w)
  }
  assert.ok(/^roof/.test(order[0]),order.join(' '))
  assert.ok(h.members.filter(m=>m.standing).length<=3,standing(h).join(' '))
  assert.ok(high.size>=3,high.size+' panels in the air')
  assert.ok(far.members.every(m=>m.standing),'the house down the road is whole')
})
