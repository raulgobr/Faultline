import {test} from 'node:test'
import assert from 'node:assert/strict'
import {renderSize,FrameMeter} from '../src/game/viewport.js'
import {looks,lighting} from '../src/game/looks.js'
import {geometry} from '../src/game/geometry.js'

test('Appearance order, weather controls and the canopy mesh',()=>{
  assert.deepEqual(looks.map(a=>a.id),['day','gold','rain','night','storm'])
  assert.equal(lighting().id,'day')
  assert.equal(lighting('invalid').id,'day')
  for(const look of looks){
    assert.equal(look.climate.length,4)
    assert.ok(look.sun[1]>0&&look.climate.every(Number.isFinite))
    for(const k of ['night','storm'])assert.ok(look[k]>=0&&look[k]<=1,look.id+' '+k)
  }
  const leaf=geometry().leaf
  assert.ok(leaf.length===24*3*8&&leaf.every(Number.isFinite))
})
test('Bound the image area and long edges on every kind of window',()=>{
  const area=({width,height})=>width*height
  assert.ok(area(renderSize(3840,2160,2,{auto:'high'}))<=2350000)
  assert.ok(area(renderSize(3840,2160,2,{auto:'medium'}))<=1450000)
  assert.ok(area(renderSize(3840,2160,2,{auto:'high',level:.5}))<=2350000*.26)
  assert.ok(area(renderSize(1920,1080,1,{compatible:true}))<=355000)
  for(const [w,h] of [[1e5,1],[1,1e5],[0,0],[320,740],[1920,1200]])for(const dpr of [1,1.5,NaN]){
    const size=renderSize(w,h,dpr,{scale:1.5,maxDimension:2048})
    for(const n of Object.values(size))assert.ok(n>=2&&n<=2048)
  }
})
test('Live frame meter includes stalls and has fixed history size',()=>{
  const meter=new FrameMeter()
  for(let n=0;n<19;n++)meter.add(.09)
  assert.match(meter.add(.34),/10 FPS.*340 ms.*1 over/)
  assert.equal(meter.stalls,0)
  assert.equal(meter.frames,0)
  for(let n=0;n<199;n++)meter.add(.01,{simulation:4,drawing:2,card:6})
  assert.match(meter.add(.02,{simulation:4,drawing:2,card:6}),/Simulation 4\.0 ms.*Drawing 2\.0 ms.*Graphics card 6 ms/)
})
