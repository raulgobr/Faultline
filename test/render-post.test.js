import {test} from 'node:test'
import assert from 'node:assert/strict'
import {FrameState,jitterAt} from '../src/render/frame.js'
import {RenderContext} from '../src/render/gl.js'
import {toneMap,toneGLSL,gradeFor,GRADES} from '../src/render/post-tone.js'
import {METERS,ADAPT,approach,exposureFor,localGain} from '../src/render/post-exposure.js'
import {kernelGLSL} from '../src/render/post-temporal.js'
import {lighting,looks} from '../src/game/looks.js'
import {Post} from '../src/render/post.js'
import {alive,fakeGL} from './helpers/webgl.js'
import {smallView} from './helpers/scene.js'

const encode=v=>255*(v<=.0031308?v*12.92:1.055*v**(1/2.4)-.055)
const shown=(rgb,grade)=>toneMap(rgb,grade).map(encode)
const each=run=>{for(const [name,grade] of Object.entries(GRADES))run(grade,name)}

test('Camera jitter covers the pixel evenly and does not shift the picture',()=>{
  const points=Array.from({length:16},(_,i)=>jitterAt(i))
  for(const axis of [0,1]){
    const list=points.map(p=>p[axis])
    assert.ok(Math.abs(list.reduce((a,b)=>a+b)/16)<1e-12)
    assert.ok(Math.max(...list)<.56&&Math.min(...list)>-.56)
    // Every quarter of the pixel is visited in every four frames or so.
    for(let q=0;q<4;q++)assert.ok(list.filter(v=>v>=-.55+q*.275&&v< -.55+(q+1)*.275).length>=3)
  }
  assert.deepEqual(jitterAt(0),jitterAt(16))
  assert.equal(new Set(points.map(String)).size,16)
})
test('The tone curve only ever rises and leaves black black',()=>{
  each((grade,name)=>{
    let last=-1
    for(let stop=-11;stop<=7;stop+=.05){
      const grey=2**stop,c=toneMap([grey,grey,grey],grade),l=.2126*c[0]+.7152*c[1]+.0722*c[2]
      assert.ok(l>=last-1e-9,name+' falls at '+stop)
      assert.ok(c.every(v=>v>=0&&v<=1))
      last=l
    }
    assert.ok(shown([0,0,0],grade).every(v=>v<1.5))
    // The same for coloured light, where channels cross into each other.
    for(const tint of [[1,.4,.1],[.2,.5,1],[.7,.25,.17]]){
      let before=-1
      for(let stop=-9;stop<=6;stop+=.1){
        const c=toneMap(tint.map(v=>v*2**stop),grade),l=.2126*c[0]+.7152*c[1]+.0722*c[2]
        assert.ok(l>=before-2e-3,name+' '+tint+' falls at '+stop)
        before=l
      }
    }
  })
})
test('Whites are white, the sky stays blue, brick stays brick, fire turns hot',()=>{
  const e=METERS.day.exposure,lit=rgb=>shown(rgb.map(v=>v*e),GRADES.day)
  const wall=lit([4,4,4]),sky=lit([.45,.85,1.7]),brick=lit([.75,.25,.17]),fire=lit([40,14,3])
  assert.ok(Math.min(...wall)>228&&Math.max(...wall)-Math.min(...wall)<5)
  assert.ok(sky[2]-sky[0]>60&&sky[2]>sky[1]&&sky[1]>sky[0])
  assert.ok(brick[0]>1.5*brick[1]&&brick[1]>brick[2])
  assert.ok(fire[0]>250&&fire[1]>fire[2]&&fire[2]>150)
  // Neutral light stays neutral by day, warms at the top and cools at the
  // bottom in the evening, and loses a little colour in the rain.
  const [r,,b]=shown([.02,.02,.02],GRADES.gold),[R,,B]=shown([2,2,2],GRADES.gold)
  assert.ok(b>r&&R>B)
  const chroma=c=>Math.max(...c)-Math.min(...c)
  assert.ok(chroma(shown([.5,.2,.1],GRADES.rain))<chroma(shown([.5,.2,.1],GRADES.day)))
})
test('Each look has its own grade and light meter, and the shader text is complete',()=>{
  for(const {id} of looks){
    assert.equal(gradeFor({id}),GRADES[id])
    assert.ok(METERS[id])
  }
  assert.equal(gradeFor(undefined),GRADES.day)
  assert.ok(!/undefined|NaN|--|\+-/.test(toneGLSL))
})
test('Exposure follows the scene part of the way and stays inside the limits of the look',()=>{
  for(const [look,m] of Object.entries(METERS)){
    assert.ok(Math.abs(exposureFor(m.level,m)-m.exposure)<1e-9)
    assert.ok(exposureFor(m.level+.5,m)<m.exposure&&exposureFor(m.level-.5,m)>m.exposure)
    // Even a fireball across the whole view takes less than a stop. At night
    // it is the only strong light, and the eye closes by up to two.
    const blinded=exposureFor(9,m)/m.exposure,dark=exposureFor(-20,m)/m.exposure
    assert.ok(blinded>(look==='night'?.25:.5)&&blinded<1&&dark<2.4&&dark>1,look)
  }
  // Rain has the shortest way up, so it never brightens into a dull day.
  assert.ok(METERS.rain.darker<METERS.day.darker)
})
test('Nine tenths of a brightness change are absorbed in the stated time at any frame rate',()=>{
  for(const [seconds,fps] of [[ADAPT.bright,60],[ADAPT.bright,144],[ADAPT.dark,30],[ADAPT.dark,75]]){
    let left=1
    for(let i=0;i<Math.round(seconds*fps);i++)left*=1-approach(1/fps,seconds)
    assert.ok(Math.abs(left-.1)<.004)
  }
  assert.equal(approach(0,1),0)
})
test('Dark areas open up a little, order is kept and an edge does not glow',()=>{
  for(const m of Object.values(METERS)){
    assert.equal(localGain(0,0,m),1)
    let last=-99
    for(let stop=-9;stop<=5;stop+=.1){
      const gain=localGain(stop,stop,m),out=stop+Math.log2(gain)
      assert.ok(stop<0?gain>=1&&gain<2.2:gain<=1&&gain>.85)
      assert.ok(out>last,'brighter stays brighter')
      last=out
    }
    // A dark wall next to the sky is treated like the rest of the wall.
    assert.ok(Math.abs(Math.log2(localGain(-4,1,m)/localGain(-4,-4,m)))<.02)
    // On the way there the difference stays below a fifth of a stop.
    for(let around=-4;around<=2;around+=.1)assert.ok(Math.abs(Math.log2(localGain(-4,around,m)/localGain(-4,-4,m)))<.2)
  }
})
test('Reading the history between pixels keeps brightness, slopes and position',()=>{
  const tap=name=>new Function('f',kernelGLSL.match(new RegExp(`vec2 ${name}\\(vec2 f\\)\\{(.*?)\\}`))[1])
  const [a,b,c]=['tapA','tapB','tapC'].map(tap)
  for(let f=0;f<=1.0001;f+=.05){
    const w=[a(f),b(f),c(f),c(1-f),b(1-f),a(1-f)],moment=n=>w.reduce((sum,v,i)=>sum+v*(i-2)**n,0)
    assert.ok(Math.abs(moment(0)-1)<1e-3,'sum at '+f)
    assert.ok(Math.abs(moment(1)-f)<2e-3,'position at '+f)
    assert.ok(Math.abs(moment(2)-f*f)<.02,'curve at '+f)
  }
  assert.ok(a(0)===0&&b(0)===0&&c(0)===1&&Math.abs(c(1))<1e-9)
})

