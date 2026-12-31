import {test} from 'node:test'
import assert from 'node:assert/strict'
import {TOOLS} from '../src/game/common.js'
import {Arena} from '../src/game/arena.js'
import {Player} from '../src/game/player.js'
import {Physics} from '../src/game/physics.js'
import {Response} from '../src/game/response.js'
import {strikeCraft} from '../src/game/pilot.js'
import {vec} from '../src/game/common.js'

await Physics.ready()

// A player in a real tank, with the city around them.
function seated(t){
  const arena=new Arena('free'),player=new Player()
  t.after(()=>arena.dispose())
  arena.response=Object.assign(new Response(arena,player),{level:6,points:1800,rng:()=>.37,reinforcements(){},hurt(){}})
  const u=arena.response.deploy('tank',vec(0,1.7,0))
  player.eye.copy(u.p).add(vec(3.4,.4,0))
  player.action('KeyZ',arena,{notify(){}})
  assert.ok(player.craft?.obj===u)
  return {arena,player}
}
// What opening the map does to the player, see vanish() in main.js.
function openMap(player){
  const stance=player.stance()
  Object.assign(player,{vanished:true,flying:true})
  return stance
}

test('closing the map puts back the seat as it was',t=>{
  const {player}=seated(t),before=openMap(player)
  player.arrival=.6
  player.vanished=false
  player.resume(before)
  assert.ok(player.craft&&!player.flying&&!player.vanished)
  assert.equal(player.arrival,0)
})

test('whoever lost the vehicle behind the map keeps the flight and the shield',t=>{
  const {arena,player}=seated(t),before=openMap(player)
  strikeCraft(arena,player,Infinity,player.eye.clone())
  assert.ok(!player.craft&&player.flying&&player.arrival>=3)
  const shield=player.arrival
  player.vanished=false
  player.resume(before)
  assert.ok(player.flying)
  assert.equal(player.arrival,shield)
})

test('a click with a blade in a vehicle says why nothing happens',()=>{
  const player=new Player(),said=[],ui={notify:text=>said.push(text)}
  const click=(weapon,craft,key='Fire')=>{
    Object.assign(player,{weapon,craft})
    said.length=0
    player.action(key,{},ui,{play(){}})
    return said.join()
  }
  const car={armed:false},tank={armed:true}
  TOOLS.forEach((tool,i)=>{
    assert.equal(/blade/i.test(click(i,car)),!!tool.reach,tool.name)
    // The trigger of a tank fires its gun, and on foot everything works.
    assert.equal(click(i,tank),'')
    assert.equal(click(i,null),'')
  })
  assert.match(click(TOOLS.findIndex(tool=>tool.reach),car,'Enter'),/blade/i)
})
