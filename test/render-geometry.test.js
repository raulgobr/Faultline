import {test} from 'node:test'
import assert from 'node:assert/strict'
import {RenderContext} from '../src/render/gl.js'
import {FrameState} from '../src/render/frame.js'
import {GeometryPass,boatsIn} from '../src/render/geometry-pass.js'
import {GroundPass} from '../src/render/ground-pass.js'
import {Shadows} from '../src/render/shadows.js'
import {createTextures} from '../src/render/textures.js'
import {Batch} from '../src/game/geometry.js'
import {ResidentBatch} from '../src/game/resident-batch.js'
import {GroundLight} from '../src/game/ground-light.js'
import {CORNER} from '../src/game/model-file.js'
import {lighting} from '../src/game/looks.js'
import {ID,MAT,vec} from '../src/game/common.js'
import {fakeGL,floats,alive} from './helpers/webgl.js'
import {emptyArena,images} from './helpers/scene.js'

const none={shapes:new Map()}
function setup(quality='high'){
  const gl=fakeGL(),ctx=new RenderContext(gl),pass=new GeometryPass(ctx,createTextures(ctx,images())),frame=new FrameState()
  for(const _ of pass.fill());
  frame.begin(emptyArena(),{eye:vec(0,2,0),q:ID,fov:70,quality},lighting(),320,180)
  ctx.upload(ctx.frameBuffer,frame.pack())
  pass.resize(320,180)
  gl.enable(gl.DEPTH_TEST);gl.enable(gl.CULL_FACE)
  const map=ctx.target({colors:[],depth:'depth24'})
  map.resize(64,64)
  return {gl,ctx,pass,frame,draw:batch=>{map.bind();pass.drawDepth(batch,frame.viewProj)}}
}
const boxes=(n,x=0)=>{const b=new Batch();for(let i=0;i<n;i++)b.add('box',vec(x+i,0,0),vec(1,1,1));return b}
const list=b=>b.shapes.get('box')
const sent=(pass,b)=>floats(pass.lists.get(list(b)).buffer)
const matches=(pass,b)=>{const l=list(b),d=sent(pass,b);return l.array.subarray(0,l.count*16).every((v,i)=>d[i]===v)}

