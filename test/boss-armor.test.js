import test from 'node:test'
import assert from 'node:assert/strict'
import {bossRun,vec,dt} from './helpers/boss.js'
import {ventAt,KNEE,TOUGH} from '../src/game/boss-armor.js'
import {DustFeed} from '../src/game/dust-feed.js'
import {meetTrains} from '../src/game/boss-crush.js'
import {createTrain} from '../src/game/train.js'
import {RAIL} from '../src/game/viaduct-route.js'

const ready=(t,more)=>{
  const run=bossRun(t,{x:0,z:0,...more})
  run.ashore(0,62)
  const {boss,response}=run,{hull}=boss.model
  // One hit, and what it did.
  run.hit=(o,p,amount,unpaid=false)=>{
    const before=boss.hp
    boss.store=2400
    run.arena.time+=.01
    run.arena.unpaid=unpaid
    response.damage(o,p,amount,vec(0,0,1))
    run.arena.unpaid=false
    return before-boss.hp
  }
  run.plate=()=>vec(4.2,0,3).applyQuaternion(hull.q).add(hull.p)
  return run
}

test('plates, knees and open radiators take very different damage',t=>{
  const run=ready(t),{boss}=run,{hull,legs,wings,deck}=boss.model
  const plate=run.hit(hull,run.plate(),110),bullet=run.hit(hull,run.plate(),45)
  const knee=run.hit(legs[0].shin,legs[0].knee,110)
  const shut=run.hit(wings[1],ventAt(wings[1],vec()),110)
  boss.guns.vents=1
  const open=run.hit(wings[1],ventAt(wings[1],vec()),110)
  assert.ok(bullet>0&&bullet<10,'a round does '+bullet)
  assert.ok(plate>40&&plate<90,'a bolt does '+plate)
  assert.ok(shut<plate)
  assert.ok(open>plate*3.5,'open '+open+', plate '+plate)
  assert.ok(knee>0)
  assert.ok(legs[0].hp<KNEE)
  // Tonnes do more than any gun.
  assert.ok(run.hit(deck,deck.p,330)>500)
})

test('one explosion counts once, however many of its bodies it reaches',t=>{
  const run=ready(t),{boss,arena}=run,before=boss.hp
  arena.blast(run.plate(),9.6,vec(-1,0,0))
  const lost=before-boss.hp
  assert.ok(lost>30&&lost<240,'one bolt took '+lost)
})

test('its own fire does not hurt it, a falling tower does',t=>{
  const run=ready(t),{hull}=run.boss.model
  assert.equal(run.hit(hull,run.plate(),110,true),0)
  assert.ok(run.hit(hull,run.plate(),320,true)>400)
})

test('nothing takes all of it at once, not even something without a limit',t=>{
  const run=ready(t),{boss}=run,{hull}=boss.model
  assert.ok(run.hit(hull,run.plate(),Infinity)<=2400)
  assert.ok(boss.hp>0&&Number.isFinite(boss.hp))
  // And not many times in the same moment.
  for(let i=0;i<40;i++)run.response.damage(hull,run.plate(),Infinity,vec(0,0,1))
  assert.ok(boss.hp>TOUGH*.6,'left '+boss.hp)
})

test('one broken knee makes it limp, a second one makes it kneel',t=>{
  const run=ready(t),{boss,player}=run,{legs}=boss.model
  const breakKnee=i=>{while(!legs[i].broken)run.hit(legs[i].shin,legs[i].knee,190)}
  player.eye.set(0,1.7,-170)
  run.response.lastKnown.copy(player.eye)
  const speed=seconds=>{const from=boss.walk.way;run.step(seconds);return (boss.walk.way-from)/seconds}
  run.step(4)
  const whole=speed(5)
  breakKnee(0)
  assert.match(run.heard('notice').at(-1).obj.text,/broken knee/)
  run.step(2)
  const lame=speed(5)
  assert.ok(whole>3.4,'walks at '+whole)
  assert.ok(lame>.5&&lame<whole*.65,'limps at '+lame)
  breakKnee(1)
  run.step(5)
  assert.ok(speed(2)<.1,'still walks')
  assert.ok(boss.p.y<10.5,'still stands at '+boss.p.y)
  assert.equal(boss.state,'hunt')
  assert.ok(boss.broken===2)
  // Each is an event of its own, for the deeds.
  assert.equal(run.heard('bossKnee').length,2)
})

test('machine gun and grenades of the player reach it through the usual ways',t=>{
  const run=ready(t),{boss,arena,player}=run
  const {knee}=boss.model.legs[1],eye=vec(knee.x+3,2,knee.z-26)
  player.eye.copy(eye)
  const dir=knee.clone().sub(eye).normalize(),fire=(weapon,seconds)=>{
    const before=boss.hp
    for(let i=0;i<seconds/dt;i++)arena.step(dt,{origin:eye,dir:dir.copy(boss.model.legs[1].knee).sub(eye).normalize(),weapon,fire:true})
    return before-boss.hp
  }
  const rounds=fire(4,1.5),bolts=fire(0,1.5)
  assert.ok(rounds>10,'rounds took '+rounds)
  assert.ok(bolts>rounds,'bolts took '+bolts)
  assert.ok(run.events.some(e=>e.name==='hit'),'nothing was paid')
})

test('a train that runs into its leg hurts it badly and leaves the rails',t=>{
  const run=bossRun(t,{x:60,z:-40,areas:['rail']}),{arena,boss}=run
  const line=arena.train=createTrain(arena,run.player),[rake]=line.rakes,[car]=rake.cars
  // One leg stands between the rails.
  run.ashore(-7,-20)
  const {knee,ankle}=boss.model.legs.reduce((a,b)=>a.ground.x>b.ground.x?a:b),at=knee.clone().lerp(ankle,.4)
  car.p.set(at.x,RAIL+1.7,at.z+3)
  car.q.identity()
  line.trains[0].v=rake.v=2
  meetTrains(boss)
  assert.equal(boss.hp,boss.maxHp,'a slow one did harm')
  line.trains[0].v=rake.v=14
  const before=arena.score.counts.train??0
  arena.unpaid=true
  meetTrains(boss)
  arena.unpaid=false
  assert.ok(boss.hp<boss.maxHp-250,'lost '+(boss.maxHp-boss.hp))
  assert.ok(!car.rail,'it is still on the rails')
  // The player did not derail it.
  assert.equal(arena.score.counts.train??0,before)
})

test('a shot at its steel raises smoke, not the dust of a house',t=>{
  const run=ready(t),{boss,arena}=run,feed=new DustFeed(),{knee}=boss.model.legs[0]
  const raised=p=>{const before=feed.total;feed.event('blast',p,9.7);feed.step(1,arena);return feed.total-before}
  feed.step(1/60,arena)
  const steel=raised(knee.clone()),stone=raised(boss.p.clone().add(vec(60,0,0)))
  assert.ok(steel>0&&steel<stone*.3,`${steel} against ${stone} m² at a wall`)
})
