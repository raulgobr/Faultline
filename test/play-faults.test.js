import test from 'node:test'
import assert from 'node:assert/strict'
import R from '@dimforge/rapier3d-simd-compat'
import {Arena} from '../src/game/arena.js'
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
