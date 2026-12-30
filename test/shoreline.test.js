import test from 'node:test'
import assert from 'node:assert/strict'
import {shoreSolids,Shoreline} from '../src/render/materials/shoreline.js'
import {waterGLSL} from '../src/render/materials/water.js'
import {foliageGLSL,leafSway} from '../src/render/materials/foliage.js'
import {skylineGLSL} from '../src/render/materials/skyline.js'
import {part,rot} from '../src/game/common.js'
import {createBridge} from '../src/game/bridge-model.js'
import {roads} from '../src/game/harbor.js'
import {RenderContext} from '../src/render/gl.js'
import {fakeGL} from './helpers/webgl.js'

const city=(fixed,bridges)=>({fixed,bridges})

test('only solids that cross the water line leave foam',()=>{
  const wall=part(10,-2.6,0,2,3,40,0,0),roof=part(0,20,0,5,2,5,0,0),bed=part(0,-9,0,30,1,30,0,0)
  const sea=part(0,-3.65,0,4100,.1,4100,0,4),rail=part(0,-3.6,0,.1,3,.1,0,0,undefined,'rod')
  const found=shoreSolids(city([wall,roof,bed,sea,rail]))
  assert.equal(found.length,1)
  assert.deepEqual(found[0].slice(0,4),[10,0,1,20])
})

test('a turned pier keeps its size and carries its yaw',()=>{
  const [box]=shoreSolids(city([part(0,-3,0,8,4,60,0,0,rot(0,Math.PI/2))]))
  assert.deepEqual(box.slice(2,4),[4,30])
  assert.ok(Math.abs(box[4])<1e-6&&Math.abs(Math.abs(box[5])-1)<1e-6)
})

test('bridge footings count, decks do not',()=>{
  const deck=part(0,-3,0,200,3,20,0,0),footing=part(50,-3,0,12,6,12,0,0)
  const bridges=[{units:[{role:'deck',parts:[deck]},{role:'tower',parts:[footing]}]}]
  const found=shoreSolids(city([],bridges))
  assert.equal(found.length,1)
  assert.equal(found[0][0],50)
})

test('the foam around a pier goes with its footing',()=>{
  const gl=fakeGL(),shore=new Shoreline(new RenderContext(gl)),bridge=createBridge(0,roads[0])
  const harbour=city([],[bridge]),before=shoreSolids(harbour).length
  shore.update(harbour)
  assert.equal(gl.draws.at(-1).instances,before)
  bridge.deck[3].standing=false
  shore.update(harbour)
  assert.equal(gl.draws.length,1,'nothing that stands in the water has changed')
  bridge.pylons[1].footing.standing=false
  shore.update(harbour)
  assert.equal(gl.draws.length,2)
  assert.ok(before>0&&gl.draws[1].instances<before)
  assert.deepEqual(gl.errors,[])
})

test('material sources resolve every template constant',()=>{
  for(const text of [waterGLSL,foliageGLSL,skylineGLSL,leafSway])assert.doesNotMatch(text,/undefined|NaN|\$\{/)
})
