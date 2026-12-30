import {test} from 'node:test'
import assert from 'node:assert/strict'
import {buildUnit,updateUnit} from '../src/game/fleet.js'
import {RAILS,NOZZLE,buildMissile,poseMissile} from '../src/game/fighter-model.js'
import {geometry} from '../src/game/geometry.js'
import {CollapseMotion,displayed} from '../src/game/motion.js'
import {Tracks} from '../src/game/tracks.js'
import {SceneBatches} from '../src/game/render-scene.js'
import {STRIDE} from '../src/game/batches.js'
import {SoftwareRenderer} from '../src/game/software.js'
import {vec,quat,rot,ID} from '../src/game/common.js'

const dt=1/60
const jet=(over={})=>Object.assign(buildUnit('fighter'),{hp:300,maxHp:300,p:vec(0,120,-300),q:quat(),v:vec(0,0,-180),speed:180,
  viewDistance:300,military:true,active:false},over)
const missile=(over={})=>Object.assign(buildMissile(),{p:vec(0,60,-200),q:quat(),v:vec(0,0,-200),age:.4,burning:true},over)
const settle=(u,n=60)=>{let out;for(let i=0;i<n;i++)out=updateUnit(u,dt,i*dt);return out}
const named=(list,name)=>list.filter(a=>a.shape===name)
const visible=a=>a.s.x>0&&a.s.y>0&&a.s.z>0
// Lowest point of a part's rear edge. Every trailing edge lies at its back.
const rear=a=>vec(0,0,a.s.z*.5).applyQuaternion(a.q).add(a.p).y

test('the fighter is a unit like the others, inside its own box',()=>{
  const u=jet(),gun=settle(u)
  assert.equal(u.kind,'fighter')
  assert.ok(u.s.x===9.96&&u.s.y===4.88&&u.s.z===15.06&&u.mass===11.8)
  assert.ok(u.hulls.length>=6&&u.parts.length&&u.full.length&&u.distant.length)
  for(const a of u.full){
    const half=u.s.clone().multiplyScalar(.5).addScalar(.09)
    const reach=vec(Math.abs(a.p.x)+a.s.x*.5,Math.abs(a.p.y)+a.s.y*.5,Math.abs(a.p.z)+a.s.z*.5)
    if(a.q.w>.999)assert.ok(reach.x<=half.x&&reach.y<=half.y&&reach.z<=half.z,a.shape)
    assert.ok([a.p.x,a.p.y,a.p.z,a.s.x,a.s.y,a.s.z].every(Number.isFinite),a.shape)
  }
  assert.ok(gun.isVector3&&gun.z<0&&Math.abs(gun.x)<1)
})

test('every shape of the jet and the missile is registered, and far away the whole silhouette stays',()=>{
  const shapes=geometry(),u=jet(),m=missile()
  for(const a of [...u.full,...u.distant,...m.full])assert.ok(shapes[a.shape]?.length,a.shape)
  settle(u,2)
  assert.ok(u.parts===u.distant)
  for(const name of ['jetNose','jetTop','jetSides','jetUnder','jetFinTop','jetPods','jetTailTop','jetTailTopL','jetPetals','dartBody'])
    assert.ok(named(u.distant,name).length,name)
  assert.ok(u.distant.length<u.full.length)
  u.viewDistance=30
  settle(u,2)
  assert.ok(u.parts===u.full)
})

test('missiles hang at the rails and leave in that order',()=>{
  const u=jet({viewDistance:20}),bodies=()=>named(u.full,'dartBody').filter(visible)
  assert.equal(RAILS.length,4)
  settle(u,1)
  assert.equal(bodies().length,4,'all four when nothing is said')
  for(let stores=4;stores>=0;stores--){
    u.stores=stores
    settle(u,1)
    const left=RAILS.slice(4-stores)
    assert.equal(bodies().length,stores)
    for(const r of left)assert.ok(bodies().some(a=>a.p.distanceTo(r)<.02))
  }
  assert.ok(RAILS[0].x*RAILS[1].x<0&&RAILS[2].x*RAILS[3].x<0,'one side after the other')
})

