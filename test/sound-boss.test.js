import test from 'node:test'
import assert from 'node:assert/strict'
import {bossRun,vec} from './helpers/boss.js'
import {listen} from './helpers/sound-ear.js'

test('Goliath itself: an engine, open radiators before its shot, steps, plates that ring, a knee, and its end',t=>{
  const run=bossRun(t),{boss,player}=run,{heard,level,tick}=listen(t,run),ahead=vec(0,0,-1)
  run.ashore(0,62)
  run.step(1,tick)
  assert.ok(level('giant engine')>.05&&level('giant vents')<.01)
  boss.guns.mainAt=0
  let hiss=0
  run.step(20,()=>{tick();hiss=Math.max(hiss,level('giant vents'));return !heard.has('bossFire')})
  assert.ok(heard.has('bossCharge')&&heard.has('bossFire')&&hiss>.1)
  boss.guns.mainAt=Infinity
  // Too far away for it, so it comes closer.
  player.eye.z=-80
  let joints=0
  run.step(9,()=>{tick();joints=Math.max(joints,level('giant servo'))})
  assert.ok(heard.has('bossStep')&&joints>.05)
  assert.ok(!heard.has('bossHit')&&!heard.has('bossKnee'))
  const {hull,legs}=boss.model
  assert.ok(boss.struck(hull,boss.p.clone(),400,ahead,1,true)>0)
  run.step(.2,tick)
  assert.ok(heard.has('bossHit')&&!heard.has('bossKnee'))
  legs[0].hp=1
  boss.struck(legs[0].shin,legs[0].knee.clone(),400,ahead,1,true)
  run.step(.2,tick)
  assert.ok(boss.broken===1&&heard.has('bossKnee'))
  boss.hp=1
  boss.struck(hull,boss.p.clone(),400,ahead,1,true)
  run.step(40,()=>{tick();return boss.alive||boss.state==='falling'})
  run.step(2,tick)
  assert.ok(heard.has('bossFall'))
  for(const name of ['giant engine','giant hum','giant servo','giant vents'])assert.ok(!level(name),name)
})
