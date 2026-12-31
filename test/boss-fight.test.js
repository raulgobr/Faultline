import test from 'node:test'
import assert from 'node:assert/strict'
import {bossRun,vec,dt} from './helpers/boss.js'
import {Targets} from '../src/game/targets.js'
import {CHARGE,HELD} from '../src/game/boss-guns.js'
import {ventAt} from '../src/game/boss-armor.js'

const canvas=()=>({getContext:()=>({setTransform(){},clearRect(){}}),width:0,height:0})
// Somebody in the middle of the street, in clear sight of the bow.
const duel=(t,more)=>{
  const run=bossRun(t,{x:0,z:0,...more})
  run.ashore(0,62)
  return run
}

test('the great gun gives two seconds of warning and does not follow at the end',t=>{
  const run=duel(t),{boss,arena,player}=run
  boss.guns.mainAt=0
  assert.ok(run.until(()=>boss.guns.held,14),'it never charged')
  const line=boss.guns.line.clone()
  assert.ok(boss.guns.vents>.5,'the radiators are shut')
  assert.match(boss.hud().text,/vents are open/)
  // Off to the side in the last moment.
  player.eye.x+=11
  player.eye.z+=6
  run.until(()=>run.heard('bossFire').length,2)
  const [from]=run.heard('bossCharge'),[fire]=run.heard('bossFire')
  assert.ok(Math.abs(fire.at-from.at-CHARGE)<.05,'fired after '+(fire.at-from.at))
  assert.ok(CHARGE-HELD>.5)
  assert.ok(fire.dir.angleTo(line)<.03,'the gun followed by '+fire.dir.angleTo(line))
  run.step(1)
  assert.ok(run.heard('blast').length>0)
  assert.equal(boss.hp,boss.maxHp)
  assert.equal(arena.score.total,0)
})

test('whoever stays in the line is hurt badly but not killed at once',t=>{
  const run=duel(t,{safe:false}),{boss,response}=run
  boss.guns.mainAt=0
  assert.ok(run.until(()=>run.heard('bossFire').length,16))
  run.step(.4)
  // Hard to kill: whoever stands still survives at least five of them.
  assert.ok(response.hp<88&&response.hp>80,'armour at '+response.hp)
  assert.ok(run.player.velocity.length()>5,'no push')
})

test('the shot goes through a building and leaves a hole on both sides',t=>{
  const run=bossRun(t,{x:0,z:0}),{boss,arena}=run
  run.ashore(0,62)
  const b=arena.city.towers.filter(b=>b.rows.length>5&&b.w>14).sort((a,b)=>Math.hypot(a.x,a.z)-Math.hypot(b.x,b.z))[0]
  const count=()=>b.rows.reduce((n,row)=>n+row.tiles.filter(a=>a.alive).length,0),before=count()
  const p=vec(b.x-b.w*.5-14,11,b.z),dir=vec(1,0,0)
  boss.slug={p:p.clone(),from:p.clone(),v:dir.multiplyScalar(520),walls:0,travel:0,met:true}
  const {slug}=boss
  run.step(.4)
  assert.ok(slug.walls>1,'stopped after '+slug.walls+' walls')
  assert.ok(before-count()>8,'only '+(before-count())+' bays')
  assert.equal(arena.score.total,0)
})

test('a salvo of rockets of which only the first knows where to go',t=>{
  const run=duel(t),{boss,response,player}=run
  player.eye.set(0,1.7,-30)
  boss.guns.salvoAt=0
  assert.ok(run.until(()=>run.heard('missileLaunch').length===5,8),run.heard('missileLaunch').length+' rockets')
  assert.ok(response.missiles.length>3)
  assert.ok(response.missiles.filter(m=>!m.blind).length<=1)
  run.step(9)
  assert.equal(response.missiles.length,0)
  assert.equal(boss.hp,boss.maxHp,'its own rockets hurt it')
})

test('its cannons shoot at flyers',t=>{
  const run=duel(t),{boss,player}=run
  player.eye.set(6,40,-40)
  player.flying=true
  boss.guns.burstAt=0
  run.step(5)
  assert.ok(run.heard('enemyShot').length>8,run.heard('enemyShot').length+' rounds')
  assert.ok(boss.model.hull.chins.some(c=>Math.abs(c.pitch)>.1))
})

test('a stamp throws whoever stands close by, with a moment to get away',t=>{
  const run=duel(t,{safe:false}),{boss,player,response}=run
  player.eye.set(3,1.7,50)
  player.flying=false
  boss.stampAt=0
  assert.ok(run.until(()=>boss.stamping>=0,6),'no stamp')
  const {time}=run.arena
  assert.ok(run.until(()=>run.heard('bossStep').some(e=>e.size>2),3))
  assert.ok(run.arena.time-time>1.2,'no warning')
  run.step(dt)
  assert.ok(response.hp<96&&response.hp>70,'armour at '+response.hp)
  assert.ok(player.velocity.y>2)
})

test('X takes the machine first, at its knee and at the open radiator',t=>{
  const run=duel(t),{boss,arena,player,response}=run,aim=new Targets(canvas())
  player.eye.set(0,1.7,-6)
  const tank={kind:'tank',military:true,hp:240,maxHp:240,p:vec(4,1.2,-24),q:null,s:vec(3,2,7),v:vec()}
  response.units.push(tank)
  player.dir.set(0,0,-1)
  let point=aim.focus(arena,player,true)
  assert.ok(aim.lock===boss.mark,'something else is locked')
  assert.ok(boss.model.legs.some(leg=>leg.knee.distanceTo(point)<3),'not at a knee')
  boss.guns.vents=1
  run.step(dt)
  point=aim.focus(arena,player)
  assert.ok(aim.lock===boss.mark)
  assert.ok(boss.model.wings.some(w=>ventAt(w,vec()).distanceTo(point)<5),'not at a radiator')
})
