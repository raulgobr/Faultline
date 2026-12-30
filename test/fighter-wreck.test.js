import {test} from 'node:test'
import assert from 'node:assert/strict'
import {buildUnit} from '../src/game/fleet.js'
import {wreckFighter,wreckShapes} from '../src/game/fighter-wreck.js'
import {geometry} from '../src/game/geometry.js'
import {SceneBatches} from '../src/game/render-scene.js'
import {MAT,vec,quat} from '../src/game/common.js'
import {smallArena} from './helpers/scene.js'

const finite=(...list)=>list.every(v=>v.toArray().every(Number.isFinite))
// The box around a list of parts that are not turned.
function spread(parts){
  const lo=vec(1e9,1e9,1e9),hi=vec(-1e9,-1e9,-1e9)
  for(const {p,s} of parts){
    lo.min(p.clone().addScaledVector(s,-.5))
    hi.max(p.clone().addScaledVector(s,.5))
  }
  return {middle:lo.clone().add(hi).multiplyScalar(.5),size:hi.sub(lo)}
}

test('what stays is a short burnt tube with the engine, without wings, around the body',()=>{
  const u=buildUnit('fighter'),{parts,hulls,s}=wreckFighter(u),{middle,size}=spread(parts)
  assert.ok(s.z>4.5&&s.z<7&&s.x<u.s.x*.4&&s.y<u.s.y*.6)
  assert.ok(middle.length()<.01&&size.distanceTo(s)<.01)
  assert.ok(parts.some(a=>a.shape==='hulkEngine')&&parts.some(a=>a.shape==='jetPetals'))
  for(const a of parts)assert.ok(a.mat!==MAT.GLOW&&(a.color>>16&255)<0x60,a.shape+' is dark')
  assert.ok(hulls.length>=2)
  for(const h of hulls){
    assert.ok(finite(h.p,h.s)&&h.q.isQuaternion&&h.weight>0)
    for(const k of ['x','y','z'])assert.ok(Math.abs(h.p[k])+h.s[k]*.5<=s[k]*.5+.02,k)
  }
})

test('six to nine pieces start where they were on the jet and weigh less than it',()=>{
  const u=buildUnit('fighter'),{pieces}=wreckFighter(u),shapes=pieces.map(a=>a.parts.map(b=>b.shape).join())
  assert.ok(pieces.length>=6&&pieces.length<=9)
  for(const [i,a] of pieces.entries()){
    assert.ok(finite(a.p,a.s)&&a.q.isQuaternion&&a.mass>0,shapes[i])
    // Nothing is thinner than what the solver handles.
    assert.ok(Math.min(a.s.x,a.s.y,a.s.z)>=.1,shapes[i])
    for(const k of ['x','y','z'])assert.ok(Math.abs(a.p[k])<=u.s[k]*.5,shapes[i])
    const {middle,size}=spread(a.parts)
    assert.ok(middle.length()<.02&&size.x<=a.s.x+.01&&size.y<=a.s.y+.01&&size.z<=a.s.z+.01,shapes[i])
  }
  assert.ok(pieces.reduce((sum,a)=>sum+a.mass,0)<u.mass*.25)
  for(const name of ['shardWing','shardWingL','shardFin','jetTailTop','jetTailTopL','shardNose','shardSkin'])
    assert.ok(shapes.some(a=>a.includes(name)),name)
  const wing=name=>pieces.find(a=>a.parts.some(b=>b.shape===name)).p.x
  assert.ok(wing('shardWing')>2&&wing('shardWingL')<-2)
})

test('two wrecks share nothing that moves or gets repainted',()=>{
  const u=buildUnit('fighter'),a=wreckFighter(u),b=wreckFighter(u)
  assert.ok(a.s!==b.s&&a.hulls[0].p!==b.hulls[0].p&&a.parts[0]!==b.parts[0]&&a.pieces[0].p!==b.pieces[0].p)
  assert.ok(a.pieces.every((x,i)=>x.parts[0]!==b.pieces[i].parts[0]&&x.q!==b.pieces[i].q))
})

test('every shape is registered, small and whole',()=>{
  const shapes=geometry(),{parts,pieces}=wreckFighter(buildUnit('fighter'))
  for(const a of [...parts,...pieces.flatMap(b=>b.parts)])assert.ok(shapes[a.shape]?.length,a.shape)
  let triangles=0
  for(const [name,data] of Object.entries(wreckShapes())){
    assert.ok(data.every(Number.isFinite),name)
    triangles+=data.length/24
  }
  assert.ok(triangles<3500,String(triangles))
})

test('remains and pieces cast their own shape, not a box and not the whole jet',()=>{
  const u=buildUnit('fighter'),{pieces,...rest}=wreckFighter(u),scene=new SceneBatches()
  Object.assign(u,rest,{full:rest.parts,wrecked:true,military:false,p:vec(0,1.2,0),q:quat()})
  const loose=pieces.map((a,i)=>({...a,kind:'panel',rubble:true,active:true,p:vec(i*3-9,.5,-6)}))
  const arena=smallArena({objects:[u,...loose],active:new Set([u,...loose]),cars:[],rubble:new Set(loose)})
  scene.setup(arena)
  scene.update(arena,{position:vec(0,3,14),quaternion:quat(),fov:80,aspect:16/9},'high',true,{})
  const cast=name=>scene.shadowObjects.shapes.get(name)?.count||0
  assert.ok(cast('hulkSkin')===1&&cast('shardWing')===1&&cast('jetTop')===0&&cast('jetSides')===0)
  assert.equal(cast('box'),0,'no box around a piece')
  assert.ok(scene.moving.shapes.get('hulkSkin')?.count===1&&scene.moving.shapes.get('shardFin')?.count===1)
})
