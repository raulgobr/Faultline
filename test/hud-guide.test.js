import {test} from 'node:test'
import assert from 'node:assert/strict'
import {UPGRADES} from '../src/game/upgrades.js'
import {vec} from '../src/game/common.js'
import {Guide} from '../src/guide.js'

// The hints. Each one answers what the player has just done, once in a run.
const FRAME=1/60,cheapest=Math.min(...UPGRADES.map(upgrade=>upgrade.prices[0]))
function town({mode='free',...career}={}){
  const arena={time:0,haul:null,career:{points:0,owned:{},...career},missions:{run:null},score:{mode}}
  return {arena,player:{eye:vec(0,1.7,0),dir:vec(0,0,-1),craft:null,vanished:false}}
}
// Plays `seconds` of frames and collects what the guide has to say, the key first.
function watch(guide,{arena,player},seconds,from=0){
  const news=[]
  for(let i=0;i<Math.round(seconds/FRAME);i++){
    arena.time=from+i*FRAME
    const hint=guide.look(arena,player,arena.time)
    if(hint)news.push([hint.key,hint.text,hint.sub].filter(Boolean).join(' · '))
    assert.ok(!hint||hint.kind==='hint')
  }
  return news
}

test('the first step into a tower says once in a run where the stairs lead',()=>{
  const run=town(),guide=new Guide(),line='The stairs lead up to the roof'
  assert.deepEqual(watch(guide,run,1),[])
  // Whoever lands on an upper floor through a window has other things to see.
  run.arena.inside={floor:7}
  assert.deepEqual(watch(guide,run,1,1),[])
  run.arena.inside={floor:0}
  assert.deepEqual(watch(guide,run,1,2),[line])
  run.arena.inside=null
  watch(guide,run,1,3)
  run.arena.inside={floor:0}
  assert.deepEqual(watch(guide,run,1,4),[])
  // A new city, a new run.
  const next=town()
  next.arena.inside={floor:0}
  assert.deepEqual(watch(guide,next,1,5),[line])
})

const keep='Get out of sight until the stars are gone · Then the haul is yours'
const hunt=(worth,more)=>({hunted:true,worth,last:null,...more})

test('a haul worth keeping says once in a run how it becomes safe, unless he has done that already',()=>{
  const guide=new Guide(),run=town()
  run.arena.haul=hunt(299)
  assert.deepEqual(watch(guide,run,2),[])
  run.arena.haul.worth=300
  assert.deepEqual(watch(guide,run,20,2),[keep])
  // Half of it was lost, and the next hunt begins. It has been said.
  run.arena.haul=hunt(900,{last:{kind:'half',points:150,at:22}})
  assert.deepEqual(watch(guide,run,10,22),[])
  const next=town(),done=town()
  next.arena.haul=hunt(500)
  assert.deepEqual(watch(guide,next,10,32),[keep])
  done.arena.haul=hunt(0,{hunted:false,last:{kind:'safe',points:120,at:0}})
  watch(guide,done,1)
  done.arena.haul=hunt(4000,{last:{kind:'half',points:10,at:9}})
  assert.deepEqual(watch(guide,done,20,1),[])
})

test('the first haul that pays for an upgrade says so at once, not later and not to somebody who has bought one',()=>{
  const safe=(points,career,at=1)=>{
    const run=town({points,...career})
    run.arena.haul={hunted:false,worth:0,last:{kind:'safe',points:400,at}}
    return watch(new Guide(),run,8)
  }
  assert.equal(safe(cheapest-1).length,0)
  const [hint,...more]=safe(cheapest)
  assert.ok(/^Tab · /.test(hint)&&!more.length)
  assert.equal(safe(cheapest*3,{owned:{armor:1}}).length,0)
  // Points from an earlier game are no answer to anything.
  assert.deepEqual(watch(new Guide(),town({points:cheapest*3}),90),[])
})
