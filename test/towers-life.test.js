import assert from 'node:assert/strict'
import test from 'node:test'
import {Arena} from '../src/game/arena.js'
import {createSystems,hearSystems} from '../src/game/systems.js'
import {SHOT_OUT,vec} from '../src/game/common.js'
import {Player} from '../src/game/player.js'
import {Physics,stepSize} from '../src/game/physics.js'

await Physics.ready()

function town(t){
  const heard=[],player=new Player()
  const arena=new Arena('free',(...a)=>{heard.push(a);if(arena.listeners)hearSystems(arena,...a)},false,{areas:['meridian']})
  t.after(()=>arena.dispose())
  createSystems(arena,player)
  return {arena,player,heard,meridian:arena.meridian}
}
const run=(system,seconds)=>{for(let i=0;i<seconds/stepSize;i++)system.step(stepSize)}

test('the lift of the needle takes whoever walks in up to the deck and lets him out there',t=>{
  const {player,meridian}=town(t),{lift}=meridian
  player.flying=false
  player.eye.copy(lift.p).setY(lift.p.y+1.68)
  run(meridian,2)
  assert.ok(lift.rider===player,'the door has closed behind him')
  run(meridian,25)
  assert.ok(lift.rider===null&&lift.resting,'it has arrived')
  assert.ok(Math.abs(player.eye.y-1.68-208.2)<.6,'he stands on the deck, at '+player.eye.y.toFixed(1))
  run(meridian,4)
  assert.ok(player.eye.y>200,'it does not take him down again before he has got out')
})

test('without the mains the lift creeps down and does not start again',t=>{
  const {arena,player,meridian}=town(t),{lift}=meridian
  player.flying=false
  player.eye.copy(lift.p).setY(lift.p.y+1.68)
  run(meridian,8)
  const high=lift.h
  arena.power.lit=()=>false
  run(meridian,3)
  assert.ok(high>40&&lift.h<high-4&&lift.h>high-14,'it creeps: from '+high.toFixed(0)+' to '+lift.h.toFixed(0))
  run(meridian,40)
  assert.ok(lift.h===0&&lift.resting&&lift.rider===null,'it waits at the street')
})

test('when the mast of the needle comes down, radar and police radio are dead for a minute',t=>{
  const {arena,heard,meridian}=town(t),{needle}=meridian
  assert.ok(meridian.silent===0)
  arena.structures.strike(needle.ids.get('mast2'),1e4,needle.ids.get('mast2').p.clone(),vec(1,0,0))
  run(meridian,.1)
  assert.ok(meridian.silent>55,'silent for '+meridian.silent)
  assert.ok(heard.some(([kind,,,,news])=>kind==='notice'&&news.text==='Radio silence'))
  run(meridian,62)
  assert.ok(meridian.silent===0,'the spare mast has taken over')
})

test('the shock wave of the reactor breaks the glass that looks at it, the near side first',t=>{
  const {arena,meridian}=town(t),core=vec(640,20,-400),glass=s=>s.m.parts.some(a=>a.glassEdge===SHOT_OUT)
  arena.reactor={state:'blast',front:500,p:core}
  run(meridian,3)
  const first=meridian.sheets.filter(glass)
  assert.ok(first.length>10&&first.every(s=>s.p.distanceTo(core)<500),first.length+' sheets are broken')
  assert.ok(first.every(s=>s.out.dot(vec().subVectors(core,s.p))>0),'only what looks at it')
  arena.reactor.front=1200
  run(meridian,8)
  assert.ok(meridian.sheets.filter(glass).length>first.length*2,'then the rest of the town')
})

test('the storeys round the player open their windows, and close again behind him',t=>{
  const {arena,player,meridian}=town(t),{floors}=meridian,helix=floors.list.filter(f=>f.lot===104)
  assert.ok(helix.length>15&&floors.open.length===0,'every storey of the tower is known')
  const tenth=helix.find(f=>f.level===10)
  player.eye.set(tenth.x+6,tenth.y,tenth.z)
  run(meridian,1)
  assert.ok(tenth.clear===1&&floors.open.every(f=>f.lot===104&&Math.abs(f.level-10)<3),'his own and its neighbours')
  assert.ok(tenth.core.open&&tenth.core.rooms.length>4&&tenth.core.boxes.length>2,'with what stands in them')
  player.eye.set(tenth.x+90,tenth.y,tenth.z+10)
  run(meridian,1)
  assert.ok(tenth.clear===0&&!floors.open.includes(tenth)&&!tenth.core.open,'painted rooms again from afar')
  const sheet=tenth.core.holds.find(m=>m.id.startsWith('wall'))
  arena.structures.strike(sheet,1e4,sheet.p.clone(),vec(1,0,0))
  run(meridian,.1)
  assert.ok(tenth.core.open&&!tenth.core.boxes,'a hole in the front shows them from everywhere')
})
