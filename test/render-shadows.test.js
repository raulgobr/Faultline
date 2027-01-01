import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Vector3} from 'three'
import {RenderContext} from '../src/render/gl.js'
import {FrameState} from '../src/render/frame.js'
import {Shadows,shadowGLSL} from '../src/render/shadows.js'
import {Batch} from '../src/game/geometry.js'
import {lighting} from '../src/game/looks.js'
import {ID,MAT,part,vec} from '../src/game/common.js'
import {fakeGL} from './helpers/webgl.js'

const look=lighting('gold'),box=(x=0)=>{const b=new Batch();b.add('box',vec(x,5,0),vec(4,10,4));return b}
function setup({quality=2,...options}={}){
  const gl=fakeGL(options),ctx=new RenderContext(gl),shadows=new Shadows(ctx),frame=new FrameState(),log=[]
  const scene={shadowCity:box(),shadowObjects:box(9),nearCity:new Batch(),mounted:box(3),shadowPiles:box(20)}
  frame.sun.set(...look.sun).normalize()
  gl.enable(gl.DEPTH_TEST);gl.enable(gl.CULL_FACE)
  shadows.resize(quality)
  shadows.setSun(frame.sun)
  shadows.reset({city:{fixed:[part(900,60,900,40,120,40,0,MAT.FAR),part(0,0,0,9,1,9,0,MAT.ROAD)]}})
  const target=()=>['near','city','shore','flash'].find(k=>shadows[k].fbo===gl.drawTarget)
  const draw=(batch,matrix)=>log.push({target:target(),batch,matrix:matrix.clone(),view:gl.view,enabled:new Set(gl.enabled)})
  const step=(time,eye=vec(0,6,0),view={})=>{
    frame.begin({time},{eye,q:ID,fov:70,quality:['low','medium','high'][quality],...view},look,320,180)
    shadows.follow(frame)
    log.length=gl.clears.length=0
    shadows.render(frame,scene,{active:false},draw)
    return [...new Set(log.map(d=>d.target))]
  }
  return {gl,ctx,shadows,frame,scene,log,draw,step}
}

