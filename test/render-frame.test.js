import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Matrix4,PerspectiveCamera,Vector3} from 'three'
import {FrameState,FRAME_FLOATS,jitterAt} from '../src/render/frame.js'
import {frameBlock,lightBlock} from '../src/render/glsl.js'
import {RenderContext} from '../src/render/gl.js'
import {Lights} from '../src/render/lights.js'
import {Effects} from '../src/game/effects.js'
import {lighting} from '../src/game/looks.js'
import {ID,rot,vec} from '../src/game/common.js'
import {fakeGL,floats} from './helpers/webgl.js'
import {declarations,std140} from './helpers/glsl.js'

const block=(text,name)=>{const list=declarations(text);return std140(list.find(d=>d.kind==='block'&&d.name===name).fields,list)}
const look=lighting('gold')
const view=(more={})=>({eye:vec(0,2,0),q:ID.clone(),fov:70,quality:'high',...more})
const near=(a,b,e=1e-5)=>a.length===b.length&&a.every((v,i)=>Math.abs(v-b[i])<e)

test('Every member of the Frame block sits where the packed data puts it',()=>{
  const f=new FrameState(),{offsets,size}=block(frameBlock,'Frame')
  f.sun.set(.6,.8,0)
  f.sunColor=[3,2,1]
  f.sunOn=.9
  const weather={flash:.35},power={cells:new Uint8Array(4096).fill(1),revision:1}
  power.cells.fill(0,0,1024)
  for(const z of [5,4])f.begin({time:5},view({eye:vec(1,2,z),q:rot(.2,.4,0),slow:true}),look,640,360)
  f.begin({time:5.05,weather,power},view({eye:vec(1.5,2,3),q:rot(.2,.5,0),slow:true,mask:.7}),look,640,360)
  f.sunVP.forEach((m,i)=>m.makeTranslation(i+1,i+2,i+3))
  const data=f.pack(),tangent=Math.tan(35*Math.PI/180),v=p=>[p.x,p.y,p.z]
  const expected={viewProj:f.viewProj.elements,invViewProj:f.invViewProj.elements,cleanViewProj:f.cleanViewProj.elements,
    prevViewProj:f.prevViewProj.elements,view:f.view.elements,proj:f.proj.elements,invDevice:f.invDevice.elements,
    sunVP:f.sunVP.flatMap(m=>m.elements),eye:v(f.eye),time:[5.05],sun:v(f.sun),sunOn:[.9],sunColor:[3,2,1],visor:[.7],
    screen:[640,360,1/640,1/360],jitter:f.jitter,climate:look.climate,rightDir:v(f.right),tanX:[tangent*640/360],
    upDir:v(f.up),tanY:[tangent],quality:[2],slow:[1],frameIndex:[3],cameraCut:[0],hour:[0,0,.35,.75]}
  // The blocks with power are bits, not numbers: see test/night-power.test.js.
  assert.equal(offsets.powerBits.offset,f.power.words.byteOffset)
  assert.equal(offsets.powerBits.size,f.power.words.byteLength)
  delete offsets.powerBits
  assert.deepEqual(Object.keys(offsets).sort(),Object.keys(expected).sort(),'a member without data, or data without a member')
  for(const [name,values] of Object.entries(expected)){
    const {offset,size}=offsets[name]
    assert.equal(values.length*4,size,name)
    assert.ok(near([...data.subarray(offset/4,offset/4+values.length)],[...values],1e-4),name)
  }
  assert.equal(size,FRAME_FLOATS*4)
  assert.equal(data.byteLength,size)
  assert.equal(new Set(Object.values(expected).map(String)).size,Object.keys(expected).length,'equal values would prove nothing')
})
test('Every member of the Lights block matches the arrays that fill it',()=>{
  const lights=new Lights(new RenderContext(fakeGL())),{offsets,size}=block(lightBlock,'Lights')
  assert.equal(size,lights.buffer.byteLength)
  assert.deepEqual([offsets.lightPlace.offset,offsets.lightPower.offset,offsets.lightCount.offset],
    [lights.place.byteOffset,lights.power.byteOffset,lights.info.byteOffset])
  assert.equal(offsets.lightPlace.count,32)
})
test('The sway of the hand-held device leads to its place in the last picture',()=>{
  const f=new FrameState(),lens=new PerspectiveCamera(57,640/360,.01,8),part=vec(.04,.02,-.1)
  lens.updateProjectionMatrix()
  const poses=[{p:vec(.3,-.3,-.6),q:rot(.1,.2,0)},{p:vec(.31,-.296,-.58),q:rot(.12,.19,.01)}]
  const seen=(pose,matrix)=>part.clone().applyQuaternion(pose.q).add(pose.p).applyMatrix4(matrix)
  const next=pose=>{f.begin({time:0},view(),look,640,360);f.hold(pose)}
  const error=(now,before)=>{
    const found=seen(now,f.deviceProj).applyMatrix4(f.deviceBack),was=seen(before,lens.projectionMatrix)
    return Math.hypot(found.x-was.x,found.y-was.y)*320
  }
  next(poses[0])
  assert.ok(error(poses[0],poses[0])<1e-3,'nothing is known about the frame before')
  next(poses[1])
  assert.ok(error(poses[1],poses[0])<1e-3)
  assert.ok(error(poses[1],poses[1])>5,'the two pictures differ by several pixels')
  next(null)
  next(poses[0])
  assert.ok(error(poses[0],poses[0])<1e-3,'whoever was put away starts at rest')
})
test('Camera offsets average to nothing and shift the whole picture by the stated amount',()=>{
  for(const axis of [0,1])assert.ok(Math.abs(Array.from({length:16},(_,i)=>jitterAt(i)[axis]).reduce((a,b)=>a+b))<1e-12)
  const f=new FrameState()
  for(let i=0;i<5;i++){
    const last=f.jitter.slice(0,2)
    f.begin({time:i},view(),look,800,450)
    assert.deepEqual(f.jitter.slice(2),last,'the shader also needs the previous offset')
    for(const p of [vec(1,3,-9),vec(-40,20,-90)]){
      const clean=p.clone().applyMatrix4(f.cleanViewProj),drawn=p.clone().applyMatrix4(f.viewProj)
      assert.ok(near([drawn.x-clean.x,drawn.y-clean.y],f.jitter.slice(0,2),1e-7))
      assert.ok(p.distanceTo(drawn.applyMatrix4(f.invViewProj))<1e-2)
    }
  }
  assert.ok(f.jitter.some(Boolean))
  // No temporal filter, no offset.
  for(const [quality,temporal] of [['low',true],['high',false]]){
    f.begin({time:9},view({quality}),look,800,450,temporal)
    assert.deepEqual(f.jitter.slice(0,2).map(Math.abs),[0,0])
  }
})
test('The last camera is remembered, and forgotten on a cut',()=>{
  const f=new FrameState(),step=(more,time)=>{
    const before=f.cleanViewProj.clone()
    f.begin({time},view(more),look,640,360)
    return before
  }
  const same=(a,b)=>near(a.elements,b.elements,1e-9)
  step({},0)
  assert.ok(f.cut&&same(f.prevViewProj,f.cleanViewProj),'first frame')
  let before=step({eye:vec(0,2,-1)},.02)
  assert.ok(!f.cut&&same(f.prevViewProj,before)&&f.lastEye.z===0&&f.eye.z===-1)
  before=step({eye:vec(0,2,-19)},.04)
  assert.ok(!f.cut&&same(f.prevViewProj,before),'18 m in a frame is fast flight')
  step({eye:vec(60,2,-19)},.06)
  assert.ok(f.cut&&same(f.prevViewProj,f.cleanViewProj),'a teleport')
  step({eye:vec(60,2,-19)},.08)
  assert.ok(!f.cut)
  step({eye:vec(60,2,-19),resetMotion:true},.1)
  assert.ok(f.cut&&same(f.prevViewProj,f.cleanViewProj)&&f.pack()[195]===1)
  f.index=0
  step({},.12)
  assert.ok(f.cut,'a new city')
})
test('Frame time follows the simulation clock and survives a restart, a pause and a stall',()=>{
  const f=new FrameState(),at=t=>{f.begin({time:t},view(),look,64,64);return f.dt}
  at(100)
  assert.ok(Math.abs(at(100.02)-.02)<1e-9)
  assert.equal(at(100.02),0)
  assert.equal(at(108),.1)
  assert.equal(at(0),0)
})
test('The hand-held device keeps the offset of the frame, so its edges are filtered too',()=>{
  const f=new FrameState()
  f.begin({time:0},view(),look,640,360)
  f.begin({time:.1},view(),look,640,360)
  const p=vec(.1,-.1,-.6),shifted=p.clone().applyMatrix4(f.deviceProj)
  const plain=p.clone().applyMatrix4(f.deviceCamera.projectionMatrix)
  assert.ok(near([shifted.x-plain.x,shifted.y-plain.y],f.jitter.slice(0,2),1e-7))
  assert.ok(new Matrix4().multiplyMatrices(f.deviceProj,f.invDevice).elements.every((v,i)=>Math.abs(v-(i%5?0:1))<1e-3))
})

