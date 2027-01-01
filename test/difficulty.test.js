import test from 'node:test'
import assert from 'node:assert/strict'
import {vec} from '../src/game/common.js'
import {difficultyOf} from '../src/game/difficulty.js'
import {Response} from '../src/game/response.js'
import {ferryOver} from '../src/game/landing-craft.js'
import {flySortie} from '../src/game/sortie.js'

const limits={easy:[2,3,2],medium:[3,4,3],hard:[4,5,4]}
const kinds=['patrol','tank','fighter']
const active=(r,kind)=>r.units.filter(u=>u.kind===kind&&u.hp>0&&!u.leaving)
const counts=r=>kinds.map(k=>active(r,k).length)

function scene(difficulty){
  const arena={difficulty,objects:[],ruins:[],landings:[],boats:[],hulks:[],city:{towers:[]},ruinRevision:0,time:0,score:{},
    emit(){},remove(u){u.body=null},
    physics:{ray:()=>null,attach(u){u.body={setNextKinematicTranslation(){},setNextKinematicRotation(){}}}}}
  const player={eye:vec(0,2,0),yaw:0,velocity:vec()}
  arena.response=new Response(arena,player)
  return arena.response
}

function fill(r,level){
  r.fix(level)
  r.coolAt=Infinity
  for(let i=0;i<32;i++){
    r.reinforcements()
    // Keep the arrival lanes clear, without driving a city for every wave.
    const u=r.units.at(-1)
    if(u&&u.kind!=='fighter'&&u.kind!=='helicopter')u.p.set(400,0,500)
    r.arena.time+=1.2
  }
}

test('Easy is the fallback and preserves every original wave and dispatch interval',()=>{
  for(const id of [undefined,null,'__proto__','nonsense','easy']){
    const {label,waves,interval}=difficultyOf(id)
    assert.equal(label,'Easy')
    assert.equal(interval,1.04)
    assert.deepEqual(waves.map(w=>w.total),[0,1,2,4,6,10,14,8])
  }
})

for(const [id,max] of Object.entries(limits)){
  test(id+' dispatch follows the star gates and the limits shown in Settings',()=>{
    const profile=difficultyOf(id)
    assert.deepEqual(kinds.map(kind=>profile[kind]),max)
    const [cars,tanks,jets]=max
    const expected=[[0,0,0],[1,0,0],[cars,0,0],[cars,0,0],[cars,tanks-2,0],
      [cars,tanks-1,0],max,[cars-1,tanks-1,jets-1]]
    for(let stars=0;stars<=7;stars++){
      const r=scene(id)
      fill(r,stars)
      assert.deepEqual(counts(r),expected[stars],stars+' stars')
      assert.equal(r.units.length,profile.waves[stars].total)
    }
    const r=scene(id)
    r.fix(6)
    r.reinforcements()
    assert.equal(r.dispatch,{easy:1.04,medium:.91,hard:.8}[id])
    assert.equal(r.units[0].kind,'fighter')
    r.arena.time=r.dispatch-.01
    r.reinforcements()
    assert.equal(r.units.length,1)
  })

  test(id+' counts units at sea, ignores the garage and replaces a stolen tank only after its cooldown',()=>{
    const r=scene(id),{arena}=r
    arena.garage=kinds.flatMap(kind=>Array.from({length:6},()=>({kind,obj:{kind,hp:100,offDuty:true}})))
    fill(r,6)
    assert.deepEqual(counts(r),max)
    for(const kind of ['patrol','tank'])assert.ok(ferryOver(arena,active(r,kind)[0],r.lastKnown))
    const serial=r.serial
    for(const kind of kinds)assert.ok(r.deploy(kind,r.lastKnown)===null)
    assert.equal(serial,r.serial)
    assert.equal(arena.landings.flatMap(o=>o.cargo).length,2)
    const stolen=active(r,'tank').at(-1)
    r.surrender(stolen)
    arena.time+=14.99
    r.reinforcements()
    assert.equal(active(r,'tank').length,max[1]-1)
    arena.time+=.02
    r.reinforcements()
    assert.deepEqual(counts(r),max)
    assert.equal(arena.garage.length,18)
  })
}

