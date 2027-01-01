import test from 'node:test'
import assert from 'node:assert/strict'
import {MISSIONS} from '../src/game/missions-list.js'
import {CLOSED,READY,RUNNING,bestOf,createMissions,medalOf,playNext} from '../src/game/missions.js'
import {destroy,spare} from '../src/game/missions-goals.js'
import {GONE,MISSING,towerTarget} from '../src/game/missions-targets.js'
import {cityOf,missionWith,tower} from './helpers/mission-city.js'

const plain=(more={})=>({text:'Do it',progress:0,keep:false,failed:'',look(){},...more})

test('a mission begins with a banner, shows a card and ends with medal, points and record',()=>{
  const {arena,missions,emitted,notices,pass}=cityOf(),goal=plain()
  assert.ok(missions.hud()===null)
  assert.ok(missions.begin(missionWith(()=>[goal])))
  pass(5)
  goal.progress=.5
  const card=missions.hud()
  assert.equal(card.title,'Trial')
  assert.equal(card.text,'Do it')
  assert.equal(card.bar,.5)
  assert.ok(Math.abs(card.timer-55)<.2)
  goal.progress=1
  pass(.3)
  assert.ok(missions.run===null&&missions.hud()===null)
  assert.deepEqual(emitted.filter(e=>e!=='notice'),['missionStart','missionWon'])
  assert.equal(notices[1].text,'Mission complete')
  assert.match(notices[1].sub,/Gold medal.*2,000 points/)
  assert.equal(arena.career.points,2000)
  assert.equal(arena.career.missions.trial.medal,3)
  assert.ok(Math.abs(bestOf(missionWith(),arena.career.missions.trial.best)-5.1)<.3)
})

test('no mission can hang: the time runs out, with the reason in the banner',()=>{
  const {arena,missions,emitted,notices,pass}=cityOf()
  missions.begin(missionWith(()=>[plain()]))
  pass(61)
  assert.ok(missions.run===null)
  assert.ok(emitted.includes('missionLost'))
  assert.deepEqual([notices[1].text,notices[1].sub],['Mission failed','Out of time, so no points'])
  assert.equal(arena.career.points,0)
  for(const mission of MISSIONS)assert.ok(mission.time>0||mission.id==='siege',mission.id+' has an end')
})

test('the clock follows the simulation, a pause does not count',()=>{
  const {missions,pass}=cityOf()
  missions.begin(missionWith(()=>[plain()]))
  pass(10)
  const before=missions.hud().timer
  for(let i=0;i<500;i++)missions.step(1/60)
  assert.equal(missions.hud().timer,before)
})

test('what had to stay whole is watched until the dust has settled',()=>{
  const hotel=tower(0,0,8),hospital=tower(40,0,6),{arena,missions,notices,pass}=cityOf({towers:[hotel,hospital]})
  const mission=missionWith(()=>[destroy([towerTarget(hotel,'Hotel')],'Bring it down'),spare([towerTarget(hospital,'The hospital')],'Spare it')])
  missions.begin(mission)
  pass(1)
  hotel.rows.length=1
  arena.falling.push({hanging:false})
  pass(4)
  assert.ok(missions.run,'it waits as long as something falls')
  assert.match(missions.hud().text,/dust/)
  hospital.rows.length=5
  pass(.3)
  assert.equal(notices[1].text,'Mission failed')
  assert.match(notices[1].sub,/The hospital was hit/)

  hotel.rows=[1,2,3,4,5,6,7,8]
  arena.falling.length=0
  missions.begin(mission)
  pass(4)
  hotel.rows.length=2
  pass(3)
  assert.equal(notices[3].text,'Mission complete')
  assert.ok(missions.result.seconds<4.4,'the wait does not count')
})

test('a second mission replaces the first, giving up is no failure banner',()=>{
  const {missions,emitted,pass}=cityOf(),goal=plain({end(){this.ended=true}})
  missions.begin(missionWith(()=>[goal]))
  pass(.2)
  missions.begin(missionWith(()=>[plain()],{id:'other'}))
  assert.ok(goal.ended)
  assert.equal(missions.run.mission.id,'other')
  missions.giveUp()
  assert.ok(missions.run===null)
  assert.equal(missions.result.why,'given up')
  assert.ok(!emitted.includes('missionLost'))
})

