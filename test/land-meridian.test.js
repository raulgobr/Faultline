import {test} from 'node:test'
import assert from 'node:assert/strict'
import {vec} from '../src/game/common.js'
import {Arena} from '../src/game/arena.js'
import {Physics} from '../src/game/physics.js'
import {distantCourse} from '../src/game/landing-course.js'
import {berthOf} from '../src/game/landing-deck.js'
import {slips} from '../src/game/slipway.js'
import {MERIDIAN,NORTH_CAUSEWAY,SOUTH_CAUSEWAY} from '../src/game/world.js'

await Physics.ready()

test('with both causeways gone Meridian still has two lanes where a landing craft can unload',t=>{
  const arena=new Arena('free',()=>{},false,{areas:['meridian']})
  t.after(()=>arena.dispose())
  const open=slips(arena).filter(s=>s.land===MERIDIAN),down=vec(0,-1,0)
  assert.equal(open.length,2)
  // One on each side of the causeways: no craft has to pass under one.
  assert.ok(open.some(s=>s.z<NORTH_CAUSEWAY.top)&&open.some(s=>s.z>SOUTH_CAUSEWAY.bottom))
  for(const slip of open){
    assert.ok(distantCourse(slip,berthOf(slip),null,()=>true),`no way in to ${slip.z}`)
    // Nothing that a wheel would hit between the ramp and the first street.
    for(let d=.4;d<27;d+=.9)for(const side of [-1.7,0,1.7]){
      const hit=arena.physics.ray(vec(slip.x+slip.dx*d,3,slip.z+side),down,6)
      assert.ok(hit&&Math.abs(hit.p.y)<.3,`${d.toFixed(1)} m behind ${slip.z}: ${hit?.p.y}`)
    }
  }
})