function gather(fx,arena={time:0},shadowed=false){
  const gl=fakeGL(),lights=new Lights(new RenderContext(gl))
  lights.gather(fx,arena,shadowed)
  const sent=floats(lights.ctx.lightBuffer),info=new Int32Array(sent.buffer,sent.byteOffset+1024,4)
  return {lights,count:info[0],shadow:info[1],place:i=>[...sent.subarray(i*4,i*4+4)],power:i=>[...sent.subarray(128+i*4,132+i*4)]}
}
const row=(x,r=10,...rest)=>[x,1,2,r,...(rest.length?rest:[3,4,5,0])]

test('Flashes of the game rules become lights: orange when positive, violet when negative',()=>{
  const g=gather({flashes:new Float32Array([1,2,3,40, 4,5,6,-12, 0,0,0,0, 7,8,9,1])})
  assert.equal(g.count,3)
  assert.deepEqual(g.place(0).slice(0,3),[1,2,3])
  assert.ok(g.power(0)[0]>g.power(0)[2]&&g.power(1)[2]>g.power(1)[0])
  assert.ok(g.place(0)[3]>g.place(2)[3],'a stronger flash reaches further')
})
test('The effects of the running game reach the light block',()=>{
  const fx=new Effects(),arena={projectiles:[],wells:[],response:{units:[],shots:[]},physics:{ray:()=>null},time:0}
  fx.emit('blast',vec(0,6,-20),9,vec(0,2,0))
  fx.step(1/60,{...arena,falling:[],objects:[]})
  const built=fx.build(arena,view({aspect:1.6}),{weapon:0})
  assert.ok(built.flashes[3]>5)
  const g=gather(built)
  assert.ok(g.count>0,'an explosion lights the street')
  assert.ok(new Vector3(...g.place(0)).distanceTo(vec(built.flashes[0],built.flashes[1],built.flashes[2]))<1e-3)
})
test('A ready list ends at the first empty light and never exceeds the block',()=>{
  const g=gather({lights:new Float32Array([...row(1),...row(2),...row(3,0),...row(4)])})
  assert.equal(g.count,2)
  assert.deepEqual(g.place(1),[2,1,2,10])
  assert.deepEqual(g.power(1).slice(0,3),[3,4,5])
  const many=gather({lights:new Float32Array(Array.from({length:50},(_,i)=>row(i+1)).flat())},{time:0,response:{units:[
    {hp:1,kind:'patrol',p:vec(),s:vec(1,1,1)}]}})
  assert.equal(many.count,32)
  assert.equal(many.place(31)[0],32)
  assert.equal(gather({}).count,0)
})
test('The shadow map around the strongest flash is only used for the light it was drawn for',()=>{
  const flashes=new Float32Array(16)
  flashes.set([2,1,2,60])
  assert.deepEqual([gather({flashes},{time:0},true).shadow,gather({flashes},{time:0},false).shadow],[1,0])
  // The effects sort by visible strength, so another light may come first.
  const lights=new Float32Array([...row(1),...row(2),...row(3),...row(0,0)])
  const g=gather({flashes,lights},{time:0},true)
  assert.ok(g.shadow===1&&g.place(0)[0]===2,'the light with the shadow map moves to the front')
  assert.deepEqual([g.place(1)[0],g.place(2)[0],g.count],[1,3,3])
  flashes[0]=77
  assert.equal(gather({flashes,lights},{time:0},true).shadow,0,'that flash is not in the list')
})
test('Beacons blink red and blue on patrol cars and go out with the car',()=>{
  const unit=(kind,hp=1)=>({kind,hp,p:vec(5,1,5),s:vec(2,2,5)})
  const seen=new Set()
  for(let i=0;i<10;i++){
    const g=gather({},{time:(i+.5)/15,response:{units:[unit('patrol'),unit('tank'),unit('patrol',0)]}})
    assert.ok(g.count<=1)
    if(g.count)seen.add(g.power(0)[0]>g.power(0)[2]?'red':'blue')
  }
  assert.deepEqual([...seen].sort(),['blue','red'])
})