test('a repeat pays a third unless the medal is better',()=>{
  const {arena,missions,pass}=cityOf()
  const play=seconds=>{
    const goal=plain(),before=arena.career.points
    missions.begin(missionWith(()=>[goal]))
    pass(seconds)
    goal.progress=1
    pass(.2)
    return arena.career.points-before
  }
  assert.equal(play(30),1000)
  assert.equal(play(30),350)
  assert.equal(play(5),2000)
  assert.equal(play(5),650)
})

test('with the switches of the sandbox there is no medal and a third of the points',()=>{
  const {arena,missions,notices,pass}=cityOf({rules:{stars:-1,disasters:false,easier:true}}),goal=plain()
  missions.begin(missionWith(()=>[goal]))
  pass(1)
  goal.progress=1
  pass(.3)
  assert.match(notices[1].sub,/No medal.*350 points/)
  assert.equal(arena.career.points,350)
  assert.ok(!arena.career.missions.trial,'nothing goes on record')
})

test('medals go by time, or by the number of enemies',()=>{
  const timed={medals:{silver:60,gold:30}},counted={medals:{by:'enemies',silver:8,gold:16}}
  assert.deepEqual([90,60,30].map(s=>medalOf(timed,s)),[1,2,3])
  assert.deepEqual([0,8,20].map(n=>medalOf(counted,n)),[1,2,3])
  for(const {id,medals} of MISSIONS)assert.ok(medals.by?medals.gold>medals.silver:medals.gold<medals.silver,id)
})

test('every mission says at its start in one line what there is to do',()=>{
  const {missions,notices,pass}=cityOf()
  missions.begin(missionWith(()=>[plain()],{brief:'Bring it down'}))
  pass(.2)
  assert.deepEqual([notices[0].text,notices[0].sub],['Trial','Bring it down'])
  for(const {id,title,brief} of MISSIONS)assert.ok(title.length<=28&&brief.length<=48&&/^[A-Z0-9].*[^.]$/.test(brief),id+': '+brief)
})

test('without a mission a step does nothing at all',()=>{
  const {arena,missions}=cityOf()
  arena.missions=null
  Object.defineProperty(arena,'score',{get(){throw new Error('looked at the score')}})
  for(let i=0;i<100;i++)missions.step(1/60)
  missions.event('blast')
  missions.marks(()=>assert.fail('no marks'))
  missions.draw(null)
  assert.ok(missions.hud()===null)
})

test('the list says what is there, what is destroyed and what this city never had',()=>{
  const hotel=tower(196,-532,8,{name:'FERRY HOUSE'}),hospital=tower(196,-588,6,{name:'UNION HOSPITAL'})
  const {arena,missions}=cityOf({towers:[hotel,hospital]}),state=id=>missions.offers().find(o=>o.mission.id===id).state
  assert.ok(MISSIONS.length>=14)
  assert.equal(new Set(MISSIONS.map(m=>m.id)).size,MISSIONS.length)
  assert.equal(state('neighbor'),READY)
  assert.equal(state('train'),MISSING)
  assert.equal(state('walker'),MISSING)
  assert.equal(state('tanks'),MISSING)
  hotel.rows.length=3
  assert.equal(state('neighbor'),GONE)
  assert.equal(missions.start('neighbor'),false)
  arena.score.mode='rush'
  assert.equal(state('rings'),CLOSED)
})

test('a mission wished for in the next city starts there, once the player is in it',()=>{
  const wished=missionWith(()=>[plain()]),first=cityOf()
  first.arena.career=null
  let begun=''
  first.missions.start=id=>{begun=id;return true}
  playNext('neighbor')
  first.pass(1)
  assert.equal(begun,'','a city that is still being made leaves it alone')
  first.arena.career={missions:{}}
  first.pass(.1)
  assert.equal(begun,'neighbor')
  begun=''
  first.pass(1)
  assert.equal(begun,'','only once')
  assert.ok(first.missions.begin(wished)&&first.missions.stateOf(wished)===RUNNING)
})

test('a wish that the new city cannot fulfil is told, not swallowed',()=>{
  const {notices,pass}=cityOf()
  playNext('walker')
  pass(.1)
  assert.deepEqual([notices[0].text,notices[0].tone],['The seventh star','warn'])
})

test('the system is made without a look at the city',()=>{
  const missions=createMissions({},{})
  assert.equal(missions.name,'missions')
  missions.dispose()
  assert.ok(missions.arena===null)
})
