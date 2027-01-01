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

test('a substation that blows up beside Goliath stops it for six seconds with open vents',t=>{
  const {boss,step,surge,heard,player}=duel(t)
  player.eye.z=-60
  step(3)
  const walked=(seconds,from=boss.p.clone())=>{step(seconds);return Math.hypot(boss.p.x-from.x,boss.p.z-from.z)}
  assert.ok(walked(3)>4,'it does not walk')
  boss.guns.mainAt=0
  surge(18)
  assert.ok(boss.stunned)
  step(1.5)
  assert.ok(boss.guns.vents>.5,'the radiators are shut')
  assert.match(boss.hud().text,/Stunned/)
  assert.ok(walked(3.5)<1.5,'it walks on')
  assert.equal(heard('bossCharge').length,0)
  assert.equal(heard('notice').filter(e=>e.obj.text==='Goliath stands still').length,1)
  assert.ok(heard('spark').length>5)
  step(1.5)
  assert.ok(!boss.stunned)
  assert.ok(walked(4)>4,'it does not get going again')
})
test('one far off, a box at the corner and what Goliath tramples itself do nothing',t=>{
  const {arena,boss,surge}=duel(t)
  surge(40)
  surge(10,1)
  arena.unpaid=true
  surge(10)
  arena.unpaid=false
  assert.ok(!boss.stunned)
})
