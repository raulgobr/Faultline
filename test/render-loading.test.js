import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Renderer} from '../src/render/renderer.js'
import {modelCount} from '../src/game/geometry.js'
import {fakeGL} from './helpers/webgl.js'
import {images,smallArena,smallEffects,smallView} from './helpers/scene.js'

const now=async()=>{}
async function loaded(gl,quality){
  const renderer=Renderer.open(gl,quality)
  await renderer.model(now)
  await renderer.furnish(images(),now)
  await renderer.ctx.compiled(now)
  for(const _ of renderer.settle({look:'day',quality}));
  return renderer
}
test('All shaders are handed over before any picture, without a question to the driver',()=>{
  const gl=fakeGL(),questions=['checkFramebufferStatus','getError','readPixels','finish'],{getParameter}=gl
  let late=0
  gl.getParameter=name=>{
    if(gl.calls.linkProgram)late++
    return getParameter.call(gl,name)
  }
  Renderer.open(gl,2)
  assert.ok(gl.calls.linkProgram>45)
  assert.equal(gl.calls.linkProgram,gl.calls.createProgram)
  // Every one of these waits until the driver has compiled the whole list.
  for(const name of questions)assert.ok(!gl.calls[name],name)
  assert.equal(late,0,'limits are read before the first shader')
  // Firefox waits for a pile of unanswered flushes, too.
  assert.equal(gl.calls.flush,1)
})
test('The models are built and uploaded one by one, and drawn like those built at once',async()=>{
  const gl=fakeGL({width:320,height:180}),steps={model:0,shape:0}
  const renderer=Renderer.open(gl,2),uploads=gl.calls.bufferData||0
  assert.deepEqual(Object.keys(renderer.geometry.shapes),[])
  await renderer.model(async kind=>{steps[kind]++})
  const whole=new Renderer(fakeGL(),images()).geometry.shapes,sizes=shapes=>Object.entries(shapes).map(([name,{vertices}])=>name+' '+vertices)
  // Trees and baked models come in one buffer for each set, not one for each shape.
  const plain=shapes=>Object.fromEntries(Object.entries(shapes).filter(([,s])=>!s.baked)),single=Object.values(plain(whole))
  assert.equal(steps.model,modelCount)
  assert.equal(steps.shape,single.length)
  assert.equal(gl.calls.bufferData-uploads,2*steps.shape)
  assert.deepEqual(sizes(plain(renderer.geometry.shapes)),sizes(plain(whole)))
})
test('The first frames compile nothing and ask nothing',async()=>{
  const gl=fakeGL({width:320,height:180}),renderer=await loaded(gl,2)
  const linked=gl.calls.linkProgram,asked=gl.calls.checkFramebufferStatus,arena=smallArena()
  for(let i=0;i<4;i++){
    arena.time+=.05
    renderer.render(arena,smallView({quality:'high'}),smallEffects())
  }
  assert.equal(gl.calls.linkProgram,linked)
  assert.equal(gl.calls.checkFramebufferStatus,asked)
  assert.deepEqual(gl.errors,[])
})
test('Every quality compiles its shaders once, in advance or when it is chosen',async()=>{
  const gl=fakeGL({width:320,height:180}),renderer=await loaded(gl,2),arena=smallArena()
  const draw=quality=>{arena.time+=.05;renderer.render(arena,smallView({quality}),smallEffects())}
  let pieces=0
  for(const _ of renderer.shadersFor(1))pieces++
  assert.ok(pieces>10)
  const linked=gl.calls.linkProgram
  for(const quality of ['medium','high','low','medium','high'])draw(quality)
  assert.equal(gl.calls.linkProgram,linked)
})
test('An image format that the card refuses stops loading with its name',async()=>{
  const gl=fakeGL({width:320,height:180}),renderer=Renderer.open(gl,2)
  await renderer.furnish(images(),now)
  gl.checkFramebufferStatus=()=>gl.FRAMEBUFFER_UNSUPPORTED
  assert.throws(()=>{for(const _ of renderer.settle({look:'day',quality:2}));},/framebuffer 36061/)
})