test('The first frame draws all three sun views, later ones only what has changed',()=>{
  const {gl,shadows,step,log}=setup()
  assert.deepEqual(step(1),['shore','city','near'])
  assert.equal(gl.clears.length,3)
  assert.ok(gl.clears.every(c=>c.depth&&!c.color))
  assert.deepEqual(step(1.01),[],'nothing within the same 30 ms')
  assert.deepEqual(step(1.035),['near'])
  assert.deepEqual(log.map(d=>d.target),['near','near','near'])
  assert.equal(shadows.isDue(1.07),false,'the wide map takes the same casters')
  assert.deepEqual(step(1.07),['city'],'the two maps take turns')
  assert.deepEqual(log.map(d=>d.target),['city','city'])
  assert.deepEqual(step(1.071),['near'])
  assert.deepEqual(gl.errors,[])
  assert.ok(!gl.enabled.has('POLYGON_OFFSET_FILL')&&gl.enabled.has('CULL_FACE'))
  assert.equal(shadows.isDue(1.075),false)
})
test('Low quality refreshes ten times a second',()=>{
  const {step}=setup({quality:0})
  step(1)
  assert.deepEqual([step(1.05),step(1.09),step(1.11),step(1.12),step(1.13)],[[],[],['near'],['city'],[]])
})
test('A change of the city, a teleport, a cut and a new sun each ask for shadows at once',()=>{
  const {shadows,step}=setup()
  step(1)
  shadows.invalidate()
  assert.ok(shadows.isDue(1.001))
  assert.deepEqual(step(1.001),['city','near'],'a new crater')
  shadows.hurry()
  assert.ok(shadows.isDue(1.0011))
  assert.deepEqual([step(1.0011),step(1.0012),step(1.0013)],[['near'],['city'],[]],'a change of the city')
  assert.deepEqual(step(1.002,vec(5,6,0)),[],'five metres')
  assert.deepEqual(step(1.003,vec(14,6,0)),['city','near'],'fourteen metres since the last pass')
  assert.deepEqual(step(1.004,vec(14,6,0),{resetMotion:true}),['city','near'],'a cut')
  shadows.setSun(new Vector3(.3,.8,.4).normalize())
  assert.deepEqual(step(1.005,vec(14,6,0)),['shore','city','near'],'a new sun')
  shadows.setSun(new Vector3(.3,.8,.4).normalize())
  assert.deepEqual(step(1.006,vec(14,6,0)),[],'the same sun')
  shadows.reset({city:{fixed:[]}})
  assert.deepEqual(step(1.007,vec(14,6,0)),['shore','city','near'],'a new city')
})
test('A sun that moves while it is hidden asks for one map in each picture',()=>{
  const {shadows,frame,step}=setup()
  step(1)
  frame.sun.set(.3,.6,-.5).normalize()
  shadows.setSun(frame.sun,true)
  assert.deepEqual([step(1.01),step(1.02),step(1.03),step(1.035)],[['near'],['city'],['shore'],[]])
  // In full view nothing can wait.
  frame.sun.set(-.3,.6,-.5).normalize()
  shadows.setSun(frame.sun)
  assert.deepEqual(step(1.036),['shore','city','near'])
})
test('A change of quality resizes the maps once and draws them again',()=>{
  const {gl,shadows,step}=setup()
  step(1)
  const live=gl.live.Texture.size,made=gl.calls.createTexture
  for(let i=0;i<3;i++)shadows.resize(2)
  assert.equal(gl.calls.createTexture,made)
  shadows.resize(1)
  assert.equal(gl.live.Texture.size,live)
  assert.ok(shadows.isDue(1.001)&&!shadows.flashViews.valid)
  assert.deepEqual(step(1.001),['city','near'])
  shadows.resize(0)
  assert.deepEqual(step(1.002),['shore','city','near'])
  assert.deepEqual(gl.errors,[])
})
test('Maps never exceed the largest texture of the card, and texel sizes follow',()=>{
  const {gl,shadows,step}=setup({limits:{MAX_TEXTURE_SIZE:2048}})
  step(1)
  assert.deepEqual([shadows.near.width,shadows.city.width,shadows.shore.width],[2048,2048,2048])
  assert.equal(shadows.texels[1],522/2048)
  assert.equal(shadows.texels[3],3/shadows.flash.width)
  assert.deepEqual(gl.errors,[])
})
test('The city view follows the player in block pairs and holds still in between',()=>{
  const {frame,step}=setup(),at=vec(30,8,-20)
  const map=()=>at.clone().applyMatrix4(frame.sunVP[1])
  step(1)
  const start=map()
  step(1.1,vec(120,6,-90))
  assert.ok(map().distanceTo(start)<1e-9)
  step(1.2,vec(300,6,-90))
  const shifted=at.clone().add(vec(336,0,0)).applyMatrix4(frame.sunVP[1])
  assert.ok(map().distanceTo(start)>.1&&shifted.distanceTo(start)<1e-6,'moved by three times 112 m')
  // Everything near the player stays inside the map.
  const p=vec(300,6,-90).applyMatrix4(frame.sunVP[1])
  assert.ok(Math.max(Math.abs(p.x),Math.abs(p.y),Math.abs(p.z))<1)
})
test('The close-up holds what the player sees and matches the depth range of the city view',()=>{
  const {frame,shadows,step}=setup(),p=vec(4,3,-22)
  step(1)
  const near=p.clone().applyMatrix4(frame.sunVP[0]),city=p.clone().applyMatrix4(frame.sunVP[1])
  assert.ok(Math.abs(near.x)<1&&Math.abs(near.y)<1)
  assert.ok(Math.abs(near.z-city.z)<1e-9)
  assert.ok(Math.abs(shadows.texels[0]-76/shadows.near.width)<1e-12)
  assert.match(shadowGLSL,/NEAR_SPAN=vec2\(76\.0\),CITY_SPAN=vec2\(522\.0,446\.0\)/)
})
test('The strongest flash gets six depth views of its own, drawn from both sides',()=>{
  const {gl,shadows,scene,log,draw,step}=setup(),arena={revision:1,ruinRevision:1}
  step(1)
  const flash=new Float32Array([0,6,8,60]),run=()=>{log.length=0;return shadows.renderFlash(flash,arena,scene,draw)}
  assert.equal(shadows.renderFlash(undefined,arena,scene,draw),false)
  assert.equal(shadows.renderFlash(new Float32Array([0,6,8,4]),arena,scene,draw),false,'too weak')
  assert.equal(run(),true)
  assert.equal(log.length,6)
  assert.ok(log.every(d=>d.target==='flash'&&!d.enabled.has('CULL_FACE')))
  const side=shadows.flash.width/3
  assert.deepEqual(log.map(d=>d.view.slice(0,2).map(v=>v/side)),[[0,0],[1,0],[2,0],[0,1],[1,1],[2,1]])
  assert.ok(gl.enabled.has('CULL_FACE')&&!gl.enabled.has('POLYGON_OFFSET_FILL'))
  flash[3]=50
  assert.ok(run()&&!log.length,'a fading flash keeps its views')
  arena.revision++
  assert.ok(run()&&log.length===6,'a broken wall opens them again')
  flash[0]=3
  assert.ok(run()&&log.length===6,'so does a flash elsewhere')
  assert.deepEqual(gl.errors,[])
})
test('Comparing and plain samplers read the same maps',()=>{
  const {gl,ctx,shadows,step}=setup()
  step(1)
  const main='out vec4 c;void main(){c=vec4(texture(nearShadow,vec3(0.))+texture(cityShadow,vec3(0.))+texture(shoreShadow,vec3(0.))'+
    '+texture(flashDepth,vec3(0.))+texture(nearBlock,vec2(0.)).r+texture(cityBlock,vec2(0.)).r+shadowTexel.x);}'
  const p=ctx.screen('uniform sampler2DShadow nearShadow,cityShadow,shoreShadow,flashDepth;uniform sampler2D nearBlock,cityBlock;uniform vec4 shadowTexel;'+main,'probe').use()
  shadows.bind(p)
  gl.bindFramebuffer(gl.FRAMEBUFFER,null)
  ctx.quad()
  assert.deepEqual(gl.errors,[])
  assert.equal(gl.draws.at(-1).reads.filter(([,,s])=>s===shadows.compare).length,4)
})
