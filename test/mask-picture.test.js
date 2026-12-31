import {test} from 'node:test'
import assert from 'node:assert/strict'
import {visorGLSL,CLEARED} from '../src/render/visor.js'
import {alive} from './helpers/webgl.js'
import {smallArena,smallEffects,smallRenderer,smallView} from './helpers/scene.js'

// A small renderer with a clock. `draw` returns the draw calls of one frame.
function stage(){
  const {gl,renderer}=smallRenderer(),arena=smallArena(),{mask,meter,finish}=renderer.post
  const draw=(mask,more)=>{
    arena.time+=1/60
    gl.draws.length=0
    renderer.render(arena,smallView({mask,...more}),smallEffects())
    return gl.draws.slice()
  }
  const of=program=>gl.draws.filter(d=>d.program===program.id)
  return {gl,renderer,arena,mask,meter,finish,draw,of}
}

test('Without the mask nothing is collected, drawn or stored for it',()=>{
  // Two cities side by side, one of them without the mask from start to end.
  const plain=stage(),worn=stage(),{warm}=worn.mask,shape=d=>[d.vertices,d.instances,...d.view].join()
  let gathered=0
  warm.gather=(gather=>function(...a){gathered++;return gather.apply(this,a)})(warm.gather)
  for(const mask of [0,0,0,1,1,0,0]){
    const before=gathered,bare=plain.draw(undefined).map(shape),drawn=worn.draw(mask).map(shape)
    // Worn, it costs two passes over the screen and one image.
    assert.equal(gathered-before,mask)
    assert.equal(drawn.length,bare.length+2*mask)
    if(!mask)assert.deepEqual(drawn,bare)
    if(!gathered)assert.deepEqual(alive(worn.gl),alive(plain.gl))
  }
  assert.ok(!plain.mask.image.texture&&alive(worn.gl).Texture===alive(plain.gl).Texture+1)
})
test('Smoke and flashes are drawn into the picture of the mask, and its rim over everything',()=>{
  const {mask,draw}=stage()
  draw(1)
  const draws=draw(1),{texture}=mask.image,sensor=draws.findIndex(d=>d.program===mask.sensor.id),after=draws.slice(sensor+1)
  const into=d=>Object.values(d.target?.attachments??{}).some(a=>a.texture===texture)
  assert.ok(sensor>0&&into(draws[sensor])&&!draws.slice(0,sensor).some(into))
  assert.ok(after.some(d=>into(d)&&d.enabled.has('BLEND')),'particles')
  assert.ok(after.some(d=>!into(d)&&d.reads.some(([,read])=>read===texture)),'post')
  const last=draws.at(-1)
  assert.ok(last.program===mask.rim.id&&last.target===null&&last.enabled.has('BLEND'))
  assert.equal(draws.filter(d=>d.program===mask.rim.id).length,1)
})
test('Putting it on and taking it off works in every quality and look, and hands back the state',()=>{
  const {gl,draw}=stage(),state=()=>[...gl.enabled].sort().join()+gl.depthWrites+gl.colorWrites+Object.values(gl.modes)
  draw(0)
  const usual=state()
  for(const quality of ['high','medium','low'])for(const look of ['day','gold','rain'])for(const mask of [.3,1,1,.6,0]){
    draw(mask,{quality,look,slow:mask===.6})
    assert.deepEqual([...gl.errors,...gl.empty],[],[quality,look,mask].join())
    assert.equal(state(),usual)
  }
})
test('The light meter hurries while the mask changes the scene, and then calms down',()=>{
  const {meter,finish,draw,of}=stage(),read=(pass,name)=>of(pass.program).at(-1).values.get(name)
  for(let i=0;i<3;i++)draw(0)
  const calm=read(meter,'rate'),[open,hold]=read(finish,'dodge')
  draw(.4)
  assert.ok(read(meter,'rate').every((v,i)=>v>calm[i]*4))
  for(let i=0;i<30;i++)draw(1)
  assert.deepEqual(read(meter,'rate'),calm)
  // Shade is opened and glare held back while it is worn, and only then.
  assert.ok(read(finish,'dodge')[0]>open+.05&&read(finish,'dodge')[1]>hold+.05)
  draw(0)
  assert.ok(read(meter,'rate')[0]>calm[0]*4)
  assert.deepEqual(read(finish,'dodge'),[open,hold])
})

// The three formulas that all passes share, as numbers.
const smoothstep=(a,b,v)=>{const t=Math.min(1,Math.max(0,(v-a)/(b-a)));return t*t*(3-2*t)}
const formula=(name,more)=>new Function('visor','at','smoothstep',...Object.keys(more),
  'return '+visorGLSL.match(new RegExp(`float ${name}\\([^)]*\\)\\{return ([^;]+);\\}`))[1])
const edge=visor=>formula('visorEdge',{})(visor)
const share=(visor,y)=>formula('visorAt',{visorEdge:0})(visor,{y},smoothstep,()=>edge(visor))
const left=(visor,y)=>formula('airLeft',{visorAt:0})(visor,{y},smoothstep,()=>share(visor,y))
test('The rim crosses the whole picture from top to bottom and leaves a hint of the dust',()=>{
  const rows=Array.from({length:21},(_,i)=>i/20)
  assert.ok(rows.every(y=>share(0,y)===0&&left(0,y)===1))
  assert.ok(rows.every(y=>share(1,y)===1&&Math.abs(left(1,y)-(1-CLEARED))<1e-9))
  assert.ok(1-CLEARED>=.05&&1-CLEARED<=.08)
  // Half way the upper half is seen through the mask.
  assert.ok(share(.5,.9)===1&&share(.5,.1)===0)
  for(let v=.05;v<=1;v+=.05)assert.ok(rows.every(y=>share(v,y)>=share(v-.05,y)))
})
