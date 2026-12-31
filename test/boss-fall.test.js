import test from 'node:test'
import assert from 'node:assert/strict'
import {bossRun,vec,dt} from './helpers/boss.js'
import {SINKING} from '../src/game/boss-fall.js'

const kill=run=>{
  const {boss,response}=run,{hull}=boss.model
  boss.hp=1
  boss.store=2400
  run.arena.time+=.01
  response.damage(hull,hull.p.clone(),200,vec(0,0,1))
}

test('it falls, is paid for once, and the police goes back to four stars',t=>{
  const run=bossRun(t,{x:0,z:0}),{boss,arena,response}=run
  arena.rules=null
  run.ashore(0,62)
  response.level=7
  arena.rules={stars:-1}
  let paid=0
  const {award}=arena
  arena.award=(p,points,category,chain)=>{if(category==='boss')paid++;award.call(arena,p,points,category,chain)}
  kill(run)
  assert.equal(boss.state,'falling')
  assert.equal(arena.score.counts.boss,1)
  assert.equal(paid,1)
  assert.ok(arena.score.total>=10000)
  assert.equal(response.level,4)
  assert.equal(response.targetLevel,4)
  const total=arena.score.total
  kill(run)
  assert.equal(arena.score.total,total)
  assert.equal(arena.score.counts.boss,1)
  assert.match(boss.hud().text,/down/i)
  assert.equal(boss.target,null)
  const {hull}=boss.model,high=hull.p.y
  assert.ok(run.until(()=>boss.fall?.looseAt,SINKING+7),'it does not go over')
  assert.ok(vec(0,1,0).applyQuaternion(hull.q).y<.5,'it stands upright')
  assert.ok(hull.body.isDynamic(),'the solver did not get it')
  assert.ok(boss.p.y<high-1,'it did not sink down')
  assert.ok(run.until(()=>run.heard('bossFall').some(e=>e.size===3),12),'it never blew up')
  assert.ok(hull.p.y<9,'the hull hangs at '+hull.p.y)
  let fastest=0
  run.step(16,()=>{for(const o of arena.active)if(o.kind==='boss')fastest=Math.max(fastest,o.p.y)})
  assert.ok(fastest<24,'a piece flew '+fastest+' m high')
  assert.equal(boss.state,'away')
  assert.equal(boss.hud(),null)
  assert.ok(boss.readyAt>arena.time+300,'the next one comes too soon')
  assert.equal(boss.ready,false)
  // What is left of it lies in the street like any other wreck.
  const left=arena.objects.filter(o=>o.kind==='boss')
  assert.ok(left.length>8,left.length+' pieces')
  assert.ok(left.every(o=>Number.isFinite(o.p.y)&&o.p.y<16&&o.p.y>-3&&!o.military),left.map(o=>o.zone+Math.round(o.p.y))+' ')
})

test('it topples against the building beside it and takes a part of that along',t=>{
  const run=bossRun(t,{x:0,z:0}),{boss,arena}=run
  run.ashore(0,84)
  boss.surveyAt=0
  run.step(1)
  const alive=()=>arena.city.towers.reduce((n,b)=>n+b.rows.reduce((m,row)=>m+row.tiles.filter(a=>a.alive).length,0),0)
  kill(run)
  const {dir}=boss.fall,before=alive()
  assert.ok(Math.abs(Math.abs(dir.x)-1)<.1,'not over its side: '+dir.toArray())
  run.step(SINKING+7)
  assert.ok(before-alive()>20,'only '+(before-alive())+' bays gone')
})

test('shot in the harbour it sinks, and nothing of it stays behind',t=>{
  const run=bossRun(t),{boss,arena}=run
  boss.summon()
  assert.ok(run.until(()=>boss.state==='hunt',9))
  kill(run)
  assert.ok(run.until(()=>boss.state==='away',40),'still '+boss.state)
  run.step(8)
  const left=arena.objects.filter(o=>o.kind==='boss')
  assert.ok(left.every(o=>o.p.y<2),left.map(o=>Math.round(o.p.y))+' ')
})

test('without the stars it goes home, and it comes back with the same number of legs',t=>{
  const run=bossRun(t,{x:4,z:8}),{boss,arena,response}=run
  boss.summon()
  run.until(()=>boss.state==='hunt',9)
  run.stars(3)
  assert.ok(run.until(()=>boss.state==='leaving',20),'it stays')
  assert.ok(run.until(()=>boss.state==='away',60),'it never leaves')
  assert.equal(arena.objects.some(o=>o.boss),false)
  assert.equal(boss.ready,false)
  assert.equal(response.level,3)
  arena.time=boss.readyAt
  assert.equal(boss.ready,true)
})

test('the end of a run takes everything of it along',t=>{
  const run=bossRun(t,{x:0,z:0}),{boss,arena}=run
  run.ashore(0,62)
  arena.score.ended=true
  const {time}=arena,at=boss.p.clone()
  run.step(1)
  assert.equal(arena.time,time)
  assert.ok(boss.p.distanceTo(at)===0)
  boss.dispose()
  assert.equal(arena.objects.some(o=>o.boss),false)
  assert.equal(boss.model,null)
  assert.equal(boss.state,'away')
  assert.equal(boss.ready,false)
  assert.ok(dt>0)
})
