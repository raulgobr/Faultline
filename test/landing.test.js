import test from 'node:test'
import assert from 'node:assert/strict'
import {vec} from '../src/game/common.js'
import {Physics} from '../src/game/physics.js'
import {EDGE} from '../src/game/common.js'
import {WATER} from '../src/game/world.js'
import {slips} from '../src/game/landing-craft.js'
import {FLEET} from '../src/game/landing-model.js'
import {inView} from '../src/game/spawn-sight.js'
import {foot,harborRun,inland} from './helpers/harbor-run.js'

await Physics.ready()

test('vehicles called one after another share a craft and roll off in the order of their calls',t=>{
  const {arena,cues,run,call}=harborRun(t),called=arena.time
  const first=call('apc')
  assert.ok(first)
  const [craft]=arena.landings
  assert.ok(first.aboard===craft&&!inView(arena,craft.p,2),'it starts where nobody looks')
  run(1)
  const second=call('patrol')
  run(1)
  const third=call('tank'),units=[first,second,third],landed=[]
  assert.equal(arena.landings.length,1)
  assert.ok(units.every(u=>u&&u.aboard===craft)&&craft.cargo.length===3)
  const {slip}=craft
  let lowest=Infinity
  run(34,()=>{
    for(const u of units){
      if(u.aboard){
        // On deck, whatever the swell does.
        const over=foot(u)-craft.p.y
        assert.ok(over>2.2&&over<3.1,`${u.kind} stands ${over.toFixed(2)} m above the water line`)
        assert.equal(u.route,null)
      }else if(!landed.includes(u))landed.push(u)
      if(inland(u,slip)>-3)lowest=Math.min(lowest,foot(u))
    }
    if(!first.at&&inland(first,slip)>0)first.at=arena.time
    return landed.length===3&&!craft.rolling.length
  })
  assert.deepEqual(landed.map(u=>units.indexOf(u)),[0,1,2])
  const wait=first.at-called
  assert.ok(wait>=12&&wait<=25,`the first one is on land after ${wait.toFixed(1)} s`)
  assert.equal(cues.filter(c=>c.kind==='rampDown').length,1)
  assert.ok(lowest>-1.2&&units.every(u=>foot(u)>=0&&foot(u)<.12),'all of them stand on the street')
  assert.ok(units.every(u=>u.hp===u.maxHp&&u.route))
})

test('a craft that has done its work goes home and leaves nothing behind',t=>{
  const {arena,run,call}=harborRun(t)
  call('patrol')
  const [craft]=arena.landings,{gate}=craft
  assert.ok(craft.body&&gate.body)
  assert.ok(run(110,()=>!arena.landings.length),'still at '+craft.stage.name)
  assert.ok(!craft.body&&!gate.body&&craft.hp===craft.maxHp)
  assert.equal(arena.score.counts.landing??0,0)
})

test('four craft at most are under way, each for a slip of its own',t=>{
  const {arena,call}=harborRun(t)
  const units=Array.from({length:FLEET*2},()=>call('tank'))
  // Two tanks fill a craft, see WELL in landing-model.js.
  assert.ok(units.every(Boolean))
  assert.equal(arena.landings.length,FLEET)
  assert.equal(new Set(arena.landings.map(o=>o.slip)).size,FLEET)
  assert.ok(arena.landings.every(o=>o.cargo.length===2))
  for(const a of arena.landings)for(const b of arena.landings)
    assert.ok(a===b||a.p.distanceTo(b.p)>40,'they do not start inside each other')
  assert.ok(!call('tank')&&arena.landings.length===FLEET,'the ninth has to wait')
})

test('a sinking craft takes its cargo along, and everything counts once',t=>{
  const {arena,response,run,call}=harborRun(t)
  const units=[call('tank'),call('apc')],[craft]=arena.landings
  run(6)
  arena.blast(vec(-6,1,4).applyQuaternion(craft.q).add(craft.p),9.6)
  arena.blast(vec(4,1,4).applyQuaternion(craft.q).add(craft.p),9.6)
  assert.ok(craft.hp<craft.maxHp*.5&&craft.fires.length,'it burns')
  run(24,()=>!craft.afloat)
  assert.ok(!craft.afloat&&!craft.gate,'it goes down')
  run(30,()=>!arena.landings.length)
  assert.equal(arena.landings.length,0)
  assert.ok(units.every(u=>u.hp<=0&&!u.aboard))
  run(1)
  assert.equal(response.units.length,0)
  const {counts}=arena.score
  assert.equal(counts.landing,1)
  assert.equal(counts.tank,1)
  assert.equal(counts.apc,1)
})

test('rounds hit the hull, the raised ramp and whoever stands on deck',t=>{
  const {arena,run,call}=harborRun(t),tank=call('tank'),[craft]=arena.landings
  run(6)
  // From the side at the hull, from ahead at the ramp, from above at the tank.
  const shoot=(from,to,type)=>{
    const origin=vec(...from).applyQuaternion(craft.q).add(craft.p)
    const dir=vec(...to).applyQuaternion(craft.q).add(craft.p).sub(origin).normalize()
    const hit=arena.physics.ray(origin,dir,200)
    return {hit,dir}
  }
  assert.ok(shoot([0,3,40],[0,1.2,0]).hit?.obj===craft)
  assert.ok(shoot([50,4,0],[0,4,0]).hit?.obj===craft.gate)
  assert.ok(shoot([craft.cargo[0].deck,30,.5],[craft.cargo[0].deck,0,.5]).hit?.obj===tank)
  const {hp}=craft
  const origin=vec(50,4,0).applyQuaternion(craft.q).add(craft.p),dir=vec(-1,0,0).applyQuaternion(craft.q)
  arena.step(1/60,{origin,dir,weapon:0,fire:true})
  run(.6)
  assert.ok(craft.hp<hp,'a hit on the ramp counts for the craft')
})
