import test from 'node:test'
import assert from 'node:assert/strict'
import {makeLessons} from '../src/game/pilot-air-help.js'
import {Career} from '../src/game/career.js'
import {vec} from '../src/game/common.js'

// Only the rules of the mark, in a city that has nothing but one helicopter.
function setting({eye=vec(0,2,0),career=new Career(null)}={}){
  const u={kind:'helicopter',body:{},p:vec(0,2,-100)},stands=[{kind:'helicopter',entry:{obj:u}}]
  const arena={time:0,response:{level:0},falling:[],missions:{run:null},disasters:{active:null},score:{mode:'free'},career,
    held:null,beam:null,melee:null,physics:{hit:null,ray(){return this.hit}},city:{places:[]},emit(){}}
  const player={eye,dir:vec(0,0,-1),craft:null,seek:null,slow:false,cleanView:false,vanished:false},lessons=makeLessons(arena,player)
  // Half a second goes by. Returns whether the mark is on the screen.
  const look=()=>{
    arena.time+=.5
    lessons.step(.5)
    lessons.look(stands)
    let marks=0
    lessons.marks(()=>marks++)
    return marks===1
  }
  const during=seconds=>{let seen=0;for(let i=0;i<seconds*2;i++)seen+=look()?.5:0;return seen}
  return {arena,player,lessons,u,look,during,career}
}

test('the mark leads for twenty seconds at the start of a game, then it is gone',()=>{
  const {during}=setting()
  const seen=during(60)
  assert.ok(seen>=19&&seen<=21,`${seen} s`)
})

test('it comes back when an aircraft is close, three times altogether and in all games',()=>{
  const store=new Map(),career=()=>new Career({getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v)})
  const {player,during}=setting({career:career()})
  during(30)
  for(const [z,most] of [[-45,21],[60,0],[-45,21],[60,0],[-45,0]]){
    player.eye.set(0,2,z)
    const seen=during(30)
    assert.ok(most?seen>=19&&seen<=most:!seen,`${seen} s at ${z}`)
  }
  assert.equal(setting({career:career()}).during(30),0,'the next game knows')
})

test('whoever has flown is never led again, in no game',()=>{
  const store=new Map(),career=()=>new Career({getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v)})
  const {player,look,during,u}=setting({career:career()})
  assert.ok(look())
  player.craft={wings:'helicopter',obj:u,flight:{down:false,blades:4,power:1}}
  during(4)
  player.craft=null
  assert.equal(during(10),0)
  assert.equal(setting({career:career()}).during(30),0)
  const kept=career()
  assert.equal(kept.flights.helicopter,1)
  kept.credit(500)
  kept.save()
  assert.equal(career().flights.helicopter,1,'points do not wipe it out')
})

test('no mark while the player has something else to do',()=>{
  const solid={obj:{kind:'tower'},dist:20}
  for(const [name,on,off,calm] of [
    ['stars',s=>{s.arena.response.level=1},s=>{s.arena.response.level=0},0],
    ['a shot',s=>s.lessons.heard('shoot'),()=>{},8],
    ['a collapse',s=>{s.arena.falling.push({});s.arena.unsettled=s.arena.time+2},s=>{s.arena.falling.length=0},10],
    ['slow motion',s=>{s.player.slow=true},s=>{s.player.slow=false},0],
    ['a nearby vehicle prompt',s=>{s.player.seek={at:1,found:{obj:s.u}}},s=>{s.player.seek={at:1.5,found:null}},0],
    ['the cutter',s=>{s.arena.beam={}},s=>{s.arena.beam=null},0],
    ['a grab',s=>{s.arena.held={}},s=>{s.arena.held=null},0],
    ['a mission',s=>{s.arena.missions.run={}},s=>{s.arena.missions.run=null},0],
    ['an earthquake',s=>{s.arena.disasters.active={}},s=>{s.arena.disasters.active=null},0],
    ['the free sandbox',s=>{s.arena.score.mode='sandbox'},s=>{s.arena.score.mode='free'},0],
    ['something in the sights',s=>{s.arena.physics.hit=solid;s.look()},s=>{s.arena.physics.hit=null},0]
  ]){
    const s=setting()
    assert.ok(s.look(),'calm')
    on(s)
    assert.ok(!s.look(),name)
    off(s)
    s.during(calm)
    assert.ok(s.look(),`after ${name}`)
  }
})

test('looking at the aircraft itself does not take the mark away, standing next to it does',()=>{
  const {arena,player,u,look,during}=setting()
  arena.physics.hit={obj:u,dist:40}
  assert.equal(during(3),3)
  player.eye.set(3,2,-96)
  assert.ok(!look())
})
