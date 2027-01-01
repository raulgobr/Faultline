import test from 'node:test'
import assert from 'node:assert/strict'
import {BIOME,biomeAt} from '../src/game/terrain.js'
import {isKeptFree} from '../src/game/forest-place.js'
import {PASTURES} from '../src/game/livestock-plan.js'
import {groundAt} from '../src/game/world.js'

test('fenced pastures are grass, free of trees, dry and not too steep for a cow',()=>{
  for(const a of PASTURES.filter(a=>a.rails))for(let x=a.left+4;x<a.right-3;x+=12)for(let z=a.top+4;z<a.bottom-3;z+=12){
    const place=a.id+' '+x+' '+z
    assert.equal(biomeAt(x,z),BIOME.MEADOW,place)
    assert.ok(isKeptFree(x,z),place)
    assert.ok(groundAt(x,z)>-.3,place)
    assert.ok(Math.hypot(groundAt(x+3,z)-groundAt(x-3,z),groundAt(x,z+3)-groundAt(x,z-3))/6<.68,place+' steep')
  }
})
