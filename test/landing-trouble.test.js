import test from 'node:test'
import assert from 'node:assert/strict'
import {vec} from '../src/game/common.js'
import {Physics} from '../src/game/physics.js'
import {foot,harborRun,inland} from './helpers/harbor-run.js'

await Physics.ready()

// Metres between two hulls, negative when they overlap.
function between(a,b){
  const outline=o=>[[1,1],[1,-1],[-1,-1],[-1,1]].map(([i,j])=>{
    const x=i*o.s.x*.5,z=j*o.s.z*.5,cos=Math.cos(o.yaw),sin=Math.sin(o.yaw)
    return [o.p.x+cos*x+sin*z,o.p.z-sin*x+cos*z]
  })
  const one=outline(a),two=outline(b)
  let most=-Infinity
  for(const o of [a,b])for(const angle of [o.yaw,o.yaw+Math.PI/2]){
    const nx=Math.cos(angle),nz=-Math.sin(angle),shade=points=>points.map(([x,z])=>x*nx+z*nz)
    const p=shade(one),q=shade(two)
    most=Math.max(most,Math.min(...p)-Math.max(...q),Math.min(...q)-Math.max(...p))
  }
  return most
}

test('landing craft keep clear of each other and of the boats on their courses',t=>{
  const {arena,run,call}=harborRun(t)
  for(let i=0;i<8;i++)assert.ok(call('tank'))
  assert.equal(arena.landings.length,4)
  let least=Infinity,k=0
  run(66,()=>{
    if(++k%6)return
    const {landings,boats}=arena
    for(const o of landings)for(const b of [...landings,...boats])if(o!==b&&b.afloat)least=Math.min(least,between(o,b))
  })
  assert.ok(least>2,`nearest hulls ${least.toFixed(1)} m apart`)
})

test('a craft whose slip is blocked under way lands its cargo at another one',t=>{
  const {arena,player,run,call}=harborRun(t),unit=call('apc'),[craft]=arena.landings,first=craft.slip
  run(4)
  // Somebody stands in the mouth of the street.
  player.eye.set(first.x+first.dx*3,1.7,first.z+first.dz*3)
  assert.ok(run(45,()=>!unit.aboard),'it lands')
  assert.ok(craft.slip!==first&&unit.hp===unit.maxHp)
  run(4)
  assert.ok(inland(unit,craft.slip)>0&&foot(unit)>=0)
})

test('a craft at a quay that breaks backs out with its cargo and looks for another one',t=>{
  const {arena,player,run,call}=harborRun(t),units=[call('tank'),call('apc')],[craft]=arena.landings,first=craft.slip
  assert.ok(run(30,()=>craft.ramp>.9))
  // The first vehicle has no road yet, and now there is none at all.
  for(const u of units)u.asked=arena.time+3
  player.eye.set(first.x+first.dx*3,1.7,first.z+first.dz*3)
  assert.ok(run(60,()=>units.every(u=>!u.aboard)),'still '+craft.stage.name)
  assert.ok(craft.slip!==first&&units.every(u=>u.hp===u.maxHp))
})

test('nobody is paid for a craft that the city sinks by itself',t=>{
  const {arena,run,call}=harborRun(t),units=[call('tank'),call('patrol')],[craft]=arena.landings
  run(5)
  const {points}=arena.score
  arena.unpaid=true
  for(let i=0;i<4&&craft.afloat;i++)arena.blast(craft.p.clone().add(vec(0,2,0)),9.6)
  arena.unpaid=false
  assert.ok(!craft.afloat)
  assert.ok(run(30,()=>!arena.landings.length))
  const {counts}=arena.score
  assert.ok(units.every(u=>u.hp<=0))
  assert.equal(arena.score.points,points)
  assert.ok(!counts.landing&&!counts.tank&&!counts.patrol)
})

test('nothing appears in front of somebody who has the whole harbour in sight',t=>{
  // High above the city, looking down.
  const {arena,run,call}=harborRun(t,{eye:[0,900,0],dir:[0,-1,0]}),from=arena.time
  let unit=call('tank')
  assert.equal(unit,null)
  run(20,()=>{
    if(!unit&&arena.time%.5<1/60)unit=call('tank')
    return !!unit
  })
  // It gives up waiting after a while and comes from far out.
  assert.ok(unit&&arena.time-from>8&&arena.time-from<12,`after ${(arena.time-from).toFixed(1)} s`)
  const [{p,slip}]=arena.landings
  assert.ok(Math.hypot(p.x-slip.x,p.z-slip.z)>110)
})

test('the gun on the wheelhouse is manned at three stars, and its crew reports the player',t=>{
  const {arena,response,cues,run,call}=harborRun(t,{eye:[100,1.7,225],dir:[0,0,-1],level:2})
  const shots=()=>cues.filter(c=>c.kind==='enemyShot').length,unit=call('patrol'),[craft]=arena.landings
  assert.ok(run(20,()=>craft.track.length-craft.at<60))
  assert.equal(shots(),0)
  // Everybody else has lost him.
  response.level=3
  response.searching=true
  assert.ok(run(9,()=>shots()>3),`${shots()} shots`)
  assert.ok(unit.aboard===craft&&!response.searching)
})

test('a run can end while craft are under way',t=>{
  const {arena,run,call}=harborRun(t)
  call('tank');call('apc');call('tank')
  run(3)
  const landings=[...arena.landings]
  assert.ok(landings.length>1)
  arena.dispose()
  assert.equal(arena.landings.length,0)
  assert.equal(arena.physics,null)
})
