import test from 'node:test'
import assert from 'node:assert/strict'
import {EDGE,quat,vec} from '../src/game/common.js'
import {Physics} from '../src/game/physics.js'
import {harborSlips} from '../src/game/slipway.js'
import {cutBridges,harborRun,ledger} from './helpers/harbor-run.js'

// The harbour, the roads and the response together: once the bridges are gone,
// land vehicles come over the water and in no other way.
await Physics.ready()
const within=({x,z},more)=>Math.abs(x)<EDGE+more&&Math.abs(z)<EDGE+more
const names=list=>list.map(a=>a.kind).join(' ')

test('with all bridges down police, fire brigade, ambulance and army come over the water to the player',t=>{
  const city=harborRun(t,{eye:[0,1.7,60],level:5}),{arena,player,response,run}=city
  assert.ok(cutBridges(city))
  // The fire is in another quarter, where no army vehicles queue in the street.
  const fire=vec(-140,1,-56),rescue={engine:null,ambulance:null}
  const book=ledger(arena,u=>u.kind in rescue?fire:response.lastKnown)
  response.lastKnown.copy(player.eye)
  response.dispatch=0
  run(90,()=>{
    for(const kind in rescue)if(book.list.length>3)rescue[kind]||=response.deploy(kind,fire)
    book.watch()
  })
  const {list}=book
  assert.equal(new Set(list.map(a=>a.kind)).size,6,names(list))
  assert.ok(list.every(a=>a.craft),'everybody is first seen on a craft: '+names(list.filter(a=>!a.craft)))
  assert.ok(list.every(a=>a.jump<1),'nobody jumps')
  const early=list.filter(a=>a.called<list[0].called+25)
  assert.ok(early.length>=8,names(early))
  for(const {kind,ashore,off,nearest} of early){
    assert.ok(ashore&&off<16,`${kind} drives off at the slip, ${off.toFixed(1)} m from it`)
    assert.ok(nearest<70,`${kind} comes no nearer than ${nearest.toFixed(0)} m`)
  }
})

test('whoever goes down with a craft counts once, leaves the wave and is replaced over the water',t=>{
  const city=harborRun(t,{eye:[0,1.7,60],level:4}),{arena,player,response,run}=city
  assert.ok(cutBridges(city))
  const book=ledger(arena),{counts}=arena.score
  response.lastKnown.copy(player.eye)
  response.dispatch=0
  const loaded=()=>arena.landings.find(o=>o.cargo.length>1&&o.stage.name==='come')
  assert.ok(run(20,()=>{book.watch();return !!loaded()}))
  const craft=loaded(),lost=[...craft.cargo],wave=()=>response.units.filter(u=>u.hp>0&&u.kind!=='helicopter').length
  for(let i=0;i<5&&craft.afloat;i++)arena.blast(craft.p.clone().add(vec(0,2,0)),9.6)
  run(25,book.watch)
  assert.ok(lost.every(u=>u.hp<=0&&!response.units.includes(u)&&!u.aboard))
  for(const kind of new Set(lost.map(u=>u.kind)))assert.equal(counts[kind],lost.filter(u=>u.kind===kind).length,kind)
  assert.equal(counts.landing,1)
  // Patrol, armored carriers, tank: five of them at four stars.
  assert.ok(run(60,()=>{book.watch();return wave()>=5&&response.units.every(u=>!u.aboard)}),wave()+' in the wave')
  assert.ok(book.list.every(a=>a.craft&&a.jump<1))
  assert.equal(counts.landing,1)
})

test('with ruins in every slip nobody appears in a street, and the next free slip is used',t=>{
  const city=harborRun(t,{eye:[0,1.7,60],level:4}),{arena,player,response,run,wreck}=city
  assert.ok(cutBridges(city))
  // Heaps of rubble and burnt-out cars, in turn.
  for(const {x,z,dx,dz,id} of harborSlips){
    if(id%2)arena.ruins.push({kind:'ruin',p:vec(x+dx*9,1,z+dz*9),s:vec(7,2,7),q:quat()})
    else wreck(x+dx*9,z+dz*9,7,7)
  }
  arena.ruinRevision++
  response.lastKnown.copy(player.eye)
  response.dispatch=0
  const land=()=>response.units.filter(u=>u.kind!=='helicopter')
  assert.ok(!run(12,()=>land().length||arena.landings.length),'nobody comes')
  const open=harborSlips.find(s=>s.x===112&&s.z===EDGE),clear=list=>{
    const i=list.findIndex(a=>Math.hypot(a.p.x-open.x-open.dx*9,a.p.z-open.z-open.dz*9)<.1)
    if(i>=0)list.splice(i,1)
  }
  clear(arena.ruins)
  clear(arena.objects)
  assert.ok(run(12,()=>arena.landings.length),'somebody comes')
  assert.ok(arena.landings[0].slip===open&&land().every(u=>u.aboard))
  assert.ok(run(40,()=>land().some(u=>!u.aboard)))
  assert.ok(land().every(u=>u.aboard||Math.hypot(u.p.x-open.x,u.p.z-open.z)<16))
})

test('when the bridges fall under a convoy nobody else gets over them, and the wave comes by water',t=>{
  const city=harborRun(t,{eye:[0,1.7,60],level:4}),{arena,player,response,run}=city
  const book=ledger(arena)
  response.lastKnown.copy(player.eye)
  response.dispatch=0
  const onDeck=()=>response.units.filter(u=>u.route&&Math.abs(u.p.x)>EDGE&&Math.abs(u.p.x)<440)
  assert.ok(run(40,()=>{book.watch();return onDeck().length>1}),'two of them are on a deck')
  assert.ok(book.list.every(a=>!a.craft),'as long as there is a bridge')
  assert.ok(cutBridges(city))
  // Four bridges take a while. Whoever set off before the last one fell has come by road.
  book.watch()
  const cut=arena.time
  const outside=book.list.filter(a=>a.u.hp>0&&!within(a.u.p,-4))
  let crossed=0
  run(75,()=>{
    book.watch()
    for(const {u} of outside)if(u.hp>0&&u.body&&within(u.p,-4))crossed++
  })
  assert.equal(crossed,0)
  const later=book.list.filter(a=>a.called>cut)
  assert.ok(later.length>=5&&later.every(a=>a.craft&&a.jump<1),names(later))
  // On a craft, on its ramp, or in the streets: nobody in the wave is cut off.
  const now=response.units.filter(u=>u.kind!=='helicopter'&&u.hp>0&&!u.leaving),off=now.filter(u=>!u.aboard&&!within(u.p,14))
  assert.ok(now.length>=5&&!off.length,`${now.length} in the wave, `+off.map(u=>`${u.kind} at ${u.p.x|0},${u.p.z|0}`).join(', '))
})
