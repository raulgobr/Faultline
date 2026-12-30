import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Effects} from '../src/game/effects.js'
import {vec,seeded} from '../src/game/common.js'

// A spill, a loose flame and a burning wreck, in a process whose
// Math.random is somewhere else each time.
function fires(seed){
  const random=Math.random
  Math.random=seeded(seed)
  try{
    const fx=new Effects()
    fx.ignite(vec(0,.3,0),1.5,null,true)
    fx.ignite(vec(20,.3,0),1.5)
    fx.ignite(vec(40,.3,0),1.5,{p:vec(40,.3,0)})
    return fx.fires.map(f=>({life:f.life,fuel:f.fuel}))
  }finally{
    Math.random=random
  }
}

test('MEDICS-01 the same scene burns equally long in every run, so crews arrive and leave alike',()=>{
  const first=fires(1),second=fires(2)
  assert.equal(first.length,3)
  assert.deepEqual(first,second)
  const [spill,flame,wreck]=first
  assert.ok(spill.life>=4&&spill.life<=8&&spill.fuel>=16&&spill.fuel<=42)
  assert.ok(flame.life>=8&&flame.life<=15&&flame.fuel===0)
  assert.ok(wreck.life>=8&&wreck.life<=15&&wreck.fuel>=70&&wreck.fuel<=150)
})
