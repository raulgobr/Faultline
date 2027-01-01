import test from 'node:test'
import assert from 'node:assert/strict'
import R from '@dimforge/rapier3d-simd-compat'
import {Arena} from '../src/game/arena.js'
import {ID,UP,vec} from '../src/game/common.js'
import {swallow} from '../src/game/burial.js'
import {blame} from '../src/game/score.js'
import {Physics,stepSize as dt} from '../src/game/physics.js'
import {Player} from '../src/game/player.js'
import {closeSystems,createSystems} from '../src/game/systems.js'
import {isSolid} from '../src/game/pilot-air-tools.js'

await Physics.ready()

// Faults that only the finished game showed, because the test of the part builds
// the city without what stands next to it.
const HUB=2.33,DISC=7.15,ROOM=.4 // the rotor, see pilot-air-rotor.js, and what it needs around it
const HIGH=24                    // metres above the rotor that have to be free

test('every helicopter of the whole city has room to start its rotor and to rise',t=>{
  const arena=new Arena('free',()=>{},false,{areas:true}),player=new Player()
  createSystems(arena,player)
  t.after(()=>{closeSystems(arena);arena.dispose()})
  arena.step(dt,{origin:player.eye,dir:player.dir})
  const {scene,targets}=arena.physics,shaft=new R.Cylinder(HIGH*.5,DISC+ROOM)
  const waiting=arena.hangar.stands.filter(a=>a.kind==='helicopter')
  assert.ok(waiting.length>4,`only ${waiting.length} helicopters`)
  for(const {x,z,entry} of waiting){
    const u=entry?.obj,found=[]
    assert.ok(u,`none stands at ${x}, ${z}`)
    scene.intersectionsWithShape({x:u.p.x,y:u.p.y+HUB-.16+HIGH*.5,z:u.p.z},{x:0,y:0,z:0,w:1},shaft,c=>{
      const o=targets.get(c.handle)
      if(o&&o!==u&&isSolid(o))found.push(`${o.kind} at ${o.p.x.toFixed(1)}, ${o.p.z.toFixed(1)}`)
      return true
    })
    assert.equal(found.join(),'',`over the helicopter at ${x.toFixed(1)}, ${z.toFixed(1)}`)
  }
})

// Every fourth girder of the railway carries the end of a span that belongs to the
// next structure, on a bearing of its own. Half of that once stayed up there by
// itself, and a car of 26 tonnes hung on it.
test('a bearing goes down with its girder as a whole, whatever has hit it before',t=>{
  const arena=new Arena('free',()=>{},false,{areas:['rail']}),player=new Player()
  createSystems(arena,player)
  t.after(()=>{closeSystems(arena);arena.dispose()})
  const input={origin:player.eye,dir:player.dir},{structures}=arena
  const line=structures.list.filter(s=>s.name==='viaduct'),find=id=>line.map(s=>s.ids.get(id)).find(Boolean)
  const strike=id=>structures.strike(find(id),900,find(id).p.clone(),vec(0,0,1))
  const left=n=>line.flatMap(s=>s.members).filter(m=>m.standing&&m.id.replace(/~/g,'')==='b'+n).length
  const run=seconds=>{for(let i=0;i<seconds/dt;i++)arena.step(dt,input)}
  assert.ok(left(4)===1&&left(8)===1)
  // The one loses its girder, the other is shot off first.
  strike('l4')
  assert.ok(strike('b8'))
  assert.equal(left(8),0,'a piece of it is still there')
  run(4)
  assert.ok(!find('g4').standing,'the girder still stands without its column')
  assert.equal(left(4),0,'a piece of it hangs in the air')
  assert.ok(find('g12').standing&&left(12)===1,'one that nobody has touched came down')
})