test('changing difficulty calls excess vehicles home, clears the ramp and lets surviving crews continue',()=>{
  const r=scene('hard'),{arena}=r
  fill(r,6)
  r.dispatch=Infinity
  for(const u of r.units){
    if(u.kind==='fighter')u.p.multiplyScalar(.5)
    else if(u.kind!=='helicopter'){
      u.p.set(0,1,-10-u.order)
      u.route=null
      u.stopped=true
      u.speed=0
    }
  }
  const jets=active(r,'fighter'),tank=active(r,'tank').at(-1)
  assert.ok(ferryOver(arena,tank,r.lastKnown))
  for(const id of ['medium','easy']){
    arena.difficulty=id
    r.step(1/60)
    assert.deepEqual(counts(r),limits[id])
    assert.ok(tank.aboard&&tank.leaving&&!tank.offDuty)
    assert.equal(r.level,6)
  }
  assert.ok(jets.slice(0,2).every(u=>u.phase==='run'))
  assert.ok(jets.slice(2).every(u=>u.phase==='home'&&u.leaving))
  tank.aboard.cargo.pop()
  tank.aboard=null
  tank.p.set(0,1,-35)
  tank.route={travel:1,lead:0,ramp:3}
  r.step(0)
  assert.ok(r.units.includes(tank)&&tank.leaving&&!tank.offDuty)
  tank.route.travel=3
  r.step(0)
  assert.ok(!r.units.includes(tank)&&r.parked.includes(tank)&&tank.offDuty)
  assert.equal(r.parked.length,4)
  arena.difficulty='hard'
  r.dispatch=0
  r.reinforcements()
  assert.equal(active(r,'fighter').length,3)
})

test('the extra jets join separate flight paths while the salvo stays at four missiles',()=>{
  const r=scene('hard')
  r.fix(6)
  const jets=Array.from({length:4},()=>r.deploy('fighter',r.lastKnown))
  assert.equal(new Set(jets.map(u=>u.band)).size,4)
  for(const u of jets)for(const v of jets)if(u!==v)assert.ok(u.p.distanceTo(v.p)>90)
  for(const [i,u] of jets.entries()){
    r.arena.time=i*.4
    u.p.set(0,110,-500)
    u.v.set(0,0,150)
    flySortie(r,u,1/60)
  }
  assert.equal(r.missiles.length,4)
  r.arena.time=2
  flySortie(r,jets[0],1/60)
  assert.equal(r.missiles.length,4)
  r.missiles.shift()
  flySortie(r,jets[0],1/60)
  assert.equal(r.missiles.length,4)
  jets[1].hp=0
  const replacement=r.deploy('fighter',r.lastKnown)
  assert.equal(replacement.band,jets[1].band)
  assert.ok(replacement.p.distanceTo(r.lastKnown)>1000)
})

test('all settings keep severity timing, distant misses and player armor',()=>{
  for(const id of Object.keys(limits)){
    const r=scene(id)
    r.report(125)
    assert.equal(r.advance,15)
    r.report(1700)
    for(const [i,time] of [5,25,50,80,115,155].entries()){
      assert.equal(r.advance,time)
      r.arena.time=time
      r.updateLevel()
      assert.equal(r.level,i+1)
      assert.equal(r.canEngage('tank',vec()),i>=3)
      assert.equal(r.canEngage('fighter',vec()),i>=5)
    }
    r.rng=()=>.5
    r.player.flying=true
    const direction=vec(0,0,-1)
    for(const range of [20,130])r.launch({kind:'tank'},vec(0,2,range),direction,112,.007,true)
    assert.ok(r.shots[1].v.angleTo(direction)>8*r.shots[0].v.angleTo(direction))
    for(let i=0;i<10;i++)r.hurt(r.shots[0])
    assert.equal(r.hp,98.5)
  }
})