// Runs the whole chain on a context that checks every call but draws nothing.
function stage(width=320,height=180){
  const gl=fakeGL({width,height}),ctx=new RenderContext(gl),post=new Post(ctx),frame=new FrameState()
  const scene=ctx.target({colors:['rgba16f']}),buffers=ctx.target({colors:['rgba16f'],depth:'depth24'})
  const arena={time:1}
  const draw=(view={},size=[width,height])=>{
    [gl.drawingBufferWidth,gl.drawingBufferHeight]=size
    scene.resize(...size);buffers.resize(...size)
    arena.time+=1/60
    const v=smallView(view)
    frame.begin(arena,v,lighting(v.look),...size,post.temporal)
    ctx.upload(ctx.frameBuffer,frame.pack())
    gl.enable(gl.DEPTH_TEST);gl.depthMask(true);gl.disable(gl.BLEND)
    gl.draws.length=0
    post.resize(...size,frame.quality)
    post.render(frame,{depth:buffers.depth,normal:buffers.texture},scene.texture)
    return gl.draws
  }
  const fresh=()=>gl.draws.find(d=>d.values.has('fresh')).values.get('fresh')[0]
  return {gl,post,draw,fresh}
}
test('Every quality and size draws without errors, ends on the whole canvas and leaves depth as it was',()=>{
  const {gl,post,draw}=stage()
  for(const quality of ['high','low','medium'])for(const size of [[320,180],[333,187],[40,30]])for(let i=0;i<3;i++){
    const draws=draw({quality,look:['day','gold','rain'][i]},size),last=draws.at(-1)
    assert.deepEqual(gl.errors,[],quality+' '+size)
    assert.ok(last.target===null&&draws.filter(d=>d.target===null).length===1)
    assert.deepEqual(last.view.slice(),[0,0,...size])
    assert.ok(draws.every(d=>!d.enabled.has('DEPTH_TEST')&&!d.depthWrites))
    assert.ok(gl.isEnabled(gl.DEPTH_TEST)&&gl.depthWrites&&!gl.isEnabled(gl.BLEND))
    assert.ok(post.history.live&&post.history.width===size[0]&&post.history.height===size[1])
    assert.ok(post.exposure.width===1&&post.exposure.height===1)
  }
})
test('History starts over after a cut, a reset and a new size or quality, and only then',()=>{
  const {post,draw,fresh}=stage()
  const now=(...a)=>{draw(...a);return fresh()}
  assert.equal(now(),1)
  assert.equal(now(),0)
  assert.equal(now({resetMotion:true}),1)
  assert.equal(now(),0)
  post.reset()
  assert.equal(now(),1)
  assert.equal(now(),0)
  assert.equal(now({},[300,170]),1)
  assert.equal(now({},[300,170]),0)
  assert.equal(now({quality:'medium'},[300,170]),1)
  assert.equal(now({quality:'medium'},[300,170]),0)
})
test('Changing size and quality back and forth keeps the number of textures',()=>{
  const {gl,draw}=stage()
  const lap=()=>{for(const quality of ['low','medium','high'])for(const size of [[200,100],[320,180]])draw({quality},size)}
  lap()
  const before=alive(gl)
  for(let i=0;i<3;i++)lap()
  assert.deepEqual(alive(gl),before)
})
