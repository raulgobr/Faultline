import test from 'node:test'
import assert from 'node:assert/strict'
import {EDGE,PITCH,vec} from '../src/game/common.js'
import {Physics,stepSize as dt} from '../src/game/physics.js'
import {foot,harborRun} from './helpers/harbor-run.js'

await Physics.ready()
// Middle of the street along the water.
const rim=Math.floor(EDGE/PITCH)*PITCH

// Fastest turn of a craft while the test runs, in radians per second.
function turning(craft){
  let last=craft.yaw,most=0
  return {get most(){return most},watch(){
    const d=Math.abs(Math.atan2(Math.sin(craft.yaw-last),Math.cos(craft.yaw-last)))/dt
    last=craft.yaw
    most=Math.max(most,d)
  }}
}

test('with every street around the target blocked the cargo gets ashore as near as it can',t=>{
  const {arena,run,call,wreck}=harborRun(t)
  for(let x=-160;x<=160;x+=4)for(let z=-160;z<=160;z+=4){
    const off=v=>Math.abs(v-Math.round(v/PITCH)*PITCH)
    if(off(x)<9||off(z)<9)wreck(x,z,2,4)
  }
  const unit=call('tank',vec(0,0,0)),[craft]=arena.landings,first=craft.slip
  assert.ok(run(40,()=>!unit.aboard),'it lands')
  assert.ok(craft.slip===first&&unit.route.length>30)
  assert.ok(run(30,()=>unit.stopped),'it gets to its place')
  assert.ok(foot(unit)>=0&&Math.max(Math.abs(unit.p.x),Math.abs(unit.p.z))<EDGE-10)
  // The craft is free for the next one.
  assert.ok(run(60,()=>!arena.landings.length))
  assert.ok(unit.hp===unit.maxHp)
})

test('a craft that finds no way ashore at three slips takes its cargo home again',t=>{
  const {arena,response,run,call,wreck}=harborRun(t)
  // The hard standings and the first corners are free, and all roads end there.
  for(let i=-4;i<4;i++)for(const side of [-rim,rim]){
    wreck((i+.5)*PITCH,side,4,16)
    wreck(side,(i+.5)*PITCH,16,4)
  }
  for(let i=-3;i<=3;i++)for(const side of [-1,1]){
    wreck(i*PITCH,side*(rim-PITCH*.5),16,4)
    wreck(side*(rim-PITCH*.5),i*PITCH,4,16)
  }
  const unit=call('tank',vec(0,0,0)),[craft]=arena.landings,tried=new Set(),spin=turning(craft)
  let free=0
  assert.ok(run(240,()=>{
    spin.watch()
    tried.add(craft.slip)
    if(unit.leaving)free||=arena.time
    return !arena.landings.length
  }),'still at '+craft.stage.name)
  run(2*dt)
  assert.equal(craft.failed.length,3)
  assert.ok(tried.size>=3&&tried.size<=4,`${tried.size} slips`)
  assert.ok(free&&!unit.body&&!response.units.includes(unit),'the wave has its place back')
  assert.ok(spin.most<.7,`it turns by ${spin.most.toFixed(2)} radians per second`)
})

test('when the alarm is over a craft far out turns round, one with firefighters comes in',t=>{
  const {arena,response,run,call}=harborRun(t),tank=call('tank',vec(0,0,140)),engine=call('engine',vec(200,0,0))
  const [first,second]=arena.landings
  assert.ok(second&&tank.aboard===first&&engine.aboard===second)
  run(4)
  response.level=0
  response.points=0
  assert.ok(run(40,()=>!engine.aboard),'the engine lands')
  assert.ok(run(60,()=>!arena.landings.length))
  assert.ok(!tank.body&&tank.hp===tank.maxHp&&!first.failed.length)
})

test('whoever is still on the ramp when a craft goes down has no road any more',t=>{
  const {arena,run,call}=harborRun(t),unit=call('tank'),[craft]=arena.landings
  assert.ok(run(40,()=>craft.rolling.length))
  assert.ok(unit.route&&!unit.aboard)
  for(let i=0;i<5&&craft.afloat;i++)arena.blast(craft.p.clone().addScaledVector(craft.v,0).add(vec(0,2,0)),9.6)
  assert.ok(!craft.afloat&&unit.hp>0)
  assert.ok(!unit.route&&unit.dislodged&&!unit.stopped,'nobody drives it')
  assert.ok(run(30,()=>unit.hp<=0),'it goes down as well')
  run(3)
  assert.equal(arena.score.counts.tank,1)
  assert.equal(arena.response.units.length,0)
})
