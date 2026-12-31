import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Crowd} from '../src/game/crowd.js'
import {GONE} from '../src/game/remains.js'
import {Arena} from '../src/game/arena.js'
import {Physics} from '../src/game/physics.js'
import {Targets} from '../src/game/targets.js'
import {crowdShapes} from '../src/game/crowd-mesh.js'
import {Effects} from '../src/game/effects.js'
import {vec,ID} from '../src/game/common.js'

const dt=1/60
const eye=vec(1,4,24)
const view={q:ID,eye,quality:'medium'}
function fixture(){
  const fx=new Effects(), events=[]
  const hole={i:0,j:1,p:vec(17.6,6.22,28),alive:false,wall:true}
  const tower={x:28,z:28,base:.22,w:26,d:26,top:8.22,nx:5,nz:5,dx:5.2,dz:5.2,
    rows:[{f:0},{f:1,scar:1,tiles:[hole]}]}
  const arena={fx,city:{towers:[tower],props:[]},projectiles:[],wells:[],cars:[],
    physics:{ray:()=>null},response:{units:[],shots:[]},emit:kind=>events.push(kind)}
  const crowd=new Crowd(arena)
  arena.crowd=crowd
  const run=n=>{
    for(let i=0;i<n;i++){
      crowd.step(dt,eye)
      fx.step(dt,arena)
    }
  }
  return {arena,fx,crowd,hole,events,run}
}

test('nearby walkers scatter, doors open in waves and an open bay allows an airborne escape',()=>{
  const {crowd,hole,events,run}=fixture()
  const pedestrian=crowd.add(vec(10.8,.22,31))
  const before=crowd.people.length
  crowd.event('shatter',hole.p,6)
  const scheduled=crowd.queue.length
  assert.ok(scheduled>=4)
  crowd.event('shatter',hole.p,6)
  assert.equal(crowd.queue.length,scheduled,'repeat hits do not duplicate the same evacuation')
  assert.ok(pedestrian.heardAt>0&&!pedestrian.panic)
  run(28)
  assert.ok(pedestrian.panic>0)
  assert.ok(events.includes('panic'))
  const jumper=crowd.people.find(a=>a.airborne)
  assert.ok(jumper&&jumper.p.y>2)
  assert.ok(pedestrian.speed>2)
  run(220)
  assert.ok(!jumper.airborne&&jumper.p.y<.3)
  assert.equal(crowd.people.length,before+scheduled)
  const parts=crowd.build(view)
  assert.ok(parts.length>0)
  for(const part of parts){
    assert.ok(part.p.toArray().every(Number.isFinite))
    assert.ok(Math.abs(part.q.length()-1)<.001)
  }
})

test('two firefighters deploy once, direct their streams and suppress burning fuel',()=>{
  const {arena,crowd,fx,run}=fixture()
  arena.response.units.push({p:vec(2,1.5,9),kind:'engine',stopped:true,hp:100,q:ID})
  fx.emit('fire',vec(10,1,6),2,eye)
  const total=fx.fires[0].life
  run(96)
  const crew=crowd.people.filter(a=>a.role==='engine')
  assert.equal(crew.length,2)
  assert.ok(crew.some(a=>a.jet))
  assert.ok(fx.fires[0].life<total-96*dt-.22)
  assert.ok(crowd.build(view).some(m=>m.color===0x923321))
  const jets=fx.build(arena,view,{weapon:0}).alpha.shapes.get('rod')
  assert.ok(jets.count>0&&jets.array[7]===32)
  run(320)
  assert.equal(fx.fires.length,0)
  assert.ok(crew.every(a=>!a.jet))
})

test('officers obey invisibility and only fire along clear lines of sight',()=>{
  const {arena,crowd,run}=fixture()
  const shots=[]
  arena.response.units.push({p:vec(3,.81,4),kind:'patrol',stopped:true,hp:100,q:ID})
  arena.response.rifle=(unit,p,dir)=>shots.push({unit,p,dir})
  arena.response.hidden=true
  run(6)
  assert.equal(crowd.armed.size,1)
  run(30)
  const officers=crowd.people.filter(a=>a.role==='patrol')
  assert.equal(officers.length,2)
  for(const officer of officers)officer.station.copy(officer.p)
  run(96)
  assert.equal(shots.length,0)
  assert.ok(officers.every(a=>!a.aiming))
  arena.response.hidden=false
  arena.physics.ray=()=>({dist:2})
  run(72)
  assert.ok(officers.every(a=>a.aiming))
  assert.equal(shots.length,0)
  arena.physics.ray=()=>null
  run(72)
  assert.ok(shots.length>0)
  assert.ok(shots.every(s=>Math.abs(s.dir.length()-1)<.001))
})

