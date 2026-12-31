import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Crowd} from '../src/game/crowd.js'
import {Score} from '../src/game/score.js'
import {vec} from '../src/game/common.js'
import {smallArena,smallView} from './helpers/scene.js'
import {Library} from '../src/render/people-model.js'
import {people,data} from './helpers/people-file.js'

const library=new Library(people,data)

// A group on the road, `places` as metres to the side and ahead of the camera.
function group(places){
  const arena=smallArena({score:new Score(),cars:[]}),crowd=arena.crowd=new Crowd(arena)
  while(crowd.people.length)crowd.remove(crowd.people.length-1)
  crowd.refreshBins()
  for(const [x,ahead] of places)crowd.add(vec(x,.02,24-ahead))
  const view=smallView({eye:vec(0,1.7,24),aspect:16/9,alpha:1})
  const picture=(seconds=1/60)=>{
    crowd.time+=seconds
    Object.assign(view,{people:library,quality:'high'})
    crowd.build(view)
  }
  return {crowd,picture,bodies:()=>crowd.people.map(a=>a.style.outfit.body)}
}

test('People who stand together have different bodies, and keep them',()=>{
  const {crowd,picture,bodies}=group([[-2,7],[-1,7],[0,7],[1,7],[2,7],[-1,9],[1,9]])
  picture()
  const first=bodies()
  assert.equal(crowd.people.length,7)
  assert.equal(new Set(first).size,first.length,'bodies '+first)
  for(let i=0;i<20;i++)picture()
  assert.deepEqual(bodies(),first)
})
test('A double takes another look after a while out of sight, never before the eyes of the player',()=>{
  const {crowd,picture,bodies}=group([[-1,7],[1,7]]),[a,b]=crowd.people
  picture()
  // Both have the same face, as if they had met on their way.
  b.style.outfit=Object.assign({},a.style.outfit)
  b.style.outfit.woman=a.style.outfit.woman
  for(let i=0;i<30;i++)picture()
  assert.equal(bodies()[0],bodies()[1],'nobody changes in view')
  const [body]=bodies()
  b.figure.shown=crowd.time-20
  picture()
  assert.equal(bodies()[0],body)
  assert.notEqual(bodies()[1],body)
})
test('A fallen person keeps the face, however long nobody looked',()=>{
  const {crowd,picture,bodies}=group([[-1,7],[1,7]]),[a,b]=crowd.people
  picture()
  b.style.outfit=Object.assign({},a.style.outfit)
  b.dead=true
  b.figure.shown=crowd.time-20
  picture()
  assert.equal(bodies()[0],bodies()[1])
})
test('The farthest mesh waits until a head is a few pixels wide',()=>{
  const {crowd,picture}=group([[-1,10],[0,30],[1,55],[0,80]])
  picture()
  const levels=crowd.people.map(a=>[a.figure.lod,a.figure.mesh])
  assert.deepEqual(levels,[[0,0],[1,1],[2,1],[2,2]])
  const drawn=crowd.bodies.groups.slice(0,crowd.bodies.used).filter(g=>!g.close).map(g=>g.lod).sort()
  assert.deepEqual(drawn,[0,1,1,2])
})
