import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Renderer} from '../src/render/renderer.js'
import {Crowd} from '../src/game/crowd.js'
import {Score} from '../src/game/score.js'
import {vec} from '../src/game/common.js'
import {TEXELS,ABOUT} from '../src/game/crowd-bones.js'
import {REST_TEXELS} from '../src/render/people-model.js'
import {fakeGL,alive} from './helpers/webgl.js'
import {images,smallArena,smallEffects,smallView} from './helpers/scene.js'
import {peopleBody} from './helpers/people-body.js'

function complaints(gl){
  const all=[...new Set([...gl.errors,...gl.empty.map(name=>name+' has no texture')])]
  gl.errors.length=gl.empty.length=0
  return all
}
// The plain body under the names of several people.
function mixed(){
  const {json,data}=peopleBody()
  return {json:{...json,models:['one','two','three','four'].map((name,i)=>({...json.models[i&1],name}))},data}
}
// Nine people on the road in front of the camera, near and far.
function street(options={}){
  const gl=fakeGL(),people={...peopleBody(),pictures:[],...options.people}
  const renderer=new Renderer(gl,{...images(),people:options.plain?null:people})
  const arena=smallArena({score:new Score(),cars:[]}),crowd=arena.crowd=new Crowd(arena)
  while(crowd.people.length)crowd.remove(crowd.people.length-1)
  crowd.refreshBins()
  for(let i=0;i<9;i++)crowd.add(vec(i%3-1,.02,16-(i/3|0)*13))
  const view=smallView({eye:vec(0,1.7,24),aspect:16/9,alpha:1}),fx=smallEffects()
  const picture=(more={})=>{
    arena.time+=.05
    crowd.time+=1/60
    Object.assign(view,more,{people:renderer.people.library})
    crowd.build(view)
    gl.draws.length=0
    renderer.render(arena,view,fx)
    return gl.draws.filter(d=>d.reads.some(([u])=>u.name==='bonesNow'))
  }
  return {gl,renderer,arena,crowd,picture}
}
const instances=list=>list.reduce((n,d)=>n+d.instances,0)

