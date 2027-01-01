import test from 'node:test'
import assert from 'node:assert/strict'
import {bossRun,vec} from './helpers/boss.js'
import {flightRun} from './helpers/flight.js'
import {Route} from '../src/game/boss-route.js'
import {createBoss} from '../src/game/boss.js'
import {isSolid} from '../src/game/pilot-air-tools.js'
import {Targets} from '../src/game/targets.js'
import {PITCH} from '../src/game/common.js'
import {WATER,onLand} from '../src/game/world.js'

// Faults that a second reader found in the boss, the aircraft, the lock and the traffic.

test('one look at the map of the harbour is cheap for every place in it',()=>{
  const route=new Route(),nodes=route.next.length
  let writes=0
  route.next=new Proxy(route.next,{
    set(list,k,v){writes++;list[k]=v;return true},
    get(list,k){const v=list[k];return typeof v==='function'?v.bind(list):v}
  })
  // The south-west corner took a second and a half million writes, or 2.7 seconds.
  for(const [i,j] of [[-14,14],[-14,-20],[14,14],[0,0],[1,-14]]){
    writes=0
    route.plan({x:i*PITCH,z:j*PITCH})
    assert.ok(writes<nodes*4,`${writes} writes for ${nodes} crossings, from ${i},${j}`)
  }
})

// Goliath on its way home, still in deep water.
function homeward(t){
  const run=bossRun(t),{boss}=run
  // Only there does he come with seven stars and go without them.
  run.arena.score.mode='sandbox'
  assert.ok(run.until(()=>boss.state==='hunt',9))
  run.stars(0)
  assert.ok(run.until(()=>boss.state==='leaving',16),'it stays without a star')
  return run
}
test('nothing stops Goliath once it sinks, and the next one starts afresh',t=>{
  const run=homeward(t),{boss}=run
  assert.ok(run.until(()=>boss.goneAt,60),'it never gets home')
  run.step(1)
  boss.provoke()
  run.step(7)
  assert.equal(boss.state,'away')
  assert.equal(boss.hp,0)
  boss.goneAt=5
  assert.ok(boss.summon())
  assert.equal(boss.goneAt,0)
})

test('Goliath turns round when the seven stars come back',t=>{
  const run=homeward(t),{boss,response}=run
  boss.goneAt=0
  boss.goal.set(0,0,0)
  run.stars(7)
  run.step(.1)
  assert.equal(boss.state,'hunt')
  response.searching=false
  assert.equal(response.label,'Goliath deployed')
  boss.withdraw(100)
  assert.equal(response.label,'F-16 air strike')
})

test('a Goliath that somebody called by hand stays, until its prey hides',t=>{
  const run=bossRun(t,{level:0}),{boss,player}=run
  boss.summon()
  run.step(24)
  assert.equal(boss.state,'hunt')
  player.vanished=true
  assert.ok(run.until(()=>boss.state!=='hunt',16),'it hunts somebody who hides')
  boss.goneAt=0
  boss.goal.set(0,0,0)
  player.vanished=false
  run.step(.1)
  assert.equal(boss.state,'hunt')
})

test('on its knees it cannot walk home, so it is gone when nobody is around',t=>{
  const run=bossRun(t),{boss,player}=run
  run.ashore(0,62)
  boss.broken=2
  boss.kneel()
  boss.state='leaving'
  run.stars(0)
  run.step(.5)
  assert.equal(boss.state,'leaving')
  assert.equal(boss.hud().text,'Bring a tower down on him')
  player.eye.set(0,1.7,-330)
  player.dir.set(0,0,-1)
  run.step(.2)
  assert.equal(boss.state,'away')
  assert.ok(Number.isFinite(boss.readyAt))
})

