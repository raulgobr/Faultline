import {test} from 'node:test'
import assert from 'node:assert/strict'
import {vec,rot} from '../src/game/common.js'
import {FrameBudget} from '../src/game/performance.js'
import {CollapseMotion,displayed} from '../src/game/motion.js'
import {Arena} from '../src/game/arena.js'
import {Physics} from '../src/game/physics.js'

test('R022 resolution remains intact under high simulation cost',()=>{
  const b=new FrameBudget()
  for(let i=0;i<140;i++){
    b.record(29,3)
    b.sample(1/28)
    assert.equal(b.settings('auto').scale,1)
  }
  assert.equal(b.fps,28)
  assert.equal(b.settings('auto').detail,0)
  for(let i=0;i<120;i++){
    b.record(2,3)
    b.sample(1/28)
    b.settings('auto')
  }
  assert.ok(b.settings('auto').scale<1)
})
test('R022 sustained rendering pressure and recovery change just one setting per interval',()=>{
  const b=new FrameBudget()
  let prev=b.settings('auto')
  function run(fps,n){
    for(let i=0;i<n;i++){
      b.record(2,4)
      b.sample(1/fps)
      const now=b.settings('auto')
      assert.ok(now.quality===prev.quality||now.scale===prev.scale)
      if(fps===19&&i<9)assert.equal(now.scale,1)
      prev=now
    }
  }
  run(19,240)
  assert.ok(prev.scale<.6&&prev.quality==='low')
  run(60,60*900)
  assert.equal(prev.scale,1)
  assert.equal(prev.quality,'high')
})
test('R023 slow-motion at 120 Hz draws eight intermediate poses without moving the collider',()=>{
  const o={kind:'falling',parts:[{}],p:vec(2,20,3),q:rot()}
  const arena={falling:[o],rubble:new Set()}
  const history=new CollapseMotion(),view={}
  history.frame(view,0)
  history.beforeStep(arena)
  o.p.y=19
  o.q.copy(rot(0,.3,0))
  for(let i=0;i<8;i++){
    history.frame(view,i/8)
    const p=displayed(o,view)
    assert.ok(Math.abs(p.p.y-(20-i/8))<1e-6)
    assert.ok(Math.abs(p.q.y-Math.sin(.15*i/8))<1e-5)
    assert.equal(o.p.y,19)
  }
  o.parts=[]
  assert.ok(displayed(o,view)===o)
  history.beforeStep(arena)
  o.p.z+=103
  assert.ok(displayed(o,view)===o)
  history.discard()
  history.frame(view,.3)
  assert.ok(view.resetMotion&&displayed(o,view)===o)
  const shard={kind:'section',p:o.p.clone(),q:o.q.clone(),parts:[{}]}
  assert.ok(displayed(shard,view)===shard)
})
test('R023 traffic and debris blend between steps, parked and relocated objects do not',()=>{
  const thing=(kind,x)=>({kind,parts:[{}],p:vec(x,0,0),q:rot()})
  const car=thing('cab',0),parked=thing('car',30),moved=thing('suv',60),chunk=thing('debris',90)
  const arena={falling:[],objects:[car,parked,moved,chunk],rubble:new Set([chunk])}
  const motion=new CollapseMotion(),view={}
  motion.frame(view,1)
  motion.beforeStep(arena)
  car.p.x+=.2
  car.q.copy(rot(0,.04,0))
  chunk.p.x-=.5
  moved.p.x+=40
  motion.frame(view,.25)
  assert.ok(Math.abs(displayed(car,view).p.x-.05)<1e-6)
  assert.ok(Math.abs(displayed(car,view).q.y-Math.sin(.005))<1e-6)
  assert.ok(Math.abs(displayed(chunk,view).p.x-89.875)<1e-6)
  assert.ok(displayed(parked,view)===parked&&displayed(moved,view)===moved)
  assert.ok(Math.abs(car.p.x-.2)<1e-9)
  motion.frame(view,1)
  assert.ok(displayed(car,view)===car)
})
test('Only what can move costs anything when pictures are blended',async()=>{
  await Physics.ready()
  const arena=new Arena('free',()=>{}),motion=new CollapseMotion(),view={}
  const lamp=arena.objects.find(o=>o.kind==='lamp'),kept=[]
  motion.save=function(o){kept.push(o);CollapseMotion.prototype.save.call(this,o)}
  motion.frame(view,1)
  motion.beforeStep(arena)
  assert.ok(arena.cars.every(car=>kept.includes(car)),'every car is blended')
  assert.ok(kept.length<arena.objects.length/2&&!kept.includes(lamp),`${kept.length} of ${arena.objects.length} poses kept`)
  // Once it is loose, a lamp post moves as smoothly as anything else.
  arena.activate(lamp)
  motion.beforeStep(arena)
  const from=lamp.p.x
  lamp.p.x+=.4
  motion.frame(view,.5)
  assert.ok(Math.abs(displayed(lamp,view).p.x-from-.2)<1e-6)
  arena.dispose()
})

