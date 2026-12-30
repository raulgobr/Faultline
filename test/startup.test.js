import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Progress} from '../src/game/progress.js'
import {CardClock,drained} from '../src/game/card.js'

test('The progress line only grows, counts finished work and ends full',()=>{
  const seen=[],progress=new Progress(part=>seen.push(part),{picture:[40,9],step:[20,7],frame:[4,22]})
  for(let i=0;i<40;i++)progress.count('picture')
  const pictures=seen.at(-1)
  assert.ok(pictures>.55&&pictures<.67)
  // More pieces than expected do not run ahead of the other work.
  for(let i=0;i<90;i++)progress.count('picture')
  assert.equal(seen.at(-1),pictures)
  progress.count('something else')
  for(let i=0;i<9;i++)progress.count('step')
  assert.ok(seen.at(-1)<.9)
  // Fewer pieces than expected do not leave a gap.
  progress.close('step','frame')
  assert.equal(seen.at(-1),1)
  assert.ok(seen.every((part,i)=>!i||part>=seen[i-1]))
})

test('Work is sliced so that a menu stays responsive',async()=>{
  let turns=0
  const progress=new Progress(()=>{},{step:[50,1]},async()=>{turns++})
  for(let i=0;i<20;i++)await progress.pause('step')
  assert.equal(turns,0)
  const until=performance.now()+30
  while(performance.now()<until);
  await progress.pause('step')
  assert.equal(turns,1)
})

// A card that finishes each frame after a fixed number of milliseconds.
function card(){
  const gl={SYNC_GPU_COMMANDS_COMPLETE:1,SYNC_STATUS:2,SIGNALED:3,made:0,open:new Set(),lost:false,
    isContextLost:()=>gl.lost,
    fenceSync(){const fence={done:false};gl.made++;gl.open.add(fence);return fence},
    getSyncParameter:(fence)=>fence.done?gl.SIGNALED:0,
    deleteSync:fence=>gl.open.delete(fence),
    flush(){},
    finish(){for(const fence of gl.open)fence.done=true}
  }
  return gl
}
test('The card counts as busy while the last frame is unfinished',()=>{
  const gl=card(),clock=new CardClock(gl)
  assert.equal(clock.waiting(),false)
  clock.submitted()
  assert.equal(clock.waiting(),true)
  gl.finish()
  assert.equal(clock.waiting(),false)
  assert.equal(gl.open.size,0)
  // A stuck card must not collect fences without end.
  for(let i=0;i<50;i++){clock.waiting();clock.submitted()}
  assert.ok(gl.open.size<=4)
  gl.lost=true
  assert.equal(clock.waiting(),false)
  assert.equal(gl.open.size,0)
})
test('Loading waits for the card and gives up on a lost one',async()=>{
  const gl=card()
  setTimeout(()=>gl.finish(),20)
  const from=performance.now()
  await drained(gl)
  assert.ok(performance.now()-from>=15&&gl.open.size===0)
  setTimeout(()=>{gl.lost=true},10)
  await drained(gl)
  gl.lost=false
  await assert.rejects(drained(gl,20),/did not answer/)
})
