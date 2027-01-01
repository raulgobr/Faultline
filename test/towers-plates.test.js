import test from 'node:test'
import assert from 'node:assert/strict'
import {Arena} from '../src/game/arena.js'
import {vec} from '../src/game/common.js'
import {createSystems} from '../src/game/systems.js'
import {Player} from '../src/game/player.js'
import {Physics} from '../src/game/physics.js'
import {unsupported} from '../src/game/steelwork-fall.js'

await Physics.ready()

const meridian=(hear=()=>{})=>{
  const arena=new Arena('free',hear,false,{areas:['meridian']})
  createSystems(arena,new Player())
  return arena
}
const named=(arena,name)=>arena.structures.list.find(s=>s.name===name)
const standing=s=>s.members.filter(m=>m.standing).length
const run=(arena,steps)=>{for(let i=0;i<steps;i++)arena.step(1/60,{origin:vec(1190,2,-60),dir:vec(1),weapon:0,fire:false})}
const highest=arena=>Math.max(0,...[...arena.structures.wrecks].map(w=>w.p.y+w.s.y/2))

test('a tower of floor plates falls when its columns at the street are gone',()=>{
  const arena=meridian(),helix=named(arena,'Helix House'),before=standing(helix)
  for(const id of ['post0','post1','post2','post3'])arena.structures.strike(helix.ids.get(id),1e4,helix.ids.get(id).p.clone(),vec(0,0,1))
  assert.ok(standing(helix)<before*.2,'only the hall is left')
  run(arena,660)
  // The storeys crush each other on the way, so it is all down within eleven seconds.
  const {wrecks}=arena.structures,top=highest(arena),slabs=[...arena.active].filter(o=>o.kind==='rubble'&&o.originTower===helix).length
  assert.ok(top<60,'nothing is left up there, the highest piece ends at '+top.toFixed(0)+' m')
  assert.ok(slabs>30,slabs+' slabs and panels lie on the heap')
  assert.ok(wrecks.size+slabs<280,'and the heap stays cheap: '+wrecks.size+' pieces')
})

test('a tower that hangs on the core of its hall gives way storey by storey, and the town hears it',()=>{
  const heard={collapse:0,crushFront:0},arena=meridian(kind=>{if(kind in heard)heard[kind]++}),sail=named(arena,'Hotel Mainsail')
  for(let i=0;i<8;i++){const post=sail.ids.get('post'+i);arena.structures.strike(post,1e4,post.p.clone(),vec(0,0,1))}
  run(arena,480)
  assert.ok(highest(arena)<40,'it does not stay on the last walls, the highest piece ends at '+highest(arena).toFixed(0)+' m')
  assert.ok(heard.collapse>0&&heard.collapse<4,heard.collapse+' alarms for one building')
  assert.ok(heard.crushFront>8,heard.crushFront+' storeys blow out their dust')
})

test('one walks in at the door of Helix House and up three flights of its stairs',()=>{
  const arena=meridian(),helix=named(arena,'Helix House'),{physics}=arena
  const at=(x,z)=>vec(x,0,z).applyQuaternion(helix.q).add(helix.p),eye=at(-3.6,-15).setY(2)
  for(const [x,z] of [[-3.6,-9.4],[0,-6],[-.75,-3.8],[-.75,3.8],[.75,3.8],[.75,-3.8],[-.75,-3.8],[-.75,3.8]]){
    const goal=at(x,z),far=()=>Math.hypot(goal.x-eye.x,goal.z-eye.z)
    for(let i=0;i<400&&far()>.12;i++){const d=far();physics.move(eye,vec((goal.x-eye.x)/d*.07,-.07,(goal.z-eye.z)/d*.07))}
    assert.ok(far()<=.12,`he is stopped ${far().toFixed(1)} m before ${x}, ${z}, at a height of ${(eye.y-1.68).toFixed(1)} m`)
  }
  assert.ok(Math.abs(eye.y-1.68-12.2)<.4,'he stands on the third floor, at '+(eye.y-1.68).toFixed(1)+' m')
})

test('the plan of Meridian keeps to its budget of towers and holds together',()=>{
  const arena=meridian(),towers=arena.structures.list.filter(s=>['tower','needle'].includes(s.def.role))
  assert.ok(towers.length===7&&towers.every(s=>s.def.snaps),'seven towers of their own shape, which all know how to fall')
  const bays=arena.city.towers.filter(b=>b.area==='meridian').reduce((sum,b)=>sum+b.nx*b.nz*b.levels,0)
  assert.ok(bays>500&&bays<=1400,bays+' bays x storeys')
  for(const s of towers)for(const m of s.members)assert.ok(Math.hypot(m.c.x,m.c.z)<48,`${m.id} of ${s.name} stays on its lot`)
  // Nothing floats: with every member standing the whole of each tower is held.
  for(const s of towers)assert.ok(unsupported(s).length===0,s.name+' is held')
})
