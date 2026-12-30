import {test} from 'node:test'
import assert from 'node:assert/strict'
import {jitterAt} from '../src/render/frame.js'
import {toneMap,toneGLSL,gradeFor,GRADES} from '../src/render/post-tone.js'
import {METERS,ADAPT,approach,exposureFor} from '../src/render/post-exposure.js'
import {looks} from '../src/game/looks.js'
import {Post} from '../src/render/post.js'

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
  for(const m of Object.values(METERS)){
    assert.ok(Math.abs(exposureFor(m.level,m)-m.exposure)<1e-9)
    assert.ok(exposureFor(m.level+.5,m)<m.exposure&&exposureFor(m.level-.5,m)>m.exposure)
    // A fireball across the whole view takes less than half a stop.
    const blinded=exposureFor(9,m)/m.exposure,dark=exposureFor(-20,m)/m.exposure
    assert.ok(blinded>.7&&blinded<1&&dark<2.1&&dark>1)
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