test('X stays on Goliath while a house hides the knee and the hull is in sight',()=>{
  const boss={title:'Goliath',p:vec(0,13,-80)},hull={kind:'boss',boss,military:true}
  const mark={kind:'boss',boss,p:vec(3,5,-76),v:vec(),s:vec(3,3,3),q:null,hp:900,maxHp:1000}
  let walled=false,gone=false
  const arena={time:0,boss:{target:mark},response:{level:7,units:[],missiles:[]},crowd:{armed:[],personRay:()=>null},physics:{
    ray:(eye,dir,range)=>gone||walled&&dir.y<.1?{dist:range*.5,obj:{kind:'tower'}}:{dist:range*.97,obj:hull}
  }}
  const player={eye:vec(0,2,0),dir:vec(0,0,-1),weapon:1},targets=new Targets({getContext:()=>({})})
  const hold=seconds=>{
    let point=null
    for(let i=0;i<=seconds*60;i++){point=targets.focus(arena,player,i===0&&!arena.time);arena.time+=1/60}
    return point
  }
  assert.ok(hold(.1).distanceTo(mark.p)<.01,'the knee is the better target')
  walled=true
  const point=hold(4)
  assert.ok(targets.lock===mark)
  assert.ok(point?.distanceTo(boss.p)<.01)
  gone=true
  assert.equal(hold(4),null)
})

// Goliath in the city of the aircraft.
function withBoss(run){
  const boss=run.arena.boss=createBoss(run.arena,run.player)
  run.arena.time=1
  assert.ok(boss.summon())
  return boss
}
test('no part of a living Goliath gives way to an aircraft',t=>{
  const boss=withBoss(flightRun(t))
  for(const o of boss.model.bodies)assert.ok(isSolid(o),`${o.zone} of ${o.mass} t flies away`)
})
test('a helicopter locks no Goliath that is still under the water',t=>{
  const run=flightRun(t),{player}=run,boss=withBoss(run)
  const craft=run.launch(run.find('helicopter',[28,93.4]),boss.p.clone().setY(90),0)
  const lookAt=()=>{
    const dir=boss.p.clone().sub(player.eye).normalize()
    run.face(Math.atan2(-dir.x,-dir.z),Math.asin(dir.y))
  }
  assert.ok(!boss.target&&boss.hp>0)
  lookAt()
  run.step(.5,lookAt)
  assert.ok(!boss.target)
  assert.ok(craft.lock?.obj!==boss)
})

// Flies against the side of the highest tower, and nothing can be hurt.
function intoTower(t,kind,{ahead,below,speed},seconds){
  const run=flightRun(t,{parked:[{kind:'jet',x:0,z:215,yaw:0}]})
  run.arena.rules={invulnerable:true,stars:-1}
  const tower=run.arena.city.towers.reduce((a,b)=>b.top>a.top?b:a)
  const craft=run.launch(run.find(kind),vec(tower.x+tower.w*.5+ahead,tower.top-below,tower.z),Math.PI/2,speed)
  run.hold('KeyW')
  run.step(seconds)
  assert.ok(run.player.craft===craft)
  return {run,craft}
}
test('the invulnerable helicopter keeps its blades',t=>{
  // Hit at flight speed. The gentle bounce of a slow rotor does not count
  // as a hull impact and cannot break a blade even without invulnerability.
  const {run,craft}=intoTower(t,'helicopter',{ahead:16,below:14,speed:14},3)
  assert.ok(craft.flight.grace>0&&run.seen('impact').length>0,'the rotor hit the wall')
  assert.equal(craft.flight.blades,4)
  assert.equal(craft.hp,craft.maxHp)
})
test('the invulnerable jet forgets the wall that could not stop it',t=>{
  const {run,craft}=intoTower(t,'jet',{ahead:90,below:16,speed:150},0),{flight,strike}=craft
  let met=0
  craft.strike=(...a)=>{if(flight.wall)met++;strike(...a)}
  run.step(1)
  assert.ok(met>0,'it never got to the wall')
  assert.ok(!flight.wall&&!flight.sea)
})

test('the jet may turn while it climbs away one metre above the sea or a parked car',t=>{
  const run=flightRun(t,{parked:[{kind:'jet',x:0,z:215,yaw:0}]}),{player}=run
  const from=vec(430,WATER+1.2,0)
  assert.ok(!onLand(from.x,from.z))
  const jet=run.launch(run.find('jet'),from,0,90,6)
  run.step(1/60)
  assert.equal(jet.flight.bank,0)
  run.face(-.7,.1)
  run.step(1/60)
  assert.ok(player.craft===jet)
  assert.ok(Number.isFinite(jet.obj.p.x),'its place is not a number any more')
})