test('the control surfaces follow the stick',()=>{
  const u=jet({viewDistance:20}),at=name=>rear(named(u.full,name)[0])
  settle(u)
  const tail=at('jetTailTop'),flap=at('jetFlapTop'),flapL=at('jetFlapTopL')
  u.stick={pitch:1,roll:0}
  settle(u)
  assert.ok(at('jetTailTop')>tail+.2&&at('jetTailTopL')>tail+.2,'pulling lifts both trailing edges')
  assert.ok(Math.abs(at('jetFlapTop')-flap)<.01)
  u.stick={pitch:0,roll:1}
  settle(u)
  assert.ok(at('jetFlapTop')>flap+.05&&at('jetFlapTopL')<flapL-.05,'to the right: up on the right, down on the left')
})

test('a missile is three metres long and shows its flame only while the motor burns',()=>{
  const m=missile()
  assert.equal(m.kind,'missile')
  assert.ok(Math.abs(m.s.z-3)<.1&&m.s.x<.6)
  const tip=Math.min(...m.full.filter(visible).map(a=>a.p.z-a.s.z*.5))
  assert.ok(Math.abs(tip+1.5)<.05,'the nose points along -Z')
  poseMissile(m)
  assert.ok(named(m.parts,'plume').every(visible))
  m.burning=false
  poseMissile(m)
  assert.ok(!named(m.parts,'plume').some(visible))
  m.burning=true
  poseMissile(m)
  assert.ok(named(m.parts,'plume').every(visible))
})

test('jets and missiles are drawn between two steps, and followed from picture to picture',()=>{
  const u=jet(),m=missile(),motion=new CollapseMotion(),view={}
  const arena={falling:[],objects:[u],response:{units:[u],missiles:[m]}}
  motion.frame(view,1)
  motion.beforeStep(arena)
  u.p.z-=190/60
  m.p.z-=260/60
  motion.frame(view,.25)
  assert.ok(Math.abs(displayed(u,view).p.z-(-300-190/240))<1e-9)
  assert.ok(Math.abs(displayed(m,view).p.z-(-200-260/240))<1e-9)
  const tracks=new Tracks()
  for(const body of [u,m]){
    tracks.begin()
    tracks.follow(body,vec(0,50,0),ID)
    tracks.begin()
    assert.ok(tracks.follow(body,vec(0,50,-260/30),ID)>1,'also at thirty pictures a second')
    tracks.begin()
    assert.equal(tracks.follow(body,vec(0,50,-90),ID),0,'but not after a jump')
  }
})

test('the scene draws flying missiles and a jet at the far end of its approach',()=>{
  const u=jet({p:vec(0,190,-1200)}),m=missile({p:vec(4,60,-300)})
  updateUnit(u,dt,0)
  const arena={city:{towers:[],fixed:[]},objects:[u],active:new Set(),falling:[],revision:0,response:{units:[u],missiles:[m]}}
  const scene=new SceneBatches(),cam={position:vec(0,2,10),quaternion:rot(.12),fov:72,aspect:16/9}
  scene.setup(arena)
  scene.update(arena,cam,'low',true,{})
  const count=name=>{
    const list=scene.moving.shapes.get(name)
    let n=0
    for(let i=0;i<(list?.count??0);i++)if(list.array[i*STRIDE+4])n++
    return n
  }
  assert.equal(count('jetTop'),1)
  assert.equal(count('dartBody'),5,'four on the wings and one in the air')
  arena.response.missiles=[]
  scene.update(arena,cam,'low',true,{})
  assert.equal(count('dartBody'),4)
})

test('the simple renderer draws both in plain shapes, however far away',()=>{
  const view=Object.assign(Object.create(SoftwareRenderer.prototype),{w:320,h:200,detailRange:67,trimRange:52,center:vec(),xyz:vec()})
  view.camera(vec(0,2,0),ID,72)
  const calls=[]
  view.box=(p,s,q,color,mat,param,shape)=>{if(s.x)calls.push(shape)}
  view.object(jet({p:vec(0,150,-900)}))
  assert.ok(calls.length>12)
  assert.ok(calls.every(shape=>['box','cone','drum','ball'].includes(shape)),'no box around a curved mesh')
  calls.length=0
  view.object(missile({p:vec(0,60,-400)}))
  assert.ok(calls.length>=2)
})

test('the nozzle lies at the tail, on the axis',()=>{
  assert.ok(NOZZLE.x===0&&NOZZLE.z>6.5&&NOZZLE.z<7.6)
})
