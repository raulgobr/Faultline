import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Tracks,TRACKS,TAG} from '../src/game/tracks.js'
import {Batch,bodyModel} from '../src/game/batches.js'
import {part,rot,vec} from '../src/game/common.js'

const back=(tracks,n,x)=>{
  const r=tracks.rows,o=n*12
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
