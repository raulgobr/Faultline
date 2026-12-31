import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Program,RenderContext,Target,screenVertex,FRAME_SLOT,LIGHT_SLOT} from '../src/render/gl.js'
import {frameBlock,lightBlock} from '../src/render/glsl.js'
import {FRAME_FLOATS} from '../src/render/frame.js'
import {fakeGL,alive} from './helpers/webgl.js'

const flat='out vec4 c;void main(){c=vec4(1.);}'
const reader=`uniform sampler2D first,second;uniform sampler2DShadow depth;uniform vec3 tint;uniform float unused;
out vec4 c;void main(){c=vec4(tint,1.)*texture(first,vec2(0.))*texture(second,vec2(0.))*texture(depth,vec3(0.));}`

test('A program finds its uniforms on first use, gives every sampler its own unit and ignores what the compiler removed',()=>{
  const gl=fakeGL(),ctx=new RenderContext(gl),p=ctx.screen(reader,'reader')
  assert.equal(gl.calls.getProgramParameter,undefined,'asking for the link status waits for the driver')
  p.use().set('tint',1,2,3).set('unused',5).set('missing',1).tex('missing',ctx.white)
  assert.deepEqual(p.id.values.get('tint'),[1,2,3])
  const units=['first','second','depth'].map(name=>p.id.values.get(name)[0])
  assert.deepEqual(units.slice().sort(),[0,1,2])
  assert.equal(gl.live.Shader.size,0,'shader objects are not kept after linking')
  p.set('tint',[4,5,6])
  assert.deepEqual(p.id.values.get('tint'),[4,5,6])
  assert.deepEqual(gl.errors,[])
})
test('A sampler object is bound with its texture and removed by the next plain texture on that unit',()=>{
  const gl=fakeGL(),ctx=new RenderContext(gl),p=ctx.screen(reader,'reader').use()
  const map=ctx.target({colors:[],depth:'depth24'}),compare=gl.createSampler()
  map.resize(8,8)
  gl.samplerParameteri(compare,gl.TEXTURE_COMPARE_MODE,gl.COMPARE_REF_TO_TEXTURE)
  gl.bindFramebuffer(gl.FRAMEBUFFER,null)
  p.set('tint',1,1,1).tex('first',ctx.white).tex('second',ctx.white).tex('depth',map.depth,gl.TEXTURE_2D,compare)
  ctx.quad()
  assert.deepEqual(gl.errors,[])
  const other=ctx.screen('uniform sampler2D a,b,d;out vec4 c;void main(){c=texture(a,vec2(0.))+texture(b,vec2(0.))+texture(d,vec2(0.));}','other')
  other.use().tex('a',ctx.white).tex('b',ctx.white).tex('d',ctx.white)
  ctx.quad()
  assert.deepEqual(gl.errors,[],'no comparison left behind')
})
test('Uniform blocks go to fixed slots and are uploaded whole',()=>{
  const gl=fakeGL(),ctx=new RenderContext(gl)
  const p=ctx.screen(frameBlock+lightBlock+'out vec4 c;void main(){c=vec4(eye,time)+lightPlace[0]*float(lightCount.x);}','blocks').use()
  assert.deepEqual(Object.fromEntries(p.id.blocks.map(b=>[b.name,b.slot])),{Frame:FRAME_SLOT,Lights:LIGHT_SLOT})
  ctx.quad()
  assert.equal(gl.errors.length,2,'nothing uploaded yet')
  gl.errors.length=0
  ctx.upload(ctx.frameBuffer,new Float32Array(FRAME_FLOATS))
  ctx.upload(ctx.lightBuffer,new Uint8Array(32*48+16))
  ctx.quad()
  assert.deepEqual(gl.errors,[])
})
test('A shader that does not link names the pass and the reason',()=>{
  const gl=fakeGL()
  gl.refuse=()=>'0:12: syntax error'
  const p=new Program(gl,screenVertex,flat,'glass')
  assert.throws(()=>p.use(),/glass: 0:12: syntax error/)
  // After a lost context the driver has no log. Say so instead of "null".
  gl.refuse=null
  const late=new Program(gl,screenVertex,flat,'late')
  gl.lost=true
  assert.throws(()=>late.use(),/context lost/i)
})
test('Targets reallocate only when the size changes and hand back everything they replace',()=>{
  const gl=fakeGL(),t=new Target(gl,{colors:['rgba16f','rg8'],depth:'depth24',label:'test'})
  assert.equal(t.resize(100.4,50),true)
  const [first]=t.textures,made=gl.calls.createTexture
  assert.equal(made,3)
  for(let i=0;i<5;i++)assert.equal(t.resize(100,50),false)
  assert.equal(gl.calls.createTexture,made)
  assert.ok(t.texture===first&&t.width===100&&t.height===50)
  for(const [w,h] of [[64,64],[128,32],[0,0],[100,50]]){
    assert.equal(t.resize(w,h),true)
    assert.deepEqual(alive(gl).Texture,3)
    assert.deepEqual(t.textures.map(a=>[a.width,a.height]),[[Math.max(1,w),Math.max(1,h)],[Math.max(1,w),Math.max(1,h)]])
  }
  assert.ok(!first.live)
  assert.deepEqual(gl.errors,[])
})
test('A target that was released allocates again at the same size',()=>{
  const gl=fakeGL(),t=new Target(gl,{depth:'depth24'})
  t.resize(32,16)
  t.release()
  assert.equal(alive(gl).Texture,0)
  assert.equal(t.resize(32,16),true)
  assert.ok(t.texture.live&&t.depth.live)
  t.bind()
  gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
  assert.deepEqual(gl.errors,[])
})
test('A shared depth texture belongs to its owner',()=>{
  const gl=fakeGL(),owner=new Target(gl,{depth:'depth24'})
  owner.resize(20,20)
  const guest=new Target(gl,{depth:owner.depth})
  guest.resize(20,20)
  guest.resize(10,10)
  guest.release()
  assert.ok(owner.depth.live)
  assert.deepEqual(alive(gl).Texture,2)
})
test('Mip levels and filters match the options',()=>{
  const gl=fakeGL(),t=new Target(gl,{colors:['rgba16f'],mips:true,wrap:'repeat'})
  t.resize(64,20)
  assert.equal(t.texture.levels,7)
  assert.equal(t.texture.parameters.TEXTURE_MIN_FILTER,'LINEAR_MIPMAP_LINEAR')
  assert.equal(t.texture.parameters.TEXTURE_WRAP_S,'REPEAT')
  const plain=new Target(gl,{filter:'nearest',depth:'depth24'})
  plain.resize(64,20)
  assert.equal(plain.texture.levels,1)
  assert.equal(plain.texture.parameters.TEXTURE_MIN_FILTER,'NEAREST')
  assert.equal(plain.depth.parameters.TEXTURE_MIN_FILTER,'NEAREST')
})
test('An unusable framebuffer is an error with a name when loading ends, unless the context is gone',()=>{
  const gl=fakeGL({limits:{MAX_TEXTURE_SIZE:2048}}),ctx=new RenderContext(gl),t=ctx.target({label:'too large'})
  ctx.target({label:'never used'})
  // The question would wait for every shader, so making the images is silent.
  t.resize(4096,16)
  assert.throws(()=>ctx.verify(),/too large: framebuffer/)
  gl.lost=true
  assert.doesNotThrow(()=>ctx.verify())
})
test('Without float render targets the context is refused, so the game can fall back to the canvas renderer',()=>{
  assert.throws(()=>new RenderContext(fakeGL({missing:['EXT_color_buffer_float']})),/Float render targets unavailable/)
  const ctx=new RenderContext(fakeGL({missing:['OES_texture_float_linear','EXT_texture_filter_anisotropic']}))
  assert.equal(ctx.floatLinear,false)
  assert.equal(ctx.anisotropy,null)
})