test('50 mm, cutter and impulse remove the nearest crew and release the lock without scoring people',async t=>{
  await Physics.ready()
  const arena=new Arena()
  t.after(()=>arena.dispose())
  const crowd=arena.crowd=new Crowd(arena)
  const targets=new Targets({getContext:()=>({})})
  const origin=vec(0,1.06,0), dir=vec(0,0,-1)
  // Keep the vehicles out of range to isolate the overlapping foot patrol.
  const patrol={p:vec(320,1,1),hp:100,kind:'patrol'}
  const apc={p:vec(321,1,1),hp:100,kind:'apc'}
  const engine={p:vec(18,1,1),hp:100,kind:'engine'}
  arena.response={units:[patrol,apc,engine],level:3,event(){}}
  const civilian=crowd.add(vec(2,.02,-8))
  const fireman=crowd.add(vec(-2,.02,-8),'engine',engine)
  const crew=[patrol,apc,patrol].map((unit,i)=>crowd.add(vec(0,.02,-4-2*i),unit.kind,unit))
  for(const [i,weapon] of [4,1,0].entries()){
    const a=crew[i]
    a.aiming=true
    targets.focus(arena,{eye:origin,dir,weapon})
    // Compare identity without asking the failure reporter to expand the
    // cyclic pedestrian, spatial grid, vehicle and physics object graph.
    assert.ok(targets.lock===a,'the frontmost exposed crew member should be selected')
    arena.trigger(origin,dir,weapon,true)
    for(let n=0;n<5;n++)arena.advanceShots(dt)
    if(weapon===1)assert.ok(Math.abs(arena.beam.z-a.p.z)<.4)
    assert.equal(arena.projectiles.length,0)
    assert.ok(a.unit===null)
    assert.ok(a.dead&&!a.aiming&&!crowd.armed.has(a))
    assert.equal(crowd.armed.size,2-i)
    targets.focus(arena,{eye:origin,dir,weapon})
    assert.ok(!targets.candidates.some(m=>m.obj===a))
    assert.ok(targets.lock!==a)
    if(weapon!==0)assert.equal(arena.score.total,0)
  }
  assert.ok(fireman.dead&&civilian.dead)
  assert.deepEqual(arena.score.fatalities,{civilian:1,firefighter:1,officer:2,trooper:1,medic:0})
  assert.ok(crowd.personRay(origin,dir,80)===null)
})

test('solid cover protects civilians from rounds, cutters and blasts',async t=>{
  await Physics.ready()
  const arena=new Arena()
  t.after(()=>arena.dispose())
  const crowd=arena.crowd=new Crowd(arena)
  const unit={kind:'apc',hp:100,p:vec(15,1,0)}
  arena.response={units:[unit],level:3,event(){}}
  const a=crowd.add(vec(0,.02,-4))
  const near=crowd.add(vec(3,.02,0),'apc',unit)
  const far=crowd.add(vec(10,.02,0),'apc',unit)
  const origin=vec(0,1,0), dir=vec(0,0,-1)
  arena.physics.solid(vec(0,1,-2),vec(3,3,.3),{kind:'ground'})
  arena.trigger(origin,dir,4,true)
  arena.advanceShots(dt)
  arena.trigger(origin,dir,1,true)
  assert.ok(arena.beam.z>-2)
  assert.equal(crowd.impact(origin,9),1)
  assert.ok(!a.dead&&near.dead&&!far.dead)
  assert.ok(crowd.personRay(vec(0,3,-4),vec(0,-1,0),4).person===a)
  assert.equal(crowd.impact(origin,9),0)
  assert.equal(arena.score.fatalities.trooper,1)
})

test('civilians intercept shots in front of responders, but never attract a targeting lock',async t=>{
  await Physics.ready()
  const events=[]
  const arena=new Arena('free',(name,p,size)=>events.push({name,p,size}))
  t.after(()=>arena.dispose())
  const crowd=arena.crowd=new Crowd(arena)
  const patrol={p:vec(2,.8,10),kind:'patrol',hp:100}
  const engine={p:vec(3,.8,10),kind:'engine',hp:100}
  arena.response={units:[patrol,engine],level:1,event(){}}
  const civilian=crowd.add(vec(0,.02,-3))
  const fireman=crowd.add(vec(0,.02,-4),'engine',engine)
  const officer=crowd.add(vec(0,.02,-5),'patrol',patrol)
  const targets=new Targets({getContext:()=>({})})
  const origin=vec(0,1.08,0),dir=vec(0,0,-1)
  targets.focus(arena,{eye:origin,dir,weapon:4})
  assert.ok(targets.lock!==civilian)
  assert.ok(targets.lock!==fireman)
  assert.ok(targets.lock!==officer,'the line of fire is blocked by pedestrians')
  arena.trigger(origin,dir,4,true)
  arena.advanceShots(dt)
  assert.ok(civilian.dead&&!fireman.dead&&!officer.dead)
  arena.trigger(origin,dir,1,true)
  assert.ok(fireman.dead&&!officer.dead)
  assert.equal(crowd.kill(civilian,dir,5),false)
  assert.ok(crowd.personRay(origin,dir,10).person===officer)
  assert.equal(arena.score.total,0)
  assert.deepEqual(arena.score.fatalities,{civilian:1,firefighter:1,officer:0,trooper:0,medic:0})
  assert.deepEqual(events.filter(e=>e.name==='casualty').map(e=>e.size),[1,1])
})

