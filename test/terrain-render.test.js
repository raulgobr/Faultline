import {test} from 'node:test'
import assert from 'node:assert/strict'
import {vec,seeded} from '../src/game/common.js'
import {Physics,stepSize} from '../src/game/physics.js'
import {CraterMesh} from '../src/game/crater-mesh.js'
import {Craters} from '../src/game/craters.js'
import {Arena} from '../src/game/arena.js'
import {Effects} from '../src/game/effects.js'
import {meteorSight} from '../src/game/sighting.js'

await Physics.ready()

function flat(t){
  const physics=new Physics()
  t.after(()=>physics.dispose())
  physics.expandHarbor()
  const field=new Craters({physics,city:{towers:[]}})
  const mesh=new CraterMesh()
  return {field,mesh,physics}
}
const total=batch=>[...batch.shapes.values()].reduce((s,a)=>s+a.count,0)

test('Excavation triangles and their paving mask match physical heights on both banks',t=>{
  const {field,mesh}=flat(t)
  assert.ok(!mesh.update(field)&&!mesh.active&&!mesh.covers(0,0))
  const sights=[vec(-112.5,0,32.2),vec(56,0,-560)]
  for(const p of sights)field.hit(p,17,true)
  assert.ok(mesh.update(field)&&mesh.active)
  const {count,array}=mesh.surface.shapes.get('earth')
  assert.ok(count>750&&count<=2*field.cellCount)
  for(let i=0;i<count*16;i+=16){
    const x=array[i]+(array[i+4]+array[i+8])/3
    const y=array[i+1]+(array[i+5]+array[i+9])/3
    const z=array[i+2]+(array[i+6]+array[i+10])/3
    assert.ok(mesh.covers(x,z)&&Math.abs(field.heightAt(x,z)-y)<.00001)
    assert.ok(array[i+7]===39&&array[i+12]<=65535)
  }
  assert.ok(!mesh.covers(0,0)&&!mesh.covers(57,-323)&&!mesh.update(field))
  mesh.nearby(sights[0],'medium')
  assert.ok(total(mesh.stones)>5)
  mesh.nearby(vec(195,4,-230),'high')
  assert.ok(total(mesh.stones)===0)
  mesh.nearby(sights[1],'low')
  assert.ok(total(mesh.stones)>5)
  const remote=[...field.patches.values()].find(p=>p.x<0)
  const saved=mesh.cache.get(remote).version
  field.hit(sights[1],17,true)
  assert.ok(mesh.update(field)&&total(mesh.surface)>count)
  assert.equal(mesh.cache.get(remote).version,saved)
  assert.ok(!mesh.update(null)&&!mesh.covers(56,-560)&&total(mesh.surface)===0)
})

test('Repeated meteor launches excavate below the water plane and the next sight tracks the floor',t=>{
  const {field,physics,mesh}=flat(t)
  const events=[]
  const a=Object.assign(Object.create(Arena.prototype),{
    physics,craters:field,emit:(name,p)=>events.push({name,p}),
    city:{towers:[]},objects:[],bridges:[],falling:[],ruins:[],active:new Set(),cars:[],changed:new Set(),
    projectiles:[],meteors:[],cooldowns:[0,0,0,0,0],time:0,strikes:[],heat:0,salvos:0,random:seeded(71)
  })
  const eye=vec(56,42,-560),dir=vec(0,-1)
  let depth=0,width=0
  for(let n=0;n<3;n++){
    a.cooldowns[3]=0
    const forecast=meteorSight(a,eye,dir)
    assert.ok(Math.abs(forecast.p.y+depth)<.01)
    a.trigger(eye,dir,3,true)
    for(let i=0;i<206;i++){
      a.time+=stepSize
      a.advanceShots(stepSize)
    }
    assert.ok(!a.meteors.length&&!a.projectiles.length&&mesh.update(field))
    assert.ok(field.list[0].radius>width&&-field.heightAt(56,-560)>depth)
    width=field.list[0].radius
    depth=-field.heightAt(56,-560)
    assert.ok(mesh.covers(56,-560))
  }
  assert.ok(depth>6&&width>13&&events.some(e=>e.name==='excavate'&&e.p.y< -4))
  assert.ok(!events.some(e=>e.name==='splash'))
})

test('Ballistic fragments fall below the old road and release from the floor on a subsequent hit',t=>{
  const {field}=flat(t)
  field.hit(vec(0,0,0),17,true)
  const fx=new Effects()
  fx.craters=field
  const p=vec(0,-1,0),chip={p,v:vec(0,-2,0),spark:true,s:vec(.1,.1,.1),checked:p.clone()}
  fx.chips.push(chip)
  fx.moveChip(chip,stepSize,{wells:[]},-16,false)
  assert.ok(p.y< -1)
  p.y=field.heightAt(0,0)+.015
  chip.sleeping=true
  const expanded=field.hit(p,17,true)
  fx.emit('excavate',p,expanded.radius,vec(0,4))
  assert.ok(!chip.sleeping)
  fx.moveChip(chip,stepSize,{wells:[]},-16,false)
  assert.ok(p.y< -3.23)
})
