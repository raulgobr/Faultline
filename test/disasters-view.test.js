import {test} from 'node:test'
import assert from 'node:assert/strict'
import {vec} from '../src/game/common.js'
import {disasterEffects} from '../src/game/effects-disasters.js'
import {Batch} from '../src/game/geometry.js'
import {smallArena,smallEffects,smallRenderer,smallView} from './helpers/scene.js'

const complaints=gl=>{const all=[...gl.errors,...gl.empty.map(name=>name+' has no texture')];gl.errors.length=gl.empty.length=0;return [...new Set(all)]}
const twisters=gl=>[...gl.live.Program].filter(p=>p.shaders.some(s=>s.source.includes('uniform vec4 form;')))
const shaking=()=>({sway:{power:.8,time:9,x:-4,z:-4,beats:new Float32Array(64).fill(2),perchX:0,perchZ:-1,perch:.5}})
const storm=(more={})=>({p:vec(0,0,-60),v:vec(0,0,13),lean:vec(20,0,5),r:16,time:12,power:1,wet:0,...more})

test('an earthquake sways the city and its shadows, and nothing is sent while there is none',()=>{
  const {gl,renderer}=smallRenderer(),arena=smallArena(),sent=[]
  for(const p of [renderer.geometry.surface,renderer.geometry.depth,renderer.geometry.rooms]){
    const set=p.set
    p.set=function(name,a,...rest){
      if(name==='quake')sent.push([this,a[0]])
      return set.call(this,name,a,...rest)
    }
  }
  renderer.render(arena,smallView(),smallEffects())
  assert.equal(sent.length,0,'a quiet city costs nothing')
  arena.disasters=shaking()
  arena.time+=1
  renderer.render(arena,smallView(),smallEffects())
  assert.deepEqual(complaints(gl),[])
  const {surface,depth,rooms}=renderer.geometry,moved=p=>sent.filter(([q,power])=>q===p&&Math.abs(power-.8)<1e-6).length
  assert.ok(moved(surface)&&moved(depth)&&moved(rooms),'walls, shadows and rooms')
  // What drives and falls comes last, and does not sway.
  assert.equal(sent.filter(([p])=>p===surface).at(-1)[1],0)
  sent.length=0
  arena.disasters={sway:null}
  arena.time+=1
  renderer.render(arena,smallView(),smallEffects())
  assert.ok(sent.length&&sent.every(([,power])=>power===0),'it comes to rest')
  sent.length=0
  renderer.render(arena,smallView(),smallEffects())
  assert.equal(sent.length,0)
})

test('the funnel is drawn in every quality, and its shader is made for the first one only',()=>{
  const {gl,renderer}=smallRenderer(),arena=smallArena()
  renderer.render(arena,smallView(),smallEffects())
  assert.equal(twisters(gl).length,0,'no shader while there is no tornado')
  const lists=()=>({...smallEffects(),funnel:storm()})
  for(const quality of ['high','medium','low']){
    renderer.render(arena,smallView({quality}),lists())
    renderer.render(arena,smallView({quality}),lists())
    assert.deepEqual(complaints(gl),[],quality)
  }
  assert.equal(twisters(gl).length,1)
  const drawn=()=>{gl.draws.length=0;renderer.render(arena,smallView(),lists());return gl.draws.filter(d=>d.program===twisters(gl)[0]).length}
  const behind=()=>{gl.draws.length=0;renderer.render(arena,smallView(),{...smallEffects(),funnel:storm({p:vec(0,0,700)})});return gl.draws.filter(d=>d.program===twisters(gl)[0]).length}
  if(gl.draws.some(d=>'program' in d)){
    assert.equal(drawn(),1)
    assert.equal(behind(),0,'one behind the camera is not drawn')
  }
  assert.ok(!gl.enabled.has('SCISSOR_TEST'))
})

test('the funnel is drawn alone too, without a single cloud of smoke',()=>{
  const {gl,renderer}=smallRenderer(),arena=smallArena()
  for(let i=0;i<3;i++)renderer.render(arena,smallView(),{alpha:new Batch(),glow:new Batch(),opaque:new Batch(),funnel:storm()})
  assert.deepEqual(complaints(gl),[])
  assert.equal(renderer.particles.clouds.filled,true)
  renderer.render(arena,smallView(),{alpha:new Batch(),glow:new Batch(),opaque:new Batch(),funnel:null})
  assert.equal(renderer.particles.clouds.filled,false)
})

test('boards whirl round the foot on the same side as the cars, and only while there is a tornado',()=>{
  const fx={opaque:new Batch(),quality:2,eye:vec(0,2,0),funnel:'old'},arena={disasters:{run:null}}
  disasterEffects.draw(fx,arena,{alpha:1})
  assert.equal(fx.funnel,null)
  assert.equal(fx.opaque.shapes.size,0)
  const s=storm({p:vec(0,0,-60)})
  arena.disasters.run={funnel:s}
  const places=()=>{
    fx.opaque=new Batch()
    disasterEffects.draw(fx,arena,{alpha:1})
    const list=fx.opaque.shapes.get('box')
    return Array.from({length:list.count},(_,i)=>[list.array[i*16],list.array[i*16+1],list.array[i*16+2]])
  }
  const before=places()
  assert.ok(before.length>60&&before.length<=150)
  assert.ok(fx.funnel&&fx.funnel.r===16)
  s.time+=1/60
  const after=places()
  let round=0
  before.forEach(([x,y,z],i)=>{
    const [x1,,z1]=after[i]
    if(Math.hypot(x1-x,z1-z)<2)round+=Math.sign((x*1)*(z1-z)-(z+60)*(x1-x))
  })
  assert.ok(round<-before.length*.8,'counterclockwise from above, like the bodies: '+round)
  for(const [x,y,z] of before)assert.ok(y>0&&y<70&&Math.hypot(x,z+60)<90)
})
