import test from 'node:test'
import assert from 'node:assert/strict'
import {vec} from '../src/game/common.js'
import {Terms} from '../src/game/missions-terms.js'
import {cityOf,missionWith} from './helpers/mission-city.js'

const wanted=()=>({level:4,points:900,since:0,coolAt:0,searching:true,hadObservers:true,lostAt:3,minorDamage:9,warning:2,hp:40,missiles:[{blind:false}]})
const plain=()=>({text:'',progress:0,keep:false,failed:'',look(){}})

test('a mission begins without stars and with a whole armor',()=>{
  const response=wanted(),{arena,player}=cityOf({response})
  new Terms(arena,player,{})
  assert.deepEqual([response.level,response.points,response.searching,response.hp],[0,0,false,100])
  assert.ok(response.missiles[0].blind,'what is in the air loses the player')
})

test('stars of a mission hold, whatever the response would do with them',()=>{
  const response=wanted(),{arena,player,missions,emitted,pass}=cityOf({response})
  missions.begin(missionWith(()=>[plain()],{stars:5}))
  pass(1)
  assert.equal(response.level,5)
  assert.ok(emitted.includes('alert'))
  response.level=2
  pass(.2)
  assert.equal(response.level,5)
  assert.ok(response.coolAt>arena.time+10,'they do not fade')
  assert.ok(player.weapon===0)
})

test('the stars that a mission held are gone with it, those that came by themselves are not',()=>{
  const fixed=[],response={...wanted(),fix(level){fixed.push(level);this.level=level}},{missions,pass}=cityOf({response})
  missions.begin(missionWith(()=>[plain()],{stars:5}))
  pass(.2)
  assert.equal(response.level,5)
  missions.giveUp()
  assert.deepEqual([response.level,fixed],[0,[0]])
  missions.begin(missionWith(()=>[plain()],{}))
  response.level=3
  missions.giveUp()
  assert.deepEqual([response.level,fixed],[3,[0]])
})

test('the switches of the sandbox wait for the end of the mission',()=>{
  const rules={stars:3,disasters:true},{missions,pass}=cityOf({response:wanted(),rules})
  missions.begin(missionWith(()=>[plain()],{stars:0}))
  pass(.2)
  assert.deepEqual([rules.stars,rules.disasters],[0,false])
  missions.giveUp()
  assert.deepEqual([rules.stars,rules.disasters],[3,true])
})

test('the wheel turns over the tools that are allowed, the old one comes back afterwards',()=>{
  const {arena,player,missions,pass}=cityOf()
  player.weapon=3
  arena.melee={}
  missions.begin(missionWith(()=>[plain()],{tools:[5,6,7]}))
  assert.equal(player.weapon,5)
  assert.ok(arena.melee===null,'no blow of the old tool goes on')
  const turn=by=>{player.weapon+=by;pass(.05);return player.weapon}
  assert.equal(turn(1),6)
  assert.equal(turn(1),7)
  assert.equal(turn(1),5,'over the end')
  assert.equal(turn(-1),7,'and back')
  missions.giveUp()
  assert.equal(player.weapon,3)
})

test('keys of other tools and of vehicles are refused with a reason, all others pass',()=>{
  const {player,missions}=cityOf(),said=[],ui={notify:text=>said.push(text)}
  assert.equal(missions.action('Digit1',player,ui),false)
  missions.begin(missionWith(()=>[plain()],{tools:[5,6,7],onFoot:true}))
  assert.equal(missions.action('Digit1',player,ui),true)
  assert.equal(missions.action('KeyZ',player,ui),true)
  assert.match(said[0],/Katana/)
  assert.match(said[1],/No vehicles/)
  for(const key of ['Digit6','Digit7','Digit8','KeyY','Space'])assert.equal(missions.action(key,player,ui),false,key)
})
