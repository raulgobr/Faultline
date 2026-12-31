import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Renderer} from '../src/render/renderer.js'
import {Library} from '../src/render/people-model.js'
import {Crowd} from '../src/game/crowd.js'
import {Score} from '../src/game/score.js'
import {vec} from '../src/game/common.js'
import {ABOUT,FLOATS} from '../src/game/crowd-bones.js'
import {ignored} from './helpers/dither.js'
import {fakeGL} from './helpers/webgl.js'
import {images,smallArena,smallEffects,smallView} from './helpers/scene.js'
import {peopleBody} from './helpers/people-body.js'

const COVERAGE=ABOUT.COVERAGE*8+3
// The plain body with a close-up: its finest mesh once more.
function people(){
  const {json,data}=peopleBody()
  return {json:{...json,models:json.models.map(m=>({...m,close:m.lods[0]}))},data,pictures:[]}
}
// `count` people on the road, the first `gap` metres in front of the eye.
function street(count,{gap=2,step=.2,wide=7}={}){
  const gl=fakeGL(),renderer=new Renderer(gl,{...images(),people:people()})
  const arena=smallArena({score:new Score(),cars:[]}),crowd=arena.crowd=new Crowd(arena)
  while(crowd.people.length)crowd.remove(crowd.people.length-1)
  crowd.refreshBins()
  const eye=vec(0,1.7,24)
  for(let i=0;i<count;i++)crowd.add(vec((i%wide-(wide-1)/2)*.35,.02,eye.z-gap-(i/wide|0)*step))
  const view=smallView({eye,aspect:16/9,alpha:1})
  const picture=(more={},dt=1/60)=>{
    crowd.time+=dt
    Object.assign(view,more,{people:renderer.people.library})
    crowd.build(view)
    return crowd.bodies
  }
  return {gl,renderer,arena,crowd,view,picture}
}
const near=crowd=>crowd.people.filter(a=>a.figure?.near>0)
const closeRuns=bodies=>bodies.groups.slice(0,bodies.used).filter(g=>g.close)

test('Close-ups go to the fourteen nearest people and to nobody else',()=>{
  const {crowd,view,picture}=street(40,{gap:2,step:.3})
  picture({quality:'high'})
  const shown=near(crowd),far=a=>a.p.distanceTo(view.eye)
  assert.equal(shown.length,14)
  const others=crowd.people.filter(a=>!shown.includes(a))
  assert.ok(Math.max(...shown.map(far))<=Math.min(...others.map(far))+1e-6)
})
test('Lower quality keeps the close-up for a shorter distance',()=>{
  const reach={}
  for(const quality of ['low','medium','high']){
    const {crowd,view,picture}=street(12,{gap:2.5,step:.9,wide:1})
    picture({quality})
    reach[quality]=Math.max(0,...near(crowd).map(a=>a.p.distanceTo(view.eye)))
  }
  assert.ok(reach.low<4.2&&reach.medium<6.2&&reach.high<9.2,JSON.stringify(reach))
  assert.ok(reach.low<reach.medium&&reach.medium<reach.high,JSON.stringify(reach))
})
test('Whoever comes near is for a moment drawn with both meshes, and every pixel belongs to one of them',()=>{
  const {crowd,view,picture}=street(1,{gap:12}),[a]=crowd.people
  picture({quality:'high'})
  assert.equal(a.figure.near,0)
  view.eye.z-=6
  const seen=[]
  for(let i=0;i<30;i++){
    const bodies=picture(),rows=[...Array(bodies.count).keys()].map(r=>bodies.rows[r*FLOATS+COVERAGE])
    seen.push(rows.length)
    if(rows.length===1){
      assert.ok(rows[0]===1)
      continue
    }
    assert.equal(rows.length,2)
    const [first,second]=rows[0]>0?rows:[rows[1],rows[0]]
    assert.ok(second<0)
    for(let k=0;k<=50;k++)assert.equal(+!ignored(first,k/50)+ +!ignored(second,k/50),1,`${first} ${second} at ${k/50}`)
  }
  assert.ok(seen.includes(2),'the change was sudden')
  assert.equal(seen.at(-1),1)
  assert.equal(closeRuns(crowd.bodies).length,1)
})
test('Somebody who was not in the last picture appears with the right mesh at once',()=>{
  const {crowd,picture}=street(3,{gap:3,wide:3})
  picture({quality:'high'})
  assert.ok(crowd.people.every(a=>a.figure.near===1))
  assert.equal(crowd.bodies.count,3)
})
test('The close-up is drawn for the eye only, shadows take the old meshes',()=>{
  const {gl,renderer,arena,crowd,view}=street(5,{gap:3,wide:5}),fx=smallEffects()
  let draws=[],before=[]
  for(let i=0;i<3;i++){
    before=draws
    arena.time+=.05
    crowd.time+=1/60
    Object.assign(view,{quality:'high',people:renderer.people.library})
    crowd.build(view)
    gl.draws.length=0
    renderer.render(arena,view,fx)
    draws=gl.draws.filter(d=>d.reads.some(([u])=>u.name==='bonesNow'))
  }
  const sum=(list,target)=>list.filter(d=>d.target===target.fbo).reduce((n,d)=>n+d.instances,0)
  assert.equal(sum(draws,renderer.geometry.target),5)
  // The two maps take turns.
  assert.equal(sum(before,renderer.shadows.near),5)
  assert.equal(sum(draws,renderer.shadows.city),5)
})
test('A file without close-ups shows its first level instead',()=>{
  const {json,data}=peopleBody(),library=new Library(json,data)
  assert.ok(library.models.every(m=>m.close===null))
})
