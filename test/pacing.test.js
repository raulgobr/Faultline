import {test} from 'node:test'
import assert from 'node:assert/strict'
import {FrameBudget} from '../src/game/performance.js'

function frames(b,n,ms,sim=2,adaptive=true){
  for(let i=0;i<n;i++){
    b.record(sim,ms-sim)
    b.sample(ms/1000,adaptive)
  }
}

test('one long startup frame affects displayed FPS, repeated stalls lower quality gradually',()=>{
  const b=new FrameBudget()
  b.settings('high')
  frames(b,1,580)
  assert.equal(b.fps,2)
  assert.equal(b.level,0)
  frames(b,58,1000/60)
  assert.equal(b.fps,60)
  assert.equal(b.level,0)
  for(let step=0;step<4;step++){
    frames(b,1,580)
    assert.equal(b.level,step)
  }
  assert.ok(b.settings('high').scale<1)
})

test('periodic stalls trigger adaptation while simulation stalls preserve resolution',()=>{
  for(const sim of [2,80]){
    const b=new FrameBudget()
    b.settings('high')
    for(let i=0;i<32;i++){
      frames(b,5,1000/60)
      frames(b,1,120,sim)
    }
    assert.ok(b.fps<45)
    const settings=b.settings('high')
    assert.equal(settings.detail,0)
    assert.equal(settings.scale<1,sim===2)
  }
})

test('a failed quality increase lengthens the retry interval, with a bounded delay',()=>{
  const b=new FrameBudget()
  b.settings('high')
  const smooth=windows=>frames(b,windows*29,1000/60)
  for(const wait of [7,14,28,28]){
    frames(b,10,50)
    assert.equal(b.level,1)
    smooth(wait-1)
    assert.equal(b.level,1)
    smooth(1)
    assert.equal(b.level,0)
  }
  smooth(4)
  frames(b,10,50)
  smooth(7)
  assert.equal(b.level,0)
})

test('render floors and manual detail survive prolonged stalls and reset',()=>{
  for(const [quality,software,floor] of [['low',false,.73],['medium',false,.59],['high',false,.49],['low',true,.5]]){
    const b=new FrameBudget()
    const requested=b.settings(quality,software)
    frames(b,150,100)
    const current=b.settings(quality,software)
    assert.equal(current.scale,floor)
    assert.equal(current.detail,0)
    assert.ok(b.changes.length<=7)
    frames(b,50,100,2,false)
    assert.deepEqual(b.settings(quality,software),requested)
    assert.equal(b.fps,10)
    b.clearSamples()
    frames(b,1,730)
    assert.equal(b.level,0)
  }
})