import {GroundLight} from '../src/game/ground-light.js'
test('R025 debris shadows track the low edge, the curb and lift-off within a fixed probe budget',()=>{
  let h=.22
  const scene={time:1,physics:{ray(p){return {normal:vec(0,1,0),p:vec(p.x,h,p.z)}}}}
  const shade=new GroundLight()
  const slab={s:vec(3,.23,2),p:vec(1,.335,0),q:rot(),mass:1,rubble:true}
  function draw(){
    shade.begin(1,scene)
    shade.prop(slab,8)
    return shade.shade.shapes.get('billboard')
  }
  const grounded=draw()
  assert.equal(grounded.count,1)
  assert.ok(Math.abs(grounded.array[1]-.238)<1e-4)
  const opacity=grounded.array[15]
  slab.p.y+=.46
  assert.ok(draw().array[15]<opacity*.6)
  slab.p.y=3
  assert.equal(draw().count,0)
  h=4
  slab.p.y=4.71
  slab.q.copy(rot(0,0,.4))
  scene.time++
  assert.ok(draw().count===1&&grounded.array[0]<.3&&grounded.array[1]>4)
  for(let i=0;i<50;i++)shade.prop({...slab},9)
  assert.ok(grounded.count===10&&shade.probes===0)
})


import {FlashViews,closeSun,nearCasters,flashNear,flashFar} from '../src/game/shadow-projection.js'
import {Matrix4} from 'three'
import {Batch} from '../src/game/geometry.js'
test('R006 cull out-of-range shadow boxes, retain both sides of a face boundary and refresh for brighter fire',()=>{
  const b=new Batch(),p=new Batch(),v=new FlashViews()
  b.add('box',vec(9,0,0),vec(1,1,1))
  b.add('box',vec(66,0,0),vec(9,9,9))
  p.add('box',vec(8,0,-8),vec(2,2,2),rot(0,.48,0))
  const counts=()=>v.casters.map(face=>face.shapes.get('box')?.count||0)
  v.update([0,0,0,6],1,1)
  v.gather(b,p)
  assert.deepEqual(counts(),[2,0,0,0,0,1])
  assert.ok(v.update([0,0,0,180],1,1))
  v.gather(b,p)
  assert.deepEqual(counts(),[3,0,0,0,0,1])
  assert.ok(!v.update([0,0,0,124],1,1))
})
test('R006 all six directions of flash depth agree on distance and reuse stationary occluders',()=>{
  const proj=new FlashViews(),flash=[3,8.2,22,55]
  assert.ok(proj.update(flash,1,1))
  assert.ok(!proj.update(flash,1,1))
  assert.ok(proj.update(flash,2,1))
  assert.ok(proj.update(flash,2,2))
  const axes=[vec(1,0,0),vec(-1,0,0),vec(0,1,0),vec(0,-1,0),vec(0,0,1),vec(0,0,-1)]
  for(let i=0;i<6;i++)for(const r of [.22,2,35,111]){
    const m=proj.matrices[i].elements,p=proj.origin.clone().addScaledVector(axes[i],r)
    const v=j=>m[j]*p.x+m[j+4]*p.y+m[j+8]*p.z+m[j+12]
    assert.ok(Math.abs(v(0))+Math.abs(v(1))<.00001)
    assert.ok(Math.abs(v(3)-r)<.00001)
    const depth=flashFar/(flashFar-flashNear)*(1-flashNear/r)
    assert.ok(Math.abs(v(2)/v(3)*.5+.5-depth)<.00001)
  }
})
test('R024 the close sun matrix snaps to the depth grid without changing far depth',()=>{
  const far=new Matrix4()
  far.elements[0]=1/261;far.elements[5]=1/223
  const forward=vec(0,0,-1)
  const dst=new Matrix4()
  closeSun(dst,far,vec(5,2,0),forward,32,1024)
  const x=dst.elements[12]
  closeSun(dst,far,vec(5.001,2,0),forward,32,1024)
  assert.equal(dst.elements[12],x)
  closeSun(dst,far,vec(5.0625,2,0),forward,32,1024)
  assert.equal((x-dst.elements[12])*512,1)
  assert.ok(dst.elements[0]>8*far.elements[0])
  assert.equal(far.elements[10],dst.elements[10])
})
test('R024 distant shadows still reach the close sun image along the light direction',()=>{
  const src=new Batch(),result=new Batch()
  const m=new Matrix4()
  m.elements[0]=m.elements[5]=.025
  src.add('box',vec(0,0,-180),vec(5,12,5))
  src.add('box',vec(45,0,0),vec(14,3,3))
  src.add('box',vec(-47,0,0),vec(2,2,2))
  for(let n=0;n<2;n++){
    nearCasters(result,src,m)
    const {count,array}=result.shapes.get('box')
    assert.equal(count,2)
    assert.equal(array[2],-180)
    assert.equal(array[16],45)
  }
})


