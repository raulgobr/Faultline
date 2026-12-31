import test from 'node:test'
import assert from 'node:assert/strict'
import {bossRun,vec,dt} from './helpers/boss.js'
import {bridgeBlast} from '../src/game/bridge-damage.js'
import {onLand,WATER} from '../src/game/world.js'
import {BED,PACE} from '../src/game/boss-walk.js'
import {THIGH,SHIN} from '../src/game/boss-mesh.js'

test('the machine costs nothing and is nowhere until it is called',t=>{
  const run=bossRun(t,{level:6}),{boss,arena}=run
  run.step(2)
  assert.equal(boss.state,'away')
  assert.equal(boss.hud(),null)
  assert.equal(boss.target,null)
  let marks=0
  boss.marks(()=>marks++)
  assert.equal(marks,0)
  assert.equal(arena.objects.some(o=>o.boss),false)
  assert.equal(boss.model,null)
})

test('the seventh star waits for a machine that is ready',t=>{
  const {arena,response,boss}=bossRun(t,{level:0})
  response.level=6
  response.points=4500
  assert.equal(response.targetLevel,7)
  boss.readyAt=arena.time+100
  assert.equal(response.targetLevel,6)
  arena.boss=null
  assert.equal(response.targetLevel,6)
})

test('a long sixth star brings the seventh, and with it the machine',t=>{
  const run=bossRun(t,{level:0}),{response,boss,arena}=run
  response.level=6
  response.points=4500
  response.lastKnown.copy(run.player.eye)
  response.since=arena.time
  response.schedule()
  const wait=response.advance-arena.time
  assert.ok(wait>40&&wait<=90,'waits '+wait)
  run.step(wait-2,()=>{response.coolAt=arena.time+20})
  assert.equal(response.level,6)
  run.step(3,()=>{response.coolAt=arena.time+20})
  assert.equal(response.level,7)
  assert.equal(boss.state,'rising')
  assert.equal(response.label,'Goliath deployed')
})

test('fixed stars and a mission can call it, but there is only one',t=>{
  const run=bossRun(t,{level:0}),{boss,arena}=run
  assert.equal(boss.summon(),true)
  assert.equal(boss.summon(),false)
  assert.equal(arena.objects.filter(o=>o.boss).length,18)
  assert.equal(run.heard('bossArrive').length,1)
  assert.equal(run.heard('notice').length,1)
  assert.equal(boss.hud().bar,1)
})

test('it wades to the island while every bridge lies in the water',t=>{
  const run=bossRun(t),{arena,boss}=run
  for(const b of arena.bridges){
    const mid=vec(0,0,-110).applyQuaternion(b.q).add(b.origin)
    bridgeBlast(arena,mid.setY(2),42)
  }
  let wet=0,low=true
  const ashore=run.until(()=>{
    if(boss.state!=='hunt')return false
    for(const {ground,planted} of boss.model.legs)if(planted&&!onLand(ground.x,ground.z)){
      wet++
      if(Math.abs(ground.y-BED)>.01&&ground.y>WATER)low=false
    }
    return boss.model.legs.every(a=>a.planted?onLand(a.ground.x,a.ground.z):true)&&onLand(boss.p.x,boss.p.z)
  },70)
  assert.ok(ashore,'still at '+boss.p.toArray().map(Math.round))
  assert.ok(wet>100)
  assert.ok(low,'a foot stood on the water')
  run.step(5)
  assert.ok(boss.p.y>11,'the hull is only '+boss.p.y+' m up')
})

test('a foot on the ground stays where it is, and the limbs keep their length',t=>{
  const run=bossRun(t),{boss,arena}=run
  boss.summon()
  const held=[],hip=vec()
  let slip=0,stretch=0,air=0,most=0
  run.step(46,()=>{
    if(boss.state!=='hunt')return
    const {legs,hull}=boss.model
    let up=0
    legs.forEach((leg,i)=>{
      if(!leg.planted){held[i]=null;up++;return}
      if(held[i])slip=Math.max(slip,held[i].distanceTo(leg.ground),Math.abs(leg.foot.p.x-leg.ground.x))
      held[i]=leg.ground.clone()
      air=Math.max(air,Math.abs(leg.foot.p.y-1.25-leg.ground.y))
    })
    most=Math.max(most,up)
    for(const leg of legs){
      hip.copy(leg.hip).applyQuaternion(hull.q).add(hull.p)
      stretch=Math.max(stretch,Math.abs(hip.distanceTo(leg.knee)-THIGH),Math.abs(leg.knee.distanceTo(leg.ankle)-SHIN))
    }
  })
  assert.ok(boss.walk.way>60,'walked '+boss.walk.way)
  assert.equal(slip,0)
  assert.ok(air<.01,'foot off the ground by '+air)
  assert.ok(stretch<.01,'limbs stretched by '+stretch)
  assert.ok(most<=2,most+' feet in the air')
  assert.ok(boss.walk.way<46*PACE)
  assert.ok(arena.time>45&&dt<.02)
})