test('New lists are uploaded whole, clean ones not at all, changed ones again',()=>{
  const {gl,pass,draw}=setup(),b=boxes(3)
  draw(b)
  assert.ok(matches(pass,b)&&!list(b).dirty)
  const {sent:before,errors}=gl
  draw(b)
  assert.equal(gl.sent,before)
  list(b).array[16]=77
  list(b).dirty=true
  draw(b)
  assert.ok(matches(pass,b)&&gl.sent===before+3*64)
  assert.deepEqual(errors,[])
})
test('A list with a named range sends only that range',()=>{
  const {gl,pass,draw}=setup(),b=boxes(40),l=list(b)
  draw(b)
  const before=gl.sent
  for(const i of [7,8,9])l.array[i*16]=100+i
  Object.assign(l,{dirty:true,dirtyFrom:7,dirtyTo:10})
  draw(b)
  assert.equal(gl.sent-before,3*64)
  assert.ok(matches(pass,b)&&!l.dirty)
  assert.deepEqual([l.dirtyFrom,l.dirtyTo],[-1,-1],'the next change starts a new range')
  // Without a range the producer does not know, so everything goes.
  l.array[0]=5
  l.dirty=true
  draw(b)
  assert.ok(matches(pass,b)&&gl.sent-before===43*64)
  assert.deepEqual(gl.errors,[])
})
test('A growing list keeps its old rows, whatever range it names',()=>{
  const {gl,pass,draw}=setup(),b=boxes(10),l=list(b)
  draw(b)
  // Grows past the buffer, and past the 64 rows of the first array.
  for(const n of [11,64,65,300]){
    const from=l.count
    while(l.count<n)b.add('box',vec(l.count,n,0),vec(1,1,1))
    Object.assign(l,{dirtyFrom:from,dirtyTo:n})
    draw(b)
    assert.ok(matches(pass,b),n+' rows')
  }
  assert.deepEqual(gl.errors,[])
})
test('Rows that come back after a list shrank are sent again',()=>{
  const {gl,pass,draw}=setup(),b=boxes(20),l=list(b)
  draw(b)
  // Shrinks: the changed range may lie behind the new end.
  l.count=5
  Object.assign(l,{dirty:true,dirtyFrom:8,dirtyTo:20})
  draw(b)
  assert.ok(matches(pass,b))
  assert.deepEqual(gl.errors,[],'an empty range must not reach the driver, which reads zero as everything')
  l.count=5
  Object.assign(l,{dirty:true,dirtyFrom:5,dirtyTo:5})
  draw(b)
  l.count=0
  l.dirty=true
  draw(b)
  assert.ok(l.dirty,'nothing was sent, so the list stays marked')
  for(let i=0;i<20;i++)b.add('box',vec(-i,3,0),vec(1,1,1))
  Object.assign(l,{dirtyFrom:0,dirtyTo:20})
  draw(b)
  assert.ok(matches(pass,b))
  assert.deepEqual(gl.errors,[])
})
test('Two shapes and two batches never share a buffer, and releasing a run frees them all',()=>{
  const {gl,pass,draw}=setup(),a=boxes(4),b=boxes(4,50),held=()=>[alive(gl).Buffer,alive(gl).VertexArray],start=held()
  a.add('rod',vec(),vec(1,1,1))
  draw(a);draw(b);draw(a)
  assert.ok(matches(pass,a)&&matches(pass,b))
  assert.deepEqual(held(),start.map(n=>n+3))
  pass.release()
  assert.deepEqual(held(),start)
  // The same lists may live on, as the casters around a flash do.
  draw(a)
  assert.ok(matches(pass,a))
  assert.deepEqual(gl.errors,[])
})
test('Leaves are drawn from both sides and everything after them is culled again',()=>{
  const {gl,draw}=setup(),b=new Batch()
  b.add('leaf',vec(),vec(1,1,1),ID,0xffffff,MAT.TREE)
  b.add('box',vec(),vec(1,1,1))
  draw(b)
  assert.deepEqual(gl.draws.map(d=>d.enabled.has('CULL_FACE')),[false,true])
})
test('Colour and depth passes place every part with the same vertex stage',()=>{
  const {pass}=setup()
  const [colour,depth,rooms]=[pass.surface,pass.depth,pass.rooms].map(p=>p.id.shaders[0].source)
  assert.ok(colour===depth&&colour===rooms)
})
test('The surface pass clears its targets, marks movers and draws the device last through its own lens',()=>{
  const {gl,pass,frame}=setup(),scene={visible:()=>false,world:boxes(2),terrain:boxes(3),moving:boxes(4),far:[{visible:true,batch:boxes(9)},{visible:false,batch:boxes(1)}]}
  const terrain={active:true,surface:boxes(5),stones:boxes(6)},weapon=boxes(8)
  // The shore line is baked once, on the first frame of a city.
  pass.render(frame,scene,terrain,{},null,pass.ctx.black,pass.ctx.black)
  gl.draws.length=gl.clears.length=0
  pass.renderRooms(frame,none)
  pass.render(frame,scene,terrain,{opaque:boxes(7)},weapon,pass.ctx.black,pass.ctx.black)
  assert.deepEqual(gl.draws.map(d=>d.instances),[2,3,5,6,9,4,7,8])
  const flag=name=>gl.draws.map(d=>d.values.get(name)?.[0])
  assert.deepEqual(flag('mover'),[0,0,0,0,0,1,1,1])
  assert.deepEqual(flag('device'),[0,0,0,0,0,0,0,1])
  const lens=d=>d.values.get('pass').every((v,i)=>v===Math.fround(frame.deviceProj.elements[i])||v===frame.deviceProj.elements[i])
  assert.ok(lens(gl.draws[7])&&!lens(gl.draws[6]))
  assert.ok(gl.clears.length===2&&gl.clears.every(c=>c.color&&c.depth))
  assert.deepEqual(gl.errors,[])
  assert.deepEqual([...gl.enabled].sort(),['CULL_FACE','DEPTH_TEST'])
})
test('Excavated ground is cut out of the terrain and nothing else',()=>{
  const {gl,pass,frame}=setup(),scene={visible:()=>false,world:boxes(2),terrain:boxes(3),moving:none,far:[]}
  pass.render(frame,scene,{},{},null,pass.ctx.black,pass.ctx.black)
  for(const active of [false,true]){
    gl.draws.length=0
    pass.render(frame,scene,{active,surface:boxes(5),stones:boxes(6)},{},null,pass.ctx.black,pass.ctx.black)
    assert.deepEqual(gl.draws.map(d=>d.values.get('excavation')[0]),active?[0,1,0,0]:[0,0])
  }
})

