import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Arena} from '../src/game/arena.js'
import {Physics} from '../src/game/physics.js'
import {Player} from '../src/game/player.js'
import {heightAt} from '../src/game/terrain.js'
import {WATER} from '../src/game/world.js'
import {EYE,slope,steepness,walkerIn} from './helpers/hills.js'

await Physics.ready()
const events=[]
const arena=new Arena('free',(kind,p)=>{if(events.length<4000)events.push({kind,p})},false,{areas:[]})
const player=new Player(),walk=walkerIn(arena,player)
test.after(()=>arena.dispose())

test('whoever walks over a hill keeps his feet on it, up and down',()=>{
  const s=slope(18,30,{up:25,down:5})
  walk.keys.clear()
  walk.keys.add('KeyW')
  walk.put(s.x,s.z,s.yaw)
  const up=walk.run(150),top=player.eye.clone()
  assert.ok(up.air<=2,'left the ground on the way up in '+up.air+' of 150 frames')
  assert.ok(top.y>s.y+EYE+2,'climbed '+(top.y-s.y-EYE).toFixed(1)+' m')
  walk.put(top.x,top.z,s.yaw+Math.PI)
  const down=walk.run(150)
  assert.ok(down.air<=2,'hopped downhill in '+down.air+' of 150 frames')
  assert.ok(up.below<.02&&down.below<.02,'sank in')
  assert.ok(up.far<down.far*.86,'uphill '+up.far.toFixed(1)+' m, downhill '+down.far.toFixed(1)+' m')
})

test('nobody walks up a cliff, and whoever stands on one slides down to its foot',()=>{
  const s=slope(58,75,{low:30,up:4,down:16})
  walk.keys.clear()
  walk.put(s.x,s.z,s.yaw)
  events.length=0
  let slid=0
  const fall=walk.run(420,()=>{slid=Math.max(slid,player.sliding)})
  assert.ok(player.eye.y<s.y+EYE-6,'slid '+(s.y+EYE-player.eye.y).toFixed(1)+' m')
  assert.ok(slid>.5,'slid at '+slid.toFixed(2))
  assert.ok(fall.fastest<62&&fall.below<.02,'at '+fall.fastest.toFixed(0)+' m/s, '+fall.below.toFixed(2)+' m deep')
  assert.ok(steepness(player.eye.x,player.eye.z)<=49,'came to rest on '+steepness(player.eye.x,player.eye.z).toFixed(0)+' degrees')
  assert.ok(events.some(e=>e.kind==='trackDust'),'no dust')
  // Back up the same way, from below.
  walk.keys.add('KeyW')
  walk.keys.add('ShiftLeft')
  player.yaw=s.yaw
  player.orient()
  walk.run(420)
  assert.ok(player.eye.y<s.y+EYE,'climbed the cliff up to '+player.eye.y.toFixed(1)+' of '+s.y.toFixed(1))
})

test('the lake carries a swimmer, and a beach lets him out again',()=>{
  walk.keys.clear()
  walk.keys.add('KeyW')
  // From the south shore of the lake towards its middle.
  let z=-1100
  while(heightAt(-430,z)>-1)z-=4
  walk.put(-430,z+6,0)
  events.length=0
  walk.run(700)
  assert.ok(player.swimming&&heightAt(player.eye.x,player.eye.z)<WATER-3,'did not reach deep water')
  assert.ok(player.eye.y>WATER+.2&&player.eye.y<WATER+1.2,'eyes at '+player.eye.y.toFixed(2))
  assert.ok(events.some(e=>e.kind==='splash'))
  player.yaw=Math.PI
  player.orient()
  walk.keys.add('ShiftLeft')
  walk.run(1100)
  assert.ok(!player.swimming&&player.eye.y>WATER+1.6,'still in the water at '+player.eye.y.toFixed(2))
})