import {SurfaceHistory} from '../src/game/history-map.js'
test('R029 ground impacts outlast the eight hot marks and never cross a street on return',()=>{
  const map=new SurfaceHistory(),u=new Float32Array(32)
  for(let i=0;i<122;i++)map.scorch(vec(i?17+i%96:-83,0,i?.75:16.5),4,.89,i*.01)
  map.recent(u,1.21)
  assert.ok(u[31]>.7&&u[0]>0)
  assert.equal(map.hot.length,8)
  const k=4*((256+16)*512+256-83)
  assert.ok(map.data[k]>120&&map.data[k-24]===0)
  map.recent(u,7)
  assert.ok(u.every(n=>n===0)&&map.data[k]>120)
})
test('R030 directional deposition coats an exposed roof, respects a shelter and fades separately from soot',()=>{
  const map=new SurfaceHistory()
  const a={age:1.6,life:5,opacity:.83,size:34,p:vec(0,2,0),v:vec(4,0,0)}
  const wall={ray(p,d,r){
    const dist=3/d.x
    if(dist>0&&dist<r)return {dist,normal:vec(-1,0,0),obj:{kind:'tower'}}
  }}
  for(let i=0;i<8;i++)map.settle(a,wall)
  const powder=x=>map.data[4*(256*512+256+x)+1]
  assert.ok(powder(5)===0&&powder(-5)>0)
  assert.ok(powder(2)>powder(-3))
  const previous=powder(2)
  map.scorch(a.p,5,.9,1)
  for(let i=0;i<160;i++)map.update(i,[],{},2)
  assert.ok(powder(2)<previous&&map.dust.length===0)
  assert.ok(map.data[4*(256*512+256)]>0)
})
