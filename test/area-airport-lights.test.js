import assert from 'node:assert/strict'
import test from 'node:test'
import {district} from '../src/game/district.js'
import {createAirfield} from '../src/game/airfield.js'
import {RUNWAYS} from '../src/game/airfield-plan.js'
import {HOLDS,LIGHT,isEssential} from '../src/game/areas/airfield-lights.js'
import {pavementAt} from '../src/game/areas/airfield-ground.js'
import {FieldLights} from '../src/render/airfield-lights.js'
import {RenderContext} from '../src/render/gl.js'
import {fakeGL} from './helpers/webgl.js'

// The lights of the large airport, as they are laid and as the renderer sees them.
const city=district({areas:['airfield']}),{fieldLights:lights}=city
const of=kind=>lights.filter(a=>a.kind===kind)

test('every kind of light lies where a pilot looks for it',()=>{
  assert.ok(lights.length>2000&&lights.length<4096,lights.length+' lights')
  for(const [name,kind] of Object.entries(LIGHT))assert.ok(of(kind).length,'no light of the kind '+name)
  for(const {z,x0,x1} of RUNWAYS)for(const end of [x0,x1]){
    assert.ok(of(LIGHT.THRESHOLD).filter(a=>Math.abs(a.x-end)<4&&Math.abs(a.z-z)<24).length>15,'a dark end at '+end)
    assert.equal(of(LIGHT.PAPI).filter(a=>Math.sign(a.x)===Math.sign(end)&&Math.abs(a.z-z)<80).length,4)
  }
  for(const a of of(LIGHT.EDGE))assert.ok(RUNWAYS.some(r=>Math.abs(Math.abs(a.z-r.z)-24.1)<.1))
  // Green ones on the paving, blue ones beside it, red ones where everybody waits.
  assert.ok(of(LIGHT.LANE).every(a=>pavementAt(a.x,a.z).hard<-5))
  assert.ok(of(LIGHT.SIDE).every(a=>pavementAt(a.x,a.z).lane>0))
  for(const h of HOLDS)assert.equal(of(LIGHT.STOP).filter(a=>a.z===h.z&&Math.abs(a.x-h.x)<12).length,8)
  // The bars that lead to the runway reach far over the sea and stand on something.
  const far=lights.filter(a=>Math.abs(a.x)>1022)
  assert.ok(far.length>150&&Math.min(...far.map(a=>a.x))< -1800)
  assert.ok(far.every(a=>city.structures.find(s=>s.name===a.owner.name).members.some(m=>m.id===a.owner.id)))
})

test('a light goes out in a crater or with the bar that holds it',()=>{
  const view=new FieldLights(new RenderContext(fakeGL())),holes=new Set()
  const bars=new Map(city.structures.map(s=>[s.name,{name:s.name,ids:new Map(s.members.map(m=>[m.id,{standing:true}]))}]))
  const arena={city,structures:{list:[...bars.values()]},streetHeight:p=>holes.has(p)?-1:.25}
  view.enter(arena)
  const shining=()=>{for(let i=0;i<100;i++)view.look(arena);return lights.filter((_,i)=>view.data[i*4+3]>0).length}
  assert.equal(shining(),lights.length)
  holes.add(lights[5])
  assert.equal(shining(),lights.length-1)
  const {name,id}=lights.find(a=>a.owner).owner,lost=lights.filter(a=>a.owner?.name===name&&a.owner.id===id).length
  bars.get(name).ids.get(id).standing=false
  assert.equal(shining(),lights.length-1-lost)
  const box=lights.find(a=>a.prop).prop
  box.active=true
  assert.equal(shining(),lights.length-2-lost)
  box.active=false
})

test('without mains the field is dark until the emergency power brings back the runways',()=>{
  const mains={on:true,lit:()=>mains.on},arena={city,power:mains},field=createAirfield(arena)
  const run=seconds=>{for(let i=0;i<seconds*60;i++)field.step(1/60);return field.power.map(v=>+v.toFixed(2))}
  assert.deepEqual(run(3),[1,1])
  mains.on=false
  assert.deepEqual(run(3),[0,0])
  assert.deepEqual(run(12),[1,0])
  mains.on=true
  assert.deepEqual(run(3),[1,1])
  assert.ok(isEssential(LIGHT.PAPI)&&isEssential(LIGHT.APPROACH)&&!isEssential(LIGHT.LANE)&&!isEssential(LIGHT.SIDE))
})