test('A list that grows by ranges stops sending its old rows',()=>{
  const {gl,pass,draw}=setup(),b=boxes(60),l=list(b)
  draw(b)
  const add=()=>{
    b.add('box',vec(l.count,9,0),vec(1,1,1))
    Object.assign(l,{dirtyFrom:l.count-1,dirtyTo:l.count})
    const before=gl.sent
    draw(b)
    assert.ok(matches(pass,b))
    return gl.sent-before
  }
  const first=add(),rest=Array.from({length:3},add)
  assert.ok(first>=61*64)
  assert.deepEqual(rest,[64,64,64])
  assert.deepEqual(gl.errors,[])
})

test('Contact shade and light pools blend over the lit image, read scene depth and leave the state clean',()=>{
  const {gl,ctx,pass,frame}=setup(),ground=new GroundPass(ctx,pass),target=ctx.target(),shadows=new Shadows(ctx)
  target.resize(320,180)
  shadows.resize(2)
  const light=new GroundLight()
  light.begin(2)
  light.prop({kind:'cab',vehicle:true,p:vec(3,.8,3),q:ID,s:vec(2,1.6,4.5),damage:0},4)
  assert.ok(light.shade.shapes.get('billboard').count&&light.spill.shapes.get('billboard').count)
  gl.draws.length=0
  ground.render(frame,pass.buffers,target,light,shadows)
  assert.deepEqual(gl.draws.map(d=>d.values.get('spill')[0]),[0,1])
  // Depth is a texture here: stamps fade where the ground below them is gone.
  for(const d of gl.draws){
    assert.ok(d.target===target.fbo&&d.enabled.has('BLEND')&&!d.enabled.has('DEPTH_TEST'))
    assert.ok(d.reads.find(([u])=>u.name==='gDepthMap')[1]===pass.target.depth)
  }
  assert.deepEqual([...gl.enabled].sort(),['CULL_FACE','DEPTH_TEST'])
  assert.deepEqual(gl.errors,[])
})
test('Baked shapes are drawn with two or with four bytes per index',()=>{
  for(const List of [Uint16Array,Uint32Array]){
    const {gl,pass,draw}=setup(),b=new Batch()
    // Seven corners and one to spare, as this card takes every attribute for floats.
    pass.addModels({corners:new Uint8Array(8*CORNER),indices:List.from([0,1,2, 0,1,2,2,1,3]),
      shapes:[{name:'first',at:0,count:3,first:0,length:3,range:1},{name:'second',at:3,count:4,first:3,length:6,range:1}]})
    for(const name of ['second','first'])b.add(name,vec(),vec(1,1,1))
    draw(b)
    assert.deepEqual(gl.errors,[])
    if(List===Uint32Array)continue
    pass.shapes.second.short=false
    draw(b)
    assert.ok(gl.errors.length,'the wrong width would be noticed')
  }
})
test('A list whose rows all lie beside the picture is not drawn, and comes back with them',()=>{
  const {gl,pass,frame}=setup(),view=frame.viewProj.elements,b=new Batch()
  const calls=()=>{const before=gl.draws.length;pass.depth.use();pass.draw(b,view);return gl.draws.length-before}
  // The camera stands at the origin and looks along -z.
  b.add('box',vec(0,2,-20),vec(1,1,1));b.add('drum',vec(0,2,60),vec(1,1,1));b.add('rod',vec(200,2,-20),vec(1,1,1))
  assert.equal(calls(),1,'what stands behind or beside is left out')
  const rod=b.shapes.get('rod')
  assert.ok(!rod.dirty,'but it is on the card')
  rod.array[0]=5
  rod.dirty=true
  assert.equal(calls(),2)
  // Long things reach into the picture, spare rows do not stand anywhere.
  b.shapes.get('drum').array.set([300],6)
  b.shapes.get('drum').dirty=true
  assert.equal(calls(),3)
  b.add('ball',vec(0,2,-20),vec(0,0,0));b.add('ball',vec(0,2,60),vec(1,1,1))
  assert.equal(calls(),3)
  // Boats sail in the vertex stage: their row is not where they are.
  b.add('cone',vec(0,0,500),vec(1,1,1),ID,0xffffff,5,0,-1200)
  assert.equal(calls(),4)
  const before=gl.draws.length
  pass.draw(b)
  assert.equal(gl.draws.length-before,5,'without a view everything is drawn')
})
test('A list of boats is drawn while one of them is in the picture',()=>{
  const {gl,pass,frame}=setup(),view=frame.viewProj.elements,b=new Batch()
  let afloat
  const calls=()=>{const before=gl.draws.length;pass.depth.use();pass.draw(b,view,afloat);return gl.draws.length-before}
  const boat=(shape,i)=>b.add(shape,vec(0,0,0),vec(1,1,1),ID,0xffffff,5,0,-1000-i)
  boat('box',0);boat('box',1);boat('drum',2)
  assert.equal(calls(),2,'nobody has said yet where they are')
  // Number 1 lies ahead, 2 behind the camera, and 0 is left to the processor.
  const fleet={places:Float32Array.of(0,-60,0,0, 5,-60,0,0, 0,90,0,0),turns:Float32Array.of(0,0,0,0, 0,0,0,1, 0,0,0,1),heights:new Float32Array(3)}
  const boats=[{radius:20},{radius:20},{radius:20}]
  afloat=boatsIn(view,fleet,boats)
  assert.equal(afloat,2)
  assert.equal(calls(),1,'only the shape of number 1')
  fleet.places[9]=-90
  afloat=boatsIn(view,fleet,boats)
  assert.equal(calls(),2)
  boats[2].radius=20
  fleet.places[8]=400
  afloat=boatsIn(view,fleet,boats)
  assert.equal(calls(),1)
  boats[2].radius=600
  afloat=boatsIn(view,fleet,boats)
  assert.equal(calls(),2,'a long tow reaches into the picture')
})
test('A shadow map leaves out what stands beside it',()=>{
  const {gl,pass,frame}=setup(),b=new Batch(),map=frame.viewProj
  const calls=(batch,still)=>{const before=gl.draws.length;pass.drawDepth(batch,map,still);return gl.draws.length-before}
  b.add('box',vec(0,2,90),vec(1,1,1))
  assert.equal(calls(b,true),0,'behind the camera that stands in for the light')
  assert.equal(calls(b),1,'nobody said that it stands still')
  b.add('box',vec(0,2,-30),vec(1,1,1))
  b.shapes.get('box').dirty=true
  assert.equal(calls(b,true),1)
})
test('A list that the player left behind holds spare rows only and costs no call',()=>{
  const {gl,pass,frame}=setup(),view=frame.viewProj.elements,city=new ResidentBatch(),here={},there={}
  const calls=()=>{const before=gl.draws.length;pass.depth.use();pass.draw(city,view);return gl.draws.length-before}
  const parts=(n,z)=>{const b=new Batch();for(let i=0;i<n;i++)b.add('box',vec(i%9-4,2,z),vec(1,1,1));return b}
  city.put(here,parts(3,-20))
  assert.equal(calls(),1)
  city.put(here)
  assert.ok(city.shapes.get('box').count>0,'the spare rows stay in the list')
  assert.equal(calls(),0)
  city.put(there,parts(2,-40))
  assert.equal(calls(),1)
  // The place of a short list follows its rows, it does not add up.
  city.put(there,parts(2,60))
  assert.equal(calls(),0,'behind the camera')
  // A long one may only grow, so that a change stays cheap.
  city.put(here,parts(400,-20))
  assert.equal(calls(),1)
  city.put(here,parts(400,60))
  assert.equal(calls(),1)
})
