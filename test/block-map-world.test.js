import {test} from 'node:test'
import assert from 'node:assert/strict'
import {district} from '../src/game/district.js'
import {LANDS} from '../src/game/world.js'
import {BlockMap} from '../src/render/block-map.js'

// The light map follows the player and paints whatever comes in: houses, fields and
// trees of every kind, also the bare poles of the timber town. One land that it
// cannot paint stops every picture there.
test('the light map can paint every land of the world',()=>{
  const city=district({areas:true}),map=new BlockMap(),arena={city,bridges:city.bridges??[],revision:1}
  assert.ok(city.props.some(o=>o.kind==='tree'&&!o.parts[1]),'some trees have no crown')
  const grown=()=>{do map.update(arena);while(map.growing)}
  grown()
  for(const land of LANDS){
    const eye={x:(land.left+land.right)/2,y:20,z:(land.top+land.bottom)/2}
    map.follow(eye)
    grown()
  }
  assert.ok(map.land.length>0)
})