// Seen on 31 Dec 2026: after a tornado the drivers that ran into what it had left
// in the streets went up in flames, and the player got points and police for it.
test('a driver who runs into what a storm has left there is not the doing of the player',async t=>{
  await Physics.ready()
  const arena=new Arena('free',()=>{})
  t.after(()=>arena.dispose())
  // Not one that an explosion further up has touched.
  const fresh=()=>arena.cars.find(c=>!c.active&&!c.damage&&c.unpaid===undefined&&c.kind==='car')
  const wreck=unpaid=>{
    const car=fresh()
    arena.activate(car)
    return Object.assign(car,{unpaid,beforeV:vec(),beforeW:vec()})
  }
  const heap=unpaid=>({kind:'ruin',p:vec(),q:ID,s:vec(8,2,8),latest:{chain:{unpaid}}})
  // Who pays for a car that runs into `other`: still in its lane, or already
  // released to the solver because its driver has seen it too late?
  const paid=(other,released,mark)=>{
    const car=fresh(),way=vec(0,0,-1).applyQuaternion(car.q),v=way.clone().multiplyScalar(17)
    car.velocity=17
    if(mark!==undefined)car.unpaid=mark
    if(released){
      arena.activate(car)
      Object.assign(car,{beforeV:v,beforeW:vec()})
    }
    arena.resolve(car,other,{point:car.p.clone().addScaledVector(way,2.2),normal:way.clone().negate(),impulse:0})
    assert.ok(car.damage>.1,'a real crash')
    const before=arena.score.counts.traffic
    arena.wreck(car)
    return arena.score.counts.traffic>before
  }
  for(const released of [false,true]){
    const how=released?'released':'in his lane'
    assert.equal(paid(heap(true),released),false,how+', rubble of the storm')
    assert.equal(paid(wreck(true),released),false,how+', a car that the storm dropped')
    assert.equal(paid(heap(false),released),true,how+', rubble of the player')
    assert.equal(paid(wreck(false),released),true,how+', a car that the player threw')
    assert.equal(paid(wreck(undefined),released),true,how+', a car that nobody touched')
  }
  assert.equal(paid(wreck(true),true,false),true,'what the player has set going stays his')
  // While it rages, drivers who flee from it also hit what always stood there.
  arena.disasters={upsets:true}
  assert.equal(paid(wreck(undefined),true),false,'in the storm')
  assert.equal(paid(wreck(true),true,false),true,'in the storm, but the player shot it')
  const lost=fresh(),{counts}=arena.score,before=counts.traffic
  arena.activate(lost)
  swallow(arena,lost)
  assert.equal(counts.traffic,before,'under the rubble')
  const shot=fresh()
  arena.activate(shot)
  arena.damageVehicle(shot,shot.p.clone(),UP,.5)
  arena.wreck(shot)
  assert.equal(counts.traffic,before+1,'shot in the middle of it')
})

test('a car that is already loose goes up on the account of whoever lit it first',t=>{
  const arena=new Arena()
  t.after(()=>arena.dispose())
  const cars=arena.cars.filter(c=>c.body&&!c.wrecked),{counts}=arena.score
  for(const unpaid of [true,false]){
    const car=cars.pop(),before=counts.traffic
    arena.activate(car)
    blame(arena,unpaid,()=>arena.ignite(car,.5))
    blame(arena,!unpaid,()=>arena.ignite(car,5))
    arena.wreck(car)
    assert.ok(car.wrecked)
    assert.equal(counts.traffic-before,unpaid?0:1,unpaid?'the fire in the woods':'the player')
  }
})

test('what an untouched car breaks when it goes up in a disaster counts for nobody',t=>{
  const arena=new Arena(),cars=arena.cars.filter(c=>c.body&&!c.wrecked),blamed=[]
  t.after(()=>arena.dispose())
  arena.blast=()=>blamed.push(arena.unpaid)
  const burst=(upsets,mark)=>{
    const car=Object.assign(cars.pop(),{unpaid:mark})
    arena.disasters={upsets}
    arena.activate(car)
    arena.wreck(car)
    return blamed.pop()
  }
  assert.equal(burst(true),true,'a car that the flood has carried into a wall')
  assert.equal(burst(true,false),false,'one that the player has shot in the middle of it')
  assert.equal(burst(false),false,'one on a dry day')
})
