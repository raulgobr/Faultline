import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Arena} from '../src/game/arena.js'
import {Crowd} from '../src/game/crowd.js'
import {Score} from '../src/game/score.js'
import {Physics,stepSize as dt} from '../src/game/physics.js'
import {advanceHazards} from '../src/game/hazards.js'
import {vec,rot,ID,FORWARD} from '../src/game/common.js'

function fixture(){
  const arena={city:{towers:[]},score:new Score(),cars:[],active:new Set(),falling:[],response:{units:[]}}
  const crowd=arena.crowd=new Crowd(arena)
  while(crowd.people.length)crowd.remove(crowd.people.length-1)
  return arena
}

function piece(p,v,s=vec(.2,.2,.2)){
  return {p,q:ID,s,mass:.08,beforeV:v,beforeW:vec(),active:true}
}

test('a fast fragment crosses a whole capsule in one tick, including at a grid boundary',()=>{
  const a=fixture()
  const person=a.crowd.add(vec(12,0,12),'patrol')
  const safe=a.crowd.add(vec(12,0,12.6))
  const upstairs=a.crowd.add(vec(12,4,12))
  a.active.add(piece(vec(13,1,12),vec(120)))
  a.active.add(piece(vec(11,1,12),vec(-120)))
  advanceHazards(a,dt)
  assert.ok(person.dead&&person.v.x>0&&person.v.x<=19)
  assert.ok(!a.crowd.armed.has(person))
  assert.ok(!safe.dead&&!upstairs.dead)
  advanceHazards(a,dt)
  assert.equal(a.score.fatalities.officer,1)
  assert.equal(a.score.total,0)
})

test('gently held props, slow impacts, sleeping rubble and tiny chips are harmless',()=>{
  const a=fixture(), person=a.crowd.add(vec())
  const held={...piece(vec(0,1),vec(32)),grip:{swing:vec(7.5)}}
  a.held=held
  a.active.add(held)
  a.active.add({...piece(vec(0,1),vec(24)),mass:.003})
  a.active.add({...piece(vec(0,1),vec(3)),mass:65})
  a.active.add(piece(vec(0,1),null))
  advanceHazards(a,dt)
  assert.ok(!person.dead)
  a.held=null
  advanceHazards(a,dt)
  assert.ok(person.dead)
})

test('a falling block can graze one shoulder while missing another just outside its rounded contact radius',()=>{
  const a=fixture()
  const close=a.crowd.add(vec(1.22,0,1.22))
  const clear=a.crowd.add(vec(-1.29,0,-1.29))
  close.style.size=clear.style.size=1
  a.active.add(piece(vec(0,1),vec(0,-28),vec(2,2,2)))
  advanceHazards(a,dt)
  assert.ok(close.dead&&!clear.dead)
})

test('a diagonally thrown beam only hits along its length, including airborne pedestrians',()=>{
  const a=fixture()
  const hit=a.crowd.add(vec(3,8,-3))
  const miss=a.crowd.add(vec(3,8,3))
  const below=a.crowd.add(vec(3,0,-3))
  hit.airborne=miss.airborne=true
  const beam=piece(vec(0,9),vec(0,-11),vec(10,.25,.25))
  beam.q=rot(0,Math.PI/4)
  a.active.add(beam)
  advanceHazards(a,dt)
  assert.ok(hit.dead&&!miss.dead&&!below.dead)
})

test('tipping towers strike with their moving edge and preserve cut openings and stationary supports',()=>{
  const a=fixture(), crowd=a.crowd
  const edge=crowd.add(vec(10,0,0),'engine')
  const open=crowd.add(vec(10,0,2.7))
  const foot=crowd.add(vec())
  const s={p:vec(0,1),q:rot(0,0,-Math.PI/2),s:vec(1,24,8),velocity:vec(),
    hulls:[{s:vec(1,24,2),p:vec(),q:ID}],axis:vec(0,0,-1),spin:1.2,hanging:{}}
  a.falling.push(s)
  advanceHazards(a,dt)
  assert.ok(!edge.dead)
  s.hanging=null
  advanceHazards(a,dt)
  assert.ok(edge.dead&&!open.dead&&!foot.dead)
  assert.equal(a.score.fatalities.firefighter,1)
  const chunk=piece(vec(10,2.5,2.7),vec(0,-6),vec(2,2,2))
  chunk.mass=18
  a.active.add(chunk)
  advanceHazards(a,dt)
  assert.ok(open.dead)
})

test('ordinary traffic yields harmless contact, speeding cars and emergency units strike along their actual heading',()=>{
  const a=fixture()
  const person=a.crowd.add(vec(2.2,0,0))
  const side=a.crowd.add(vec(0,0,2),'apc')
  const car={s:vec(2,1.6,4.4),q:rot(0,-Math.PI/2),p:vec(0,.8),velocity:10}
  a.cars.push(car)
  advanceHazards(a,dt)
  assert.ok(!person.dead)
  car.velocity=16
  advanceHazards(a,dt)
  assert.ok(person.dead&&person.v.x>0&&!side.dead)
  a.response.units.push({...car,q:ID,v:vec(0,0,14),speed:14,hp:100})
  advanceHazards(a,dt)
  assert.ok(side.dead&&side.v.z>0)
  assert.equal(a.score.fatalities.trooper,1)
})

test('hazards only visit populated cells within reach, even with hundreds of moving bodies',()=>{
  const a=fixture()
  const far=a.crowd.add(vec(150,0,150))
  Object.defineProperty(far,'p',{get(){assert.fail('read a distant actor')}})
  for(let i=0;i<200;i++)a.active.add(piece(vec(i%15,1,i%12),vec(30)))
  advanceHazards(a,dt)
})

test('a real rigid-body car hits a pedestrian after the solver, with no incidental casualties at startup',async()=>{
  await Physics.ready()
  const a=new Arena()
  try{
    const crowd=a.crowd=new Crowd(a)
    const input={origin:vec(4,45,92),dir:FORWARD}
    for(let i=0;i<120;i++){
      a.step(dt,input)
      crowd.step(dt,input.origin)
    }
    assert.ok(crowd.people.every(p=>!p.dead))
    const car=a.cars.find(c=>c.kind==='car'&&!c.speed)
    a.activate(car)
    // Drop the car onto an open stretch of road, clear of queued traffic.
    car.body.setTranslation(vec(0,1.3,32),true)
    car.body.setRotation(ID,true)
    car.body.setLinvel(vec(0,-4,-70),true)
    const person=crowd.add(vec(0,0,28))
    for(let i=0;i<4;i++)a.step(dt,input)
    assert.ok(person.dead&&person.v.z<0)
    assert.equal(a.score.fatalities.civilian,1)
  }finally{a.dispose()}
})
