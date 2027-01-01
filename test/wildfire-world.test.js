import test from 'node:test'
import assert from 'node:assert/strict'
import {Arena} from '../src/game/arena.js'
import {vec} from '../src/game/common.js'
import {Physics,stepSize} from '../src/game/physics.js'
import {createSystems,hearSystems} from '../src/game/systems.js'
import {heightAt} from '../src/game/terrain.js'

await Physics.ready()
// The fire and its helpers in the real world: real trees, real bodies, real wrecks.
const eye=vec(-430,heightAt(-430,-1180)+1.8,-1180),dir=vec(0,0,-1)
function country(t){
  const events=[]
  let arena
  arena=new Arena('free',(...a)=>{
    events.push({kind:a[0],p:a[1]})
    if(arena?.listeners)hearSystems(arena,...a)
  },false,{areas:['pinewood']})
  createSystems(arena,{eye,dir})
  t.after(()=>arena.dispose())
  return {arena,events,fire:arena.wildfire,run(seconds,seen=()=>false){
    for(let i=0;i<seconds/stepSize;i++){
      arena.step(stepSize,{origin:eye,dir,weapon:0,fire:false})
      if(seen())return true
    }
    return false
  }}
}

test('a blast in the wood starts a fire, and a flying boat that is blown up over it falls in pieces',t=>{
  const {arena,events,fire,run}=country(t)
  arena.emit('blast',vec(-620,heightAt(-620,-1650)+1,-1650),10)
  assert.ok(fire.burning>0,'the wood burns')
  const [a]=fire.watch.air.fleet
  a.start(-1000,-1370,{x:-535,z:-1370,dx:1,dz:0,long:185})
  run(2)
  const {craft}=a,at=craft.body.translation()
  assert.ok(craft.p.distanceTo(at)<3,'its body goes along with it')
  const before=arena.rubble.size
  arena.blast(craft.p.clone(),12,40)
  assert.ok(run(25,()=>a.phase==='gone'),'it comes down: '+a.phase)
  assert.ok(events.some(e=>e.kind==='planeCrash'))
  assert.ok(arena.rubble.size>before,'and lies there')
  assert.ok(arena.objects.indexOf(craft)<0)
})