test('Every person in view is drawn once for the picture and once for each sun shadow map, in a few draws',()=>{
  const {gl,renderer,crowd,picture}=street()
  for(const quality of ['high','medium','low']){
    const draws=picture({quality}),count=crowd.bodies.count
    assert.deepEqual(complaints(gl),[],quality)
    assert.ok(count>=6,'people in view: '+count)
    const into=label=>draws.filter(d=>d.target===label.fbo)
    assert.equal(instances(into(renderer.geometry.target)),count)
    assert.equal(instances(into(renderer.shadows.near)),count)
    assert.equal(instances(into(renderer.shadows.city)),count)
    assert.ok(into(renderer.geometry.target).length<=crowd.bodies.used)
    // Far maps show the smallest mesh only.
    const small=renderer.people.library.models.map(m=>m.lods.at(-1).triangles*3)
    assert.ok(into(renderer.shadows.city).every(d=>small.includes(d.vertices)))
    assert.ok(draws.every(d=>!d.enabled.has('CULL_FACE')),'open sleeves are seen from inside')
    assert.ok(gl.enabled.has('CULL_FACE'))
  }
})
test('A crowd that goes on walking makes no new objects and sends only its bones',()=>{
  const {gl,crowd,picture}=street()
  for(let i=0;i<4;i++)picture()
  const before=alive(gl),calls=gl.calls.texSubImage2D
  for(let i=0;i<5;i++)picture()
  assert.deepEqual(alive(gl),before)
  assert.ok(gl.calls.texSubImage2D-calls>=5)
  assert.deepEqual(complaints(gl),[])
  assert.equal(crowd.bodies.rows.length%(TEXELS*4),0)
})
test('More people than before get more rows',()=>{
  const {gl,renderer,crowd,picture}=street()
  picture()
  const rows=renderer.people.rows.map(t=>t.height)
  for(let i=0;i<150;i++)crowd.add(vec(i%15*.8-5,.02,14-(i/15|0)*2))
  for(let i=0;i<3;i++)picture()
  assert.ok(crowd.bodies.count>rows[0])
  assert.ok(renderer.people.rows.every(t=>t.height>=crowd.bodies.count))
  assert.deepEqual(complaints(gl),[])
})
test('The motion of a person is only told when the last picture held the pose before',()=>{
  const {gl,renderer,arena,crowd,picture}=street()
  const linked=draws=>draws.find(d=>d.values.has('linked')).values.get('linked')[0]
  assert.equal(linked(picture()),0)
  assert.equal(linked(picture()),1)
  // Drawn again without new poses: where everybody was before is not known.
  gl.draws.length=0
  renderer.render(arena,smallView({eye:vec(0,1.7,24)}),smallEffects())
  assert.equal(linked(gl.draws.filter(d=>d.reads.some(([u])=>u.name==='bonesNow'))),0)
  // A build that nobody drew leaves a hole as well.
  crowd.build(smallView({eye:vec(0,1.7,24),people:renderer.people.library}))
  assert.equal(linked(picture()),0)
  assert.equal(linked(picture()),1)
})
test('Without models people are drawn from parts, and nothing of the bodies runs',()=>{
  const {gl,renderer,arena,crowd,picture}=street({plain:true})
  assert.equal(picture().length,0)
  assert.equal(crowd.bodies,null)
  assert.ok(crowd.parts.some(p=>p.shape==='boot'))
  assert.ok(renderer.scene.moving.shapes.get('boot').count>0)
  assert.deepEqual(complaints(gl),[])
  assert.ok(arena.crowd.rig.bodies===null)
})
test('A damaged file of people costs their smooth bodies, one warning and nothing else',t=>{
  const warn=t.mock.method(console,'warn',()=>{}),{data}=peopleBody()
  const {gl,renderer,crowd,picture}=street({people:{data:data.subarray(0,data.length>>1)}})
  // The renderer asks again as soon as all pictures are there.
  renderer.people.furnish({...peopleBody(),data:data.subarray(0,9),pictures:[]})
  assert.equal(warn.mock.callCount(),1)
  assert.equal(renderer.people.library,null)
  assert.equal(picture().length,0)
  assert.ok(crowd.parts.some(p=>p.shape==='boot'))
  assert.deepEqual(complaints(gl),[])
})
test('Leaving a city lets go of its people',()=>{
  const {gl,renderer,picture}=street()
  picture()
  renderer.releaseRun()
  assert.equal(renderer.people.bodies,null)
  gl.draws.length=0
  renderer.render(smallArena(),smallView(),smallEffects())
  assert.equal(gl.draws.filter(d=>d.reads.some(([u])=>u.name==='bonesNow')).length,0)
  assert.deepEqual(complaints(gl),[])
})
test('One draw after the other needs nothing but its first row and its mesh',()=>{
  const {gl,renderer,crowd,picture}=street({people:mixed()})
  for(let i=0;i<40;i++)crowd.add(vec(i%15*.8-5,.02,14-(i/15|0)*2))
  picture()
  renderer.nextShadow=-1 // both maps in one picture
  const lists=new Map(),send=gl.uniform4fv
  gl.uniform4fv=function(place,list){
    lists.set(place.u.name,(lists.get(place.u.name)??0)+1)
    return send.call(this,place,list)
  }
  const draws=picture()
  assert.ok(new Set(crowd.bodies.groups.slice(0,crowd.bodies.used).map(g=>g.model)).size>2,'several models')
  assert.ok(draws.every(d=>d.reads.some(([u])=>u.name==='restPose')))
  // What the scene itself needs comes once in each pass, and nothing with the draws.
  assert.ok(Math.max(...lists.values())<=2&&![...lists.keys()].some(name=>/joint|bone|rest/i.test(name)),'no lists of joints')
  // The row of a person leads to the joints of their model.
  const {library}=renderer.people,rests=library.rests(),{rows,groups,used}=crowd.bodies
  for(const {from,count,model} of groups.slice(0,used))for(let row=from;row<from+count;row++)
    assert.equal(rows[row*TEXELS*4+ABOUT.KIT*8+3]>>8,model)
  library.models.forEach(({joints},m)=>joints.forEach((p,b)=>p.forEach((v,k)=>
    assert.ok(Math.abs(rests[(m*REST_TEXELS+b)*4+k]-v)<1e-6))))
  assert.deepEqual(complaints(gl),[])
})
