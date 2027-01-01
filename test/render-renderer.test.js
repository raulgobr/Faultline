import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Renderer,DataMap} from '../src/render/renderer.js'
import {RenderContext} from '../src/render/gl.js'
import {Effects} from '../src/game/effects.js'
import {vec} from '../src/game/common.js'
import {fakeGL,alive} from './helpers/webgl.js'
import {boxes,emptyArena,images,pit,smallArena,smallEffects,smallRenderer,smallView} from './helpers/scene.js'

// What the browser would complain about since the last call.
function complaints(gl){
  const all=[...new Set([...gl.errors,...gl.empty.map(name=>name+' has no texture')])]
  gl.errors.length=gl.empty.length=0
  return all
}
const state=gl=>[...gl.enabled].sort().join()+(gl.depthWrites?'':' without depth writes')+
  (gl.colorWrites.every(Boolean)?'':' without some colours')+' '+Object.values(gl.modes)
const usual='CULL_FACE,DEPTH_TEST LEQUAL,BACK,FUNC_ADD'

test('The first frame is complete, even in a city without anything in it',()=>{
  const {gl,renderer}=smallRenderer()
  assert.deepEqual(complaints(gl),[])
  renderer.render(emptyArena(),smallView())
  assert.deepEqual(complaints(gl),[])
  const last=gl.draws.at(-1)
  assert.ok(last.target===null&&last.view.join()==='0,0,320,180','the last pass fills the canvas')
})
test('Every pass works in every quality, look and state of the city, and hands back the state it found',()=>{
  const {gl,renderer}=smallRenderer(),arena=smallArena(),passes=['shadows','geometry','city light','occlusion',
    'reflections','shade','lighting','ground','volume','particles','post']
  let next=0
  renderer.profile=name=>{
    if(name!==passes[next])return
    next++
    assert.equal(state(gl),usual,'before '+name)
  }
  for(const quality of ['high','medium','low'])for(const look of ['day','gold','rain']){
    const view=smallView({quality,look})
    arena.craters=look==='gold'?pit(arena.time):null
    for(let i=0;i<3;i++){
      arena.time+=.05
      next=0
      renderer.render(arena,view,smallEffects(),i?boxes(1,23):null)
      assert.equal(next,passes.length,'passes in order')
      assert.equal(state(gl),usual)
      assert.deepEqual(complaints(gl),[],[quality,look,i].join())
    }
  }
})
// The near shapes of the forest trees grow during the first pictures and stay as
// long as the renderer, see nursery.js.
const grown=({geometry:{nursery}})=>{while(!nursery.done)nursery.step(50)}
test('A steady scene creates nothing, and any change of size gives back what it replaces',()=>{
  const {gl,renderer}=smallRenderer(),arena=smallArena(),fx=smallEffects()
  grown(renderer)
  const frames=(quality='high',n=4)=>{for(let i=0;i<n;i++){arena.time+=.02;renderer.render(arena,smallView({quality}),fx)}}
  frames()
  const before=alive(gl),made=gl.calls.createTexture
  frames()
  assert.deepEqual(alive(gl),before)
  assert.equal(gl.calls.createTexture,made)
  for(const [w,h,quality] of [[640,360,'high'],[640,360,'low'],[111,77,'medium'],[1,1,'high'],[320,180,'high']]){
    gl.drawingBufferWidth=w;gl.drawingBufferHeight=h
    frames(quality)
    assert.deepEqual(complaints(gl),[],[w,h,quality].join())
  }
  // Unused shader objects belong to the browser's garbage collector.
  const held=()=>({...alive(gl),Shader:0}),after=held()
  for(const kind of ['Texture','Framebuffer','Buffer','VertexArray'])assert.ok(after[kind]<=before[kind]+2,kind+' '+before[kind]+' to '+after[kind])
  // Going back and forth once more must not add anything at all.
  for(const [w,h,quality] of [[640,360,'low'],[320,180,'high']]){
    gl.drawingBufferWidth=w;gl.drawingBufferHeight=h
    frames(quality)
  }
  assert.deepEqual(held(),after)
})
test('Leaving a city frees its instance data and the next one starts without its history',()=>{
  const {gl,renderer}=smallRenderer(),held=()=>[alive(gl).Buffer,alive(gl).VertexArray]
  renderer.render(emptyArena(),smallView())
  renderer.releaseRun()
  const start=held()
  for(let i=0;i<2;i++){
    renderer.render(smallArena({time:5}),smallView(),smallEffects(),boxes(1,23))
    assert.ok(held()[0]>start[0]+5&&held()[1]>start[1]+5)
    renderer.releaseRun()
    assert.deepEqual(held(),start)
    assert.ok(!renderer.arena&&!renderer.frame.arena&&!renderer.frame.viewState&&!renderer.shadows.land)
  }
  renderer.render(smallArena({time:0}),smallView())
  assert.ok(renderer.frame.cut)
  assert.deepEqual(complaints(gl),[])
})
test('A new city that arrives without a goodbye is drawn at once and leaves nothing of the old one',()=>{
  const {gl,renderer}=smallRenderer(),view=smallView()
  renderer.render(smallArena(),view)
  renderer.render(smallArena({time:1.02}),view)
  const usual=alive(gl).Buffer
  gl.draws.length=0
  const next=emptyArena()
  next.time=1.04
  renderer.render(next,view)
  assert.ok(renderer.frame.cut&&renderer.frame.arena===next&&renderer.arena===next)
  const surface=renderer.geometry.surface.id
  assert.equal(gl.draws.filter(d=>d.program===surface).length,0,'the old towers are gone in the very first frame')
  assert.ok(alive(gl).Buffer<usual)
  assert.deepEqual(complaints(gl),[])
})
test('A fresh crater brings a shadow pass with casters of the same frame',()=>{
  const {gl,renderer}=smallRenderer(),arena=smallArena(),view=smallView()
  renderer.render(arena,view)
  arena.time+=.001
  renderer.render(arena,view)
  const calls=[],update=renderer.scene.update
  renderer.scene.update=function(...a){calls.push(a[3]);return update.apply(this,a)}
  arena.time+=.001
  renderer.render(arena,view)
  arena.time+=.001
  arena.craters=pit()
  renderer.render(arena,view)
  assert.deepEqual(calls,[false,true])
  // A table of the whole world and the pages of its craters, see crater-map.js.
  assert.deepEqual([renderer.cutMap.width,renderer.cutMap.height],[1024,1024])
  assert.deepEqual(complaints(gl),[])
})
test('Blasts of the running game do not make GPU objects pile up',()=>{
  const {gl,renderer}=smallRenderer(),arena=smallArena(),fx=new Effects(),view=smallView({aspect:16/9})
  grown(renderer)
  const run=(n,k)=>{
    for(let i=0;i<n;i++){
      if(!(i%20))fx.emit(k%2?'blast':'meteor',vec(i%7-3,3,-8),7,vec(0,2,0))
      arena.time+=1/60
      fx.step(1/60,arena)
      renderer.render(arena,view,fx.build(arena,view,{weapon:0}))
    }
    return alive(gl)
  }
  run(60,0)
  const settled=run(60,1),later=run(120,1)
  assert.deepEqual(complaints(gl),[])
  for(const kind of ['Buffer','VertexArray','Texture','Framebuffer'])assert.ok(later[kind]<=settled[kind]+1,kind+' '+settled[kind]+' to '+later[kind])
})
test('Data maps can be read before their first data and reuse storage between changes of size',()=>{
  const gl=fakeGL(),ctx=new RenderContext(gl),map=new DataMap(ctx,true),data=new Uint8Array(16)
  assert.deepEqual([map.texture.width,map.texture.height],[1,1])
  const defined=()=>gl.calls.texImage2D
  let before=defined()
  map.write(2,2,data);map.write(2,2,data);map.write(2,2,data)
  assert.deepEqual([defined()-before,gl.calls.texSubImage2D],[1,2])
  before=defined()
  map.write(1,1,data);map.write(1,1,data)
  assert.deepEqual([defined()-before,gl.calls.texSubImage2D],[1,3])
  assert.equal(map.texture.parameters.TEXTURE_MIN_FILTER,'LINEAR')
  assert.equal(new DataMap(ctx,false).texture.parameters.TEXTURE_MIN_FILTER,'NEAREST')
  assert.deepEqual(gl.errors,[])
})
test('A context that cannot draw makes the constructor throw, which starts the canvas renderer',()=>{
  assert.throws(()=>new Renderer(fakeGL({missing:['EXT_color_buffer_float']}),images()),/Float render targets unavailable/)
})
test('A context lost while playing raises an error with a reason or draws nothing, but never hangs on to a half frame',()=>{
  // Before the first frame: programs are still unfinished.
  const early=smallRenderer()
  early.gl.lost=true
  assert.throws(()=>early.renderer.render(smallArena(),smallView()),/WebGL context lost/)
  // Later: everything is linked, the browser ignores the calls until the
  // `webglcontextlost` event reaches the game.
  const {gl,renderer}=smallRenderer(),arena=smallArena(),fx=smallEffects()
  for(let i=0;i<4;i++){arena.time+=.05;renderer.render(arena,smallView(),fx)}
  gl.lost=true
  const {length}=gl.draws
  arena.time+=.05
  assert.doesNotThrow(()=>renderer.render(arena,smallView(),fx))
  gl.drawingBufferWidth=99
  assert.doesNotThrow(()=>renderer.render(arena,smallView(),fx))
  assert.equal(gl.draws.length,length)
})
