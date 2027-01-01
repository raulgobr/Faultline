import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Arena} from '../src/game/arena.js'
import {Physics} from '../src/game/physics.js'
import {createSystems} from '../src/game/systems.js'
import {vec} from '../src/game/common.js'
import {district} from '../src/game/district.js'
import {buildStructure} from '../src/game/steelwork-model.js'
import {unsupported} from '../src/game/steelwork-fall.js'

await Physics.ready()
const eye={origin:vec(985,14,86),dir:vec(0,0,1)}
function town(){
  const heard=[],arena=new Arena('free',(kind,p)=>heard.push([kind,p?.clone?.()]),false,{areas:['meridian']})
  createSystems(arena,null)
  return {arena,heard,dome:arena.structures.list.find(s=>s.def.role==='arena')}
}
const run=(arena,seconds)=>{for(let i=0;i<seconds*60;i++)arena.step(1/60,eye)}
const up=(s,id)=>s.members.filter(m=>m.standing&&m.id.startsWith(id)).length

test('every member of the halls has something under it',()=>{
  const mine=district({areas:['meridian']}).structures.filter(s=>s.halls)
  assert.ok(mine.length>1)
  for(const def of mine){
    const loose=unsupported(buildStructure(def)).map(m=>m.id)
    assert.equal(loose.join(' '),'',def.name)
  }
})

test('the dome holds without two of its fields, and comes down when its ring breaks',()=>{
  const {arena,heard,dome}=town(),hit=id=>{const m=dome.ids.get(id);arena.structures.strike(m,900,m.p.clone(),null)}
  hit('shell4');hit('shell11')
  run(arena,2)
  assert.equal(up(dome,'ring'),20)
  assert.ok(up(dome,'shell')===18&&up(dome,'hub')===1,'two holes, and the rest stands')
  hit('ring15')
  run(arena,.3)
  assert.ok(up(dome,'ring')>17&&up(dome,'hub')===1,'the ring groans before it opens')
  run(arena,3)
  assert.equal(up(dome,'ring')+up(dome,'shell')+up(dome,'crown')+up(dome,'hub'),0,'nothing of the roof is left up there')
  run(arena,3)
  assert.ok(dome.ids.get('hub').wreck.p.y<12,'the middle lies on the court')
  assert.ok(up(dome,'frame')>12&&up(dome,'high')>12,'most of the tiers still stand')
  const count=kind=>heard.filter(a=>a[0]===kind).length
  assert.ok(count('glassRain')>=25,`${count('glassRain')} fields lost their panes`)
  assert.ok(count('crushFront')>=4,'dust runs up the tiers')
})
