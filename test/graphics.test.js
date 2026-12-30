import {test} from 'node:test'
import assert from 'node:assert/strict'
import {renderSize,FrameMeter} from '../src/game/viewport.js'
import {looks,lighting} from '../src/game/looks.js'
import {geometry} from '../src/game/geometry.js'
import {Renderer} from '../src/game/renderer.js'
import {surface,horizon,finish,particles} from '../src/game/shaders.js'

test('Appearance order, weather controls and fully assembled material shaders',()=>{
  assert.deepEqual(looks.map(a=>a.id),['day','gold','rain'])
  assert.equal(lighting().id,'day')
  assert.equal(lighting('invalid').id,'day')
  for(const look of looks){
    assert.equal(look.climate.length,4)
    assert.ok(look.sun[1]>0&&look.climate.every(Number.isFinite))
  }
  for(const text of [surface,horizon,finish,particles]){
    assert.ok(text.includes('climate')&&!text.includes('undefined'))
  }
  assert.ok(surface.includes('quayLight(')&&surface.includes('windowMaterial('))
  const leaf=geometry().leaf
  assert.ok(leaf.length===24*3*8&&leaf.every(Number.isFinite))
})
test('Keep full resolution for simulation stalls, then bound graphics-limited area and long edges',()=>{
  const area=({width,height})=>width*height
  const screen=(q,scale)=>renderSize(3840,2160,2,'high',q,scale,false)
  assert.deepEqual(screen('low',1),screen('high',1))
  assert.ok(area(screen('high',1))<=2350000)
  assert.ok(area(screen('medium',.87))<=1450000)
  assert.ok(area(screen('low',.87))<=750000)
  assert.ok(area(renderSize(1920,1080,1,'low','low',1,true))<=355000)
  for(const [w,h] of [[1e5,1],[1,1e5],[0,0],[320,740],[1920,1200]]){
    const size=renderSize(w,h,1.5,'high','high',1,false,2048)
    for(const n of Object.values(size))assert.ok(n>=2&&n<=2048)
  }
})
test('Live frame meter includes stalls and has fixed history size',()=>{
  const meter=new FrameMeter()
  for(let n=0;n<19;n++)meter.add(.09)
  assert.match(meter.add(.34),/10 FPS.*340 ms.*1 over/)
  assert.equal(meter.stalls,0)
  assert.equal(meter.frames,0)
})
test('The three dynamic map textures use existing storage between changes of size',()=>{
  let defined=0,updates=0
  const data=new Uint8Array(16)
  const map={},texture={}
  const host={mapSizes:new Map(),gl:{texImage2D(){defined++},texSubImage2D(){updates++}}}
  const upload=(m,n)=>Renderer.prototype.updateMap.call(host,m,n,n,data)
  upload(map,2);upload(texture,2);upload(map,2);upload(texture,1);upload(texture,1)
  assert.deepEqual([defined,updates,host.mapSizes.size],[3,2,2])
})
