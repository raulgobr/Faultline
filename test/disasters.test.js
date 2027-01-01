import {test} from 'node:test'
import assert from 'node:assert/strict'
import {DISASTERS} from '../src/game/disasters.js'
import {emptyCity} from './helpers/disaster-city.js'

const said=(events,kind)=>events.filter(e=>e.kind===kind).length

test('a city at peace has no disaster, no card and no work',()=>{
  const {arena,disasters,events,run}=emptyCity()
  arena.rules={disasters:false}
  run(400)
  assert.equal(disasters.active,null)
  assert.equal(disasters.hud(),null)
  assert.equal(disasters.sway,null)
  assert.equal(events.length,0)
  assert.equal(disasters.start('volcano'),false)
})

test('one disaster at a time, with a banner, a card that counts down and an end',()=>{
  const {disasters,events,run}=emptyCity()
  assert.equal(disasters.start('quake'),true)
  assert.equal(disasters.start('tornado'),false,'the second one has to wait')
  assert.equal(disasters.active.kind,'quake')
  assert.equal(said(events,'quakeStart'),1)
  assert.match(events.find(e=>e.kind==='notice').obj.text,/EARTHQUAKE/)
  const card=disasters.hud()
  assert.equal(card.timer,25)
  assert.ok(card.id&&card.title&&card.bar>.99)
  run(10)
  assert.equal(disasters.hud().timer,15)
  assert.ok(Math.abs(disasters.active.left-15)<.05)
  assert.ok(Math.abs(disasters.hud().bar-.6)<.01)
  run(15.1)
  assert.equal(disasters.active,null)
  assert.equal(said(events,'quakeEnd'),1)
  assert.equal(disasters.start('tornado'),true)
  assert.equal(disasters.active.kind,'tornado')
})

test('two or three weaker shocks follow within a minute, and none follow those',()=>{
  for(const seed of [1,2,3,4,5]){
    const {disasters,events,run}=emptyCity(seed)
    disasters.start('quake')
    run(25.1)
    const from=events.length
    let most=0
    run(62,()=>{most=Math.max(most,disasters.active?.power??0)})
    const shocks=said(events.slice(from),'quakeStart')
    assert.ok(shocks===2||shocks===3,shocks+' shocks')
    assert.ok(most>.1&&most<.6,'strength '+most.toFixed(2))
    run(120)
    assert.equal(said(events.slice(from),'quakeStart'),shocks)
  }
})

test('stop ends a disaster at once and its aftershocks with it',()=>{
  const {disasters,events,run}=emptyCity()
  disasters.start('quake')
  run(8)
  disasters.stop()
  assert.equal(disasters.active,null)
  assert.equal(said(events,'quakeEnd'),1)
  run(90)
  assert.equal(said(events,'quakeStart'),1)
  disasters.stop()
  assert.equal(said(events,'quakeEnd'),1)
})

test('the wave runs in its own system and keeps the others waiting',()=>{
  const {arena,disasters,run}=emptyCity()
  assert.equal(disasters.start('flood'),false,'there is no water system')
  const flood=arena.flood={active:false,started:0,start(){flood.active=true;flood.started++;return true},stop(){flood.active=false}}
  assert.equal(disasters.start('flood'),true)
  assert.equal(disasters.active.kind,'flood')
  assert.equal(disasters.hud(),null,'the flood shows its own card')
  assert.equal(disasters.start('quake'),false)
  run(5)
  flood.active=false
  run(.1)
  assert.equal(disasters.active,null)
  flood.active=true
  assert.equal(disasters.start('quake'),false,'somebody else let the water in')
  flood.active=false
  assert.equal(disasters.start('flood'),true)
  disasters.stop()
  assert.equal(flood.active,false)
})

test('disasters come by themselves only while the rule is on, minutes apart and never twice the same',()=>{
  const {arena,disasters,events,run}=emptyCity(11)
  arena.rules={disasters:true}
  const begun=[]
  let last=null
  run(1500,()=>{
    const now=disasters.active
    if(now&&now!==last&&!now.echo)begun.push({kind:now.kind,time:arena.time})
    last=now
  })
  assert.ok(begun.length>=4,'only '+begun.length)
  assert.ok(begun[0].time>=45&&begun[0].time<=81)
  for(let i=1;i<begun.length;i++){
    assert.ok(begun[i].kind!==begun[i-1].kind)
    assert.ok(begun[i].time-begun[i-1].time>150)
  }
  arena.rules.disasters=false
  disasters.stop()
  const count=events.length
  run(900)
  assert.equal(events.length,count)
})

test('what a disaster does is nobody\'s work, unless a mission pays for it',()=>{
  for(const paid of [false,true]){
    const {arena,disasters,events,run}=emptyCity()
    disasters.start('quake',{paid})
    run(26)
    assert.ok(events.length>2)
    assert.ok(events.every(e=>e.unpaid===!paid),'paid '+paid)
    assert.equal(arena.unpaid,false)
  }
})

test('a fault inside a disaster does not leave the city without a score',()=>{
  const {arena,disasters}=emptyCity()
  disasters.start('quake')
  disasters.run.step=()=>{throw Error('broken')}
  assert.throws(()=>disasters.step(1/60),/broken/)
  assert.equal(arena.unpaid,false)
  assert.deepEqual(DISASTERS,['quake','tornado','flood'])
})

test('people still flee for a while after a disaster, and what breaks then is its doing too',()=>{
  for(const paid of [false,true]){
    const {disasters,run}=emptyCity()
    assert.equal(disasters.upsets,false)
    disasters.start('tornado',{paid})
    run(1)
    assert.equal(disasters.upsets,!paid,'while it rages')
    disasters.stop()
    run(10)
    assert.equal(disasters.upsets,!paid,'ten seconds later')
    run(20)
    assert.equal(disasters.upsets,false,'half a minute later')
  }
})

test('a disaster that the player has paid for counts, also while a core goes up for nobody',()=>{
  const {arena,disasters,run}=emptyCity()
  arena.reactor={upsets:true}
  assert.equal(disasters.upsets,true)
  disasters.start('tornado',{paid:true})
  run(1)
  assert.equal(disasters.upsets,false)
  disasters.stop()
  assert.equal(disasters.upsets,true)
})

// After a flood had melted a core, a car hit a lamp two minutes later. The player had done
// nothing at all, and got 60 points and a star for it.
test('until the first point of the player the unrest after a disaster stays nobody\'s work',()=>{
  for(const paid of [false,true]){
    const {arena,disasters,run}=emptyCity()
    arena.score={total:0}
    assert.equal(disasters.upsets,false,'a city at peace')
    disasters.start('tornado',{paid})
    run(1)
    disasters.stop()
    run(200)
    assert.equal(disasters.upsets,!paid,'three minutes later')
    arena.score.total=60
    assert.equal(disasters.upsets,false,'from now on the player has a part in it')
  }
})
