import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Tracks,TRACKS,TAG} from '../src/game/tracks.js'
import {Batch,bodyModel} from '../src/game/batches.js'
import {ID,part,rot,vec} from '../src/game/common.js'
import {Crowd} from '../src/game/crowd.js'
import {SceneBatches} from '../src/game/render-scene.js'
import {Score} from '../src/game/score.js'

const back=(tracks,n,x,r=tracks.rows)=>{
  const o=n*12
  return vec(...[0,4,8].map(k=>r[o+k]*x.x+r[o+k+1]*x.y+r[o+k+2]*x.z+r[o+k+3]))
}
test('A point of a moving body leads to its place in the last picture',()=>{
  const tracks=new Tracks(),body={},corner=vec(1.9,-.4,.8)
  const poses=[{p:vec(301,.7,-522),q:rot(.02,2.4,0)},{p:vec(301.4,.72,-521.6),q:rot(.03,2.46,.01)}]
  const at=({p,q})=>corner.clone().applyQuaternion(q).add(p)
  tracks.begin()
  assert.equal(tracks.follow(body,poses[0].p,poses[0].q),0,'nothing is known about the first picture')
  tracks.begin()
  const n=tracks.follow(body,poses[1].p,poses[1].q)
  assert.ok(n>1)
  assert.ok(back(tracks,n,at(poses[1])).distanceTo(at(poses[0]))<2e-4)
  tracks.begin()
  assert.equal(tracks.follow(body,poses[1].p,poses[1].q),1,'at rest')
})
test('Between two drawings of the shadows a body leads back to where it cast its own',()=>{
  const tracks=new Tracks(),body={},corner=vec(.6,.2,-.4)
  const poses=[0,1,2,3,4].map(i=>({p:vec(10+i*.3,.5,-3),q:rot(0,.2*i,0)}))
  const at=({p,q})=>corner.clone().applyQuaternion(q).add(p),step=(i,fresh)=>{
    tracks.begin(fresh)
    return tracks.follow(body,poses[i].p,poses[i].q)
  }
  step(0,true)
  const later=(i,source)=>{
    const n=step(i,i===source)
    assert.ok(n>1)
    assert.ok(back(tracks,n,at(poses[i]),tracks.shaded).distanceTo(at(poses[source]))<2e-4,`picture ${i}`)
    assert.ok(back(tracks,n,at(poses[i])).distanceTo(at(poses[i-1]))<2e-4)
  }
  later(1,0);later(2,0);later(3,3);later(4,3)
})
test('A body that was out of the picture or jumped has no known way',()=>{
  const tracks=new Tracks(),body={},q=rot(0,0,0),next=(p,seen=true)=>{tracks.begin();return seen?tracks.follow(body,p,q):null}
  next(vec(0,0,0))
  assert.ok(next(vec(.5,0,0))>1)
  next(null,false)
  assert.equal(next(vec(1,0,0)),0,'not drawn in the last picture')
  assert.equal(next(vec(40,0,0)),0,'moved to another place')
  assert.ok(next(vec(40.2,0,0))>1)
})
test('More bodies than rows are drawn without a known way',()=>{
  const tracks=new Tracks(),bodies=Array.from({length:TRACKS+40},()=>({})),q=rot(0,0,0)
  let numbers=[]
  for(const x of [0,.3]){
    tracks.begin()
    numbers=bodies.map((body,i)=>tracks.follow(body,vec(x,0,i),q))
  }
  assert.equal(new Set(numbers.filter(n=>n>1)).size,TRACKS-2)
  assert.equal(numbers.filter(n=>n===0).length,42)
  assert.ok(numbers.every(n=>n<TRACKS))
})
test('All parts of a body carry its number beside their material',()=>{
  const batch=new Batch(),parts=[part(0,0,0,1,1,1,0xffffff,6),part(0,1,0,1,1,1,0xffffff,21)]
  batch.parts(parts,vec(1,0,0),rot(0,1,0),7*TAG)
  batch.place(bodyModel(parts),vec(2,0,0),rot(0,1,0),9*TAG)
  batch.parts(parts)
  const {array,count}=batch.shapes.get('box'),tags=Array.from({length:count},(_,i)=>array[i*16+7])
  assert.deepEqual(tags.map(v=>[Math.floor(v/TAG),v%TAG]),[[7,6],[7,21],[9,6],[9,21],[0,6],[0,21]])
})
test('Trunk and head of a walking person carry two numbers, swinging limbs none',()=>{
  const arena={city:{towers:[],props:[]},cars:[],ruins:[],score:new Score()},crowd=arena.crowd=new Crowd(arena)
  while(crowd.people.length)crowd.remove(crowd.people.length-1)
  crowd.refreshBins()
  const a=crowd.add(vec(0,.02,20)),eye=vec(0,1.67,24),scene=new SceneBatches()
  scene.eye=eye
  const draw=()=>{
    crowd.build({eye,q:ID,quality:'high',aspect:16/9})
    scene.moving.reset()
    scene.tracks.begin()
    scene.placePeople(crowd,eye,false)
    const all=[...scene.moving.shapes].flatMap(([shape,{array,count}])=>Array.from({length:count},(_,i)=>({shape,number:Math.floor(array[i*16+7]/TAG)})))
    assert.equal(all.length,crowd.parts.length,'every part once')
    return all
  }
  assert.ok(draw().every(o=>o.number===0))
  a.p.z-=.02
  const parts=draw(),of=shape=>parts.filter(o=>o.shape===shape).map(o=>o.number)
  assert.ok(of('face')[0]>1)
  assert.deepEqual([...new Set(['boot','thigh','handLeft'].flatMap(of))],[0])
  assert.equal(new Set(parts.map(o=>o.number).filter(n=>n>1)).size,2)
})
test('Two people in the same outfit keep their own heads',()=>{
  const arena={city:{towers:[],props:[]},cars:[],ruins:[],score:new Score()},crowd=arena.crowd=new Crowd(arena)
  while(crowd.people.length)crowd.remove(crowd.people.length-1)
  crowd.refreshBins()
  const pair=[crowd.add(vec(-.7,.02,20)),crowd.add(vec(.8,.02,20))],eye=vec(0,1.67,24),scene=new SceneBatches()
  pair[1].style=pair[0].style
  scene.eye=eye
  const draw=()=>{
    crowd.build({eye,q:ID,quality:'high',aspect:16/9})
    scene.moving.reset()
    scene.tracks.begin()
    scene.placePeople(crowd,eye,false)
    const {array,count}=scene.moving.shapes.get('face')
    return Array.from({length:count},(_,i)=>({p:vec(...array.slice(i*16,i*16+3)),number:Math.floor(array[i*16+7]/TAG)}))
  }
  draw()
  for(const a of pair)a.p.z-=.02
  const faces=draw()
  assert.equal(faces.length,2)
  for(const f of faces){
    assert.ok(f.number>1)
    assert.ok(back(scene.tracks,f.number,f.p).distanceTo(f.p)<.15,'a head came from another body')
  }
})
