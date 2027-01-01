import test from 'node:test'
import assert from 'node:assert/strict'
import {bossRun,vec} from './helpers/boss.js'

// In the middle of the street with somebody in clear sight.
function duel(t){
  const run=bossRun(t,{x:0,z:0})
  run.ashore(0,62)
  const surge=(d,size=3)=>run.arena.emit('transformerBlow',run.boss.p.clone().add(vec(d,-8,0)),size)
  return {...run,surge}
}

test('a substation that blows up beside Goliath takes a third of him and blinds him for six seconds',t=>{
  const {boss,step,surge,heard,player}=duel(t)
  player.eye.z=-60
  step(3)
  const walked=(seconds,from=boss.p.clone())=>{step(seconds);return Math.hypot(boss.p.x-from.x,boss.p.z-from.z)}
  assert.ok(walked(3)>4,'it does not walk')
  boss.guns.mainAt=0
  surge(18)
  assert.ok(boss.stunned)
  assert.ok(Math.abs(boss.hp/boss.maxHp-.66)<.001,'left '+boss.hp)
  // Its other transformers go up with it, and that is one blow.
  surge(14)
  assert.ok(boss.hp>boss.maxHp*.65)
  step(1.5)
  assert.ok(boss.guns.vents>.5,'the radiators are shut')
  assert.match(boss.hud().text,/Stunned/)
  assert.ok(walked(3.5)<1.5,'it walks on')
  assert.equal(heard('bossCharge').length,0)
  assert.deepEqual(heard('notice').map(e=>e.obj).filter(n=>/hit him/.test(n.text)).map(n=>n.sub),['Two more like that'])
  assert.ok(heard('spark').length>5)
  step(1.5)
  assert.ok(!boss.stunned)
  assert.ok(walked(4)>4,'it does not get going again')
})
test('a power box takes a sixth, one far off or trampled by himself nothing',t=>{
  const {arena,boss,surge}=duel(t)
  surge(40)
  arena.unpaid=true
  surge(10)
  arena.unpaid=false
  assert.ok(!boss.stunned&&boss.hp===boss.maxHp)
  surge(10,1)
  assert.ok(boss.stunned)
  assert.ok(Math.abs(boss.hp/boss.maxHp-.83)<.001,(boss.hp/boss.maxHp).toFixed(2))
})
test('the blast of the reactor takes him along once it has come as far as him',t=>{
  const {arena,boss,step}=duel(t),core=boss.p.clone().add(vec(300,0,0))
  arena.reactor={front:0}
  arena.emit('reactorBlast',core.clone().add(vec(200,0,0)),1)
  arena.reactor.front=720
  step(.1)
  assert.equal(boss.state,'hunt')
  arena.reactor.front=0
  arena.emit('reactorBlast',core,1)
  step(.1)
  assert.equal(boss.state,'hunt')
  arena.reactor.front=320
  step(.1)
  assert.equal(boss.state,'falling')
  arena.reactor=null
})
