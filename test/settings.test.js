import {test} from 'node:test'
import assert from 'node:assert/strict'
import {defaults,ranges,restore} from '../src/game/settings.js'
import {renderSize} from '../src/game/viewport.js'

test('Settings survive a reload and damaged records fall back to defaults',()=>{
  const chosen={since:16,difficulty:'hard',look:'rain',volume:.25,music:.8,sensitivity:1.4,quality:'medium',scale:.75,sharpen:false,fov:88,muted:true,fps:false,targets:false,vibration:false,start:'north',mask:false,times:true}
  assert.deepEqual(restore(JSON.parse(JSON.stringify(chosen))),chosen)
  for(const bad of [null,undefined,7,'x',[]])assert.deepEqual(restore(bad),defaults)
  const odd=restore({look:'fog',volume:'loud',sensitivity:900,fov:NaN,quality:'ultra',scale:-2,shake:true,sharpen:1})
  assert.deepEqual(odd,{...defaults,sensitivity:ranges.sensitivity[1],scale:ranges.scale[0]})
})

test('Old saves and invalid difficulty names select Easy without changing other preferences',()=>{
  assert.equal(defaults.difficulty,'easy')
  const previous={quality:'medium',sensitivity:1.8,fps:false}
  assert.deepEqual(restore(previous),{...defaults,...previous})
  for(const difficulty of ['easy','medium','hard'])assert.equal(restore({...previous,difficulty}).difficulty,difficulty)
  for(const difficulty of ['extreme','constructor','__proto__',null,2]){
    assert.deepEqual(restore({...previous,difficulty}),{...defaults,...previous})
  }
})

test('The former switch for automatic detail becomes the Auto quality',()=>{
  assert.equal(restore({quality:'high',adaptive:true}).quality,'auto')
  assert.equal(restore({quality:'medium',adaptive:true}).quality,'auto')
  assert.equal(restore({quality:'medium',adaptive:false}).quality,'medium')
  assert.equal(restore({adaptive:false}).quality,'auto')
  assert.ok(!('adaptive' in restore({adaptive:true}))&&!('shake' in restore({shake:true})))
})

test('Render scale is measured against the pixels of the window',()=>{
  const size=(...a)=>Object.values(renderSize(...a))
  assert.deepEqual(size(1920,1080,1,{auto:'high'}),[1920,1080])
  assert.deepEqual(size(1920,1080,1,{auto:'high',level:.8}),[1536,864])
  assert.deepEqual(size(1920,1080,1,{scale:1.5}),[2880,1620])
  assert.deepEqual(size(1280,720,1.5,{}),[1920,1080])
  assert.deepEqual(size(1920,1080,1,{scale:.5}),[960,540])
  // Auto starts large screens at a size the card can hold. A fixed quality does not.
  const [w,h]=size(3840,2160,1,{auto:'high'})
  assert.ok(w*h<=2350000&&Math.abs(w/h-16/9)<.01)
  assert.deepEqual(size(3840,2160,1,{}),[3840,2160])
})
