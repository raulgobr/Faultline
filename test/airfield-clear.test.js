import assert from 'node:assert/strict'
import {test} from 'node:test'
import {Arena} from '../src/game/arena.js'
import {vec} from '../src/game/common.js'
import {Physics,stepSize} from '../src/game/physics.js'
import {createSystems,hearSystems} from '../src/game/systems.js'
import {runwayClear} from '../src/game/airfield.js'
import {POWER_HOUSE} from '../src/game/areas/airfield-gear.js'
import {LANES,MASTS,RUNWAYS,STANDS,STRIP,HALF_LANE} from '../src/game/airfield-plan.js'

await Physics.ready()

// What lies on the runways is seen by those who want to land there, and what stands on
// the field stays out of their way.
const eye=vec(0,1.7,1150),dir=vec(0,0,1)
function field(t){
  let arena
  arena=new Arena('free',(...a)=>{if(arena?.listeners)hearSystems(arena,...a)},false,{areas:['airfield']})
  createSystems(arena,{eye,dir})
  t.after(()=>arena.dispose())
  const run=seconds=>{for(let i=0;i<seconds/stepSize;i++)arena.step(stepSize,{origin:eye,dir,weapon:0,fire:false})}
  return {arena,run}
}

test('a crater and a wreck close the runway on which they lie, and no other',t=>{
  const {arena,run}=field(t),[north,south]=RUNWAYS
  run(.1)
  assert.equal(runwayClear(arena,north.id),null)
  assert.equal(runwayClear(arena,south.id),null)
  const hole=arena.craters.hit(vec(120,.25,north.z+6),5.4)
  assert.ok(hole,'the runway cannot be cut')
  assert.ok(arena.streetHeight(vec(120,0,north.z+6))<-.5,'no hole in the runway')
  run(.7)
  const why=runwayClear(arena,north.id)
  assert.equal(why?.why,'crater')
  assert.ok(Math.abs(why.x-120)<8)
  assert.equal(runwayClear(arena,south.id),null)
  // A heavy piece as the tower sees it, see airtraffic-watch.js.
  const {structures,airtraffic}=arena,piece={mass:9,p:vec(-300,1,south.z-4),s:vec(6,1,3)}
  // An answer is kept for half a second.
  run(.7)
  structures.wrecks.add(piece)
  airtraffic.watch.survey()
  const lies=runwayClear(arena,south.id)
  structures.wrecks.delete(piece)
  assert.equal(lies?.why,'wreck')
  assert.equal(lies.x,-300)
  run(.7)
  assert.equal(runwayClear(arena,south.id),null)
})

test('nothing but lights stands on the runways, their strips and the lanes',t=>{
  const {arena}=field(t),low=new Set(['sign'])
  const solid=[...arena.objects.map(o=>({name:o.kind,p:o.p,s:o.s})),...arena.structures.list.flatMap(s=>s.members.flatMap(m=>m.hulls.map(h=>({name:s.name+' '+m.id,p:m.p,s:h.s}))))]
  for(const {z,x0,x1} of RUNWAYS)
    for(const a of solid)if(a.p.x>x0&&a.p.x<x1&&Math.abs(a.p.z-z)<STRIP)assert.ok(low.has(a.name)&&a.s.y<1.4&&Math.abs(a.p.z-z)>35,`${a.name} at ${a.p.x.toFixed(0)}, ${a.p.z.toFixed(0)}`)
  for(const {at,axis,from,to} of LANES)for(const a of solid){
    const along=axis?a.p.x:a.p.z,off=Math.abs((axis?a.p.z:a.p.x)-at)
    assert.ok(along<from-2||along>to+2||off>HALF_LANE+3,`${a.name} on a lane at ${a.p.x.toFixed(0)}, ${a.p.z.toFixed(0)}`)
  }
  // A wide airliner reaches thirty metres to both sides of its lane, and the vehicles of
  // the ramp have a road and a loop for the buses south of the remote stands.
  const yards=solid.filter(a=>a.p.x>340&&a.p.x<990&&a.p.z>880&&a.p.z<936)
  assert.ok(yards.length>100,yards.length+' things on the remote stands')
  for(const {id,at,axis} of LANES.filter(l=>/^(A|P.)$/.test(l.id)))for(const a of yards){
    const off=Math.abs((axis?a.p.z:a.p.x)-at)
    assert.ok(off>30.5,`${a.name} below the wings on lane ${id} at ${a.p.x.toFixed(0)}, ${a.p.z.toFixed(0)}`)
  }
  for(const a of yards)assert.ok(a.p.z<919&&(a.p.x<950||a.p.x>961),`${a.name} on the road at ${a.p.x.toFixed(0)}, ${a.p.z.toFixed(0)}`)
  for(const [x,z] of MASTS)for(const {at,axis,from,to} of LANES){
    const along=axis?x:z,off=Math.abs((axis?z:x)-at)
    assert.ok(along<from||along>to||off>31.5,`a mast in the way of wings at ${x}, ${z}`)
  }
  // Who is pushed back crosses his lane with the whole tail, up to fifty metres beyond it.
  for(const s of STANDS){
    const {at,axis}=LANES.find(l=>l.id===s.lane),far=Math.abs(at-(axis?s.z:s.x)),way=Math.sign(at-(axis?s.z:s.x))
    for(const [x,z] of MASTS){
      const beyond=((axis?z:x)-at)*way
      assert.ok(Math.abs(axis?x-s.x:z-s.z)>12||beyond<-far||beyond>53,`a mast behind stand ${s.id} at ${x}, ${z}`)
    }
  }
})

test('the runways stay dark after a cut when the house of the emergency power has fallen',t=>{
  const {arena,run}=field(t)
  run(.1)
  arena.power.cut(0,952,Infinity)
  run(2)
  assert.deepEqual([...arena.airfield.power],[0,0])
  run(10)
  assert.ok(arena.airfield.power[0]>.9&&!arena.airfield.power[1])
  const house=arena.structures.list.find(s=>s.name===POWER_HOUSE),walls=house.ids.get('walls')
  for(let i=0;i<8&&walls.standing;i++)arena.blast(walls.p.clone(),9,vec(0,-1),null)
  assert.ok(!walls.standing,'the house holds')
  run(1)
  assert.equal(arena.airfield.power[0],0)
})