test('a grazing ray crosses a grid edge, while a near miss and a shorter segment stay clear',()=>{
  const {crowd}=fixture()
  const a=crowd.add(vec(.08,.02,-15))
  const dir=vec(0,0,-1)
  assert.ok(crowd.personRay(vec(-.1,1,1),dir,17).person===a)
  assert.ok(crowd.personRay(vec(-.4,1,1),dir,17)===null)
  assert.ok(crowd.personRay(vec(-.1,1,1),dir,15)===null)
  assert.ok(crowd.personRay(vec(-.1,3,1),dir,17)===null)
  a.p.set(2,.02,15)
  crowd.step(dt,eye)
  assert.ok(crowd.personRay(vec(-.1,1,1),dir,17)===null)
  assert.ok(crowd.personRay(vec(2,1,17),dir,3).person===a)
})

test('fatal momentum settles, releases the crew slot, and leaves without a respawn or duplicate shot',()=>{
  const {arena,crowd,run,events}=fixture()
  const unit={p:vec(0,1,3),kind:'patrol',hp:100,stopped:true}
  arena.response.units.push(unit)
  arena.response.rifle=()=>assert.fail('an inactive crew fired')
  arena.response.hidden=true
  run(1)
  assert.equal(crowd.armed.size,1)
  run(31)
  arena.response.hidden=false
  const team=[...crowd.armed]
  assert.equal(team.length,2)
  const start=team[0].p.clone()
  for(const a of team){
    a.aiming=true
    assert.equal(crowd.kill(a,vec(1,.4,0),8),true)
    assert.equal(crowd.kill(a,vec(0,1,0),10),false)
    assert.ok(a.dead&&!a.aiming&&a.airborne&&a.cells.length===0)
    assert.equal(a.occupation,'patrol')
  }
  run(15)
  assert.ok(team[0].p.y>start.y&&team[0].p.x>start.x)
  run(285)
  assert.ok(team.every(a=>a.settled&&a.v.lengthSq()===0&&a.deathGroundAge>1))
  const pose=team[0].p.clone()
  run(435)
  // They stay until their place is needed, see remains.js.
  assert.ok(team.every(a=>crowd.people.includes(a)))
  for(const a of team)a.deathAge=GONE
  run(1)
  assert.ok(team.every(a=>!crowd.people.includes(a)))
  assert.ok(team[0].p.equals(pose))
  assert.equal(crowd.armed.size,0)
  assert.equal(events.filter(k=>k==='casualty').length,2)
})

test('short jumps recover, while high falls end at the pavement exactly once',()=>{
  const {crowd,run,events}=fixture()
  const low=crowd.add(vec(0,4,0)),high=crowd.add(vec(2,19,0))
  low.airborne=high.airborne=true
  run(165)
  assert.ok(!low.dead&&!low.airborne&&high.dead)
  assert.equal(high.p.y,.02)
  // The body comes to rest by its own weight and friction.
  run(180)
  assert.ok(high.settled)
  assert.equal(events.filter(k=>k==='casualty').length,1)
})

test('procedural clothing and head meshes have finite outward-facing triangles',()=>{
  for(const [name,mesh] of Object.entries(crowdShapes())){
    assert.ok(mesh.length>0&&mesh.length%24===0&&mesh.every(Number.isFinite),name)
    for(let i=0;i<mesh.length;i+=24){
      const a=vec().fromArray(mesh,i)
      const edge=vec().fromArray(mesh,i+8).sub(a)
      const normal=edge.cross(vec().fromArray(mesh,i+16).sub(a))
      const average=vec()
      for(let j=0;j<24;j+=8){
        const n=vec().fromArray(mesh,i+j+3)
        assert.ok(Math.abs(n.lengthSq()-1)<.001,name)
        average.add(n)
      }
      assert.ok(normal.dot(average)>0,name)
    }
  }
})
