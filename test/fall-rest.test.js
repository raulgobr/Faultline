import {test} from 'node:test'
import assert from 'node:assert/strict'
import {vec} from '../src/game/common.js'
import {Crowd} from '../src/game/crowd.js'
import {Physics} from '../src/game/physics.js'
import {HIP,CHEST,HEAD} from '../src/game/ragdoll.js'
import {MOVING} from '../src/game/falls.js'
import {POOL} from '../src/game/blood.js'
import {resolveContact} from '../src/game/outcomes.js'
import {rescueScene} from './helpers/rescue-scene.js'

const dt=1/60
const shot={weapon:'auto',variant:null,bodyPart:'torso',point:null}
const joint=(a,i)=>vec().fromArray(a.ragdoll.body.p,i*3)
const hips=a=>joint(a,HIP).add(joint(a,HIP+1)).multiplyScalar(.5)
// The highest part of the head as it is drawn.
function crown(crowd,a){
  const {rig}=crowd
  rig.begin()
  rig.draw(a,0)
  return Math.max(...rig.parts.filter(m=>m.bodyPart==='head').map(m=>m.p.y))
}
// Somebody on the avenue, 124 m away from the player, who cannot walk any more.
function far(){
  const scene=rescueScene(vec(2,3,190)),a=scene.walker(8,66)
  scene.run(.2)
  scene.wound(a,true)
  return {scene,a}
}
const pit=(x,z,deep=2)=>({revision:1,list:[1],patches:new Map(),heightAt:(u,w)=>Math.hypot(u-x,w-z)<3?-deep:null})

function street(){
  const arena={city:{towers:[],props:[]},cars:[],projectiles:[],score:{casualty(){}},emit(){}}
  const crowd=arena.crowd=new Crowd(arena)
  while(crowd.people.length)crowd.remove(crowd.people.length-1)
  const step=(seconds,eye=vec(20,1.7,30))=>{for(let i=Math.round(seconds/dt);i>0;i--)crowd.step(dt,eye)}
  return {arena,crowd,step}
}
const lies=(crowd,a,step)=>{
  resolveContact(crowd,{person:a,p:a.p.clone().setY(a.p.y+1.3),bodyPart:'torso'},vec(1,0,0),3.8,'auto')
  assert.ok(a.dead)
  for(let i=0;i<8&&!a.settled;i++)step(1)
  assert.ok(a.settled&&a.ragdoll,'at rest')
}

test('Whoever cannot walk lies on the ground, however far away the player is, and moves when he comes',()=>{
  const {scene,a}=far(),{crowd,player}=scene
  assert.ok(a.injury.severity===3)
  scene.run(2)
  assert.ok(crown(crowd,a)<.75,`the head is ${crown(crowd,a).toFixed(2)} m above the ground`)
  assert.ok(!crowd.falls.moving.has(a),'and costs nothing over there')
  player.eye.set(8,1.7,58)
  scene.run(3)
  assert.ok(a.ragdoll.struggle&&crowd.falls.moving.has(a),'the muscles work as soon as somebody can see it')
})

test('Too many people fall at once: the wounded goes down all the same',()=>{
  const {crowd,step}=street(),a=crowd.add(vec(20,.02,24))
  a.trait=.6
  for(let i=0;i<MOVING;i++)crowd.kill(crowd.add(vec(12+i%8,.02,16+Math.floor(i/8))),vec(1,0,0),3,shot)
  assert.ok(crowd.falls.moving.size===MOVING)
  resolveContact(crowd,{person:a,p:a.p.clone().setY(.6),bodyPart:'leg'},vec(1,0,0),3.8,'auto')
  assert.ok(a.injury.severity===3&&!crowd.falls.moving.has(a))
  step(.5)
  assert.ok(crown(crowd,a)<1.45,'on the way down')
  step(.6)
  assert.ok(crown(crowd,a)<.75,`the head is ${crown(crowd,a).toFixed(2)} m above the ground`)
  step(6)
  assert.ok(a.ragdoll.struggle&&crowd.falls.moving.has(a),'moves as soon as there is a place')
})

test('A crater takes the wounded with it who lie where it opens',()=>{
  const {scene,a}=far(),{arena}=scene
  scene.run(2.5)
  const y=a.p.y
  arena.craters=pit(a.p.x,a.p.z)
  scene.run(4)
  assert.ok(!a.dead&&!a.airborne&&a.p.y<y-1.8,`from ${y.toFixed(2)} to ${a.p.y.toFixed(2)}`)
  assert.ok(crown(scene.crowd,a)<-1.2)
})

test('A body falls when the floor below it breaks, and the blood goes with the floor',()=>{
  const {crowd,step}=street(),a=crowd.add(vec(20,4.22,20)),tile={alive:true}
  a.indoor={x:20,z:20,base:.22,w:8,d:8,dx:8,dz:8,nx:1,nz:1,rows:[{tiles:[tile]}]}
  crowd.indoors++
  lies(crowd,a,step)
  step(2)
  const stains=crowd.blood.marks.filter(m=>m.w&&m.p.y>4)
  assert.ok(a.p.y>4&&stains.length,'upstairs, and bleeding')
  tile.alive=false
  step(2.5)
  assert.ok(a.settled&&a.p.y<.5&&hips(a).y<.7,`now at ${a.p.y.toFixed(2)}`)
  for(let i=0;i<40;i++)crowd.blood.draw({add(){}},vec(20,1.7,30))
  assert.ok(stains.every(m=>!m.w))
})

test('A body falls when the car below it is gone',async t=>{
  await Physics.ready()
  const {arena,crowd,step}=street(),physics=arena.physics=new Physics()
  t.after(()=>physics.dispose())
  const crate=physics.solid(vec(20,.75,20),vec(5,1.1,5),{kind:'crate'})
  const a=crowd.add(vec(20,1.35,20))
  a.airborne=true
  lies(crowd,a,step)
  assert.ok(joint(a,CHEST).y>1.3,'on top of it')
  const before=hips(a)
  step(2)
  assert.ok(hips(a).distanceTo(before)<.001,'nothing moves as long as it holds')
  physics.scene.removeCollider(crate.collider??crate,true)
  step(3)
  assert.ok(joint(a,CHEST).y<.6&&joint(a,HEAD).y<.6)
})

test('Who was helped, got up and dies later bleeds once more',()=>{
  const {scene,a}=far(),{crowd,player}=scene
  player.eye.set(8,1.7,58)
  const pools=()=>crowd.blood.marks.filter(m=>m.kind===POOL).length
  assert.ok(scene.run(38,()=>a.pooled)<38&&pools()>0,'lies still after crawling, and bleeds')
  crowd.fallen.length=0
  a.injury.treated=true
  a.injury.dies=Infinity
  a.injury.leaves=crowd.time
  scene.run(5,()=>!a.ragdoll)
  assert.ok(!a.ragdoll&&!a.dead,'on their feet again')
  scene.run(6)
  const before=pools()
  resolveContact(crowd,{person:a,p:a.p.clone().setY(a.p.y+1.3),bodyPart:'torso'},vec(1,0,0),3.8,'auto')
  scene.run(7)
  assert.ok(pools()>before)
})

test('Whoever lies still at once bleeds into a pool as well',()=>{
  const {crowd,step}=street()
  for(let n=0;n<12;n++){
    const a=crowd.add(vec(20,.02,20)),yaw=n*2.399
    a.trait=.1
    a.phase=n
    a.face.set(Math.sin(yaw),0,Math.cos(yaw))
    resolveContact(crowd,{person:a,p:a.p.clone().setY(1.25),bodyPart:'torso'},vec(Math.cos(n),0,Math.sin(n)),4.1,'axe')
    assert.ok(a.dead)
    for(let i=0;i<12&&!a.settled;i++)step(.5)
    assert.ok(a.settled&&a.pooled,`fall ${n}, at rest ${a.ragdoll.body.landed.toFixed(2)} s after landing`)
    crowd.remove(crowd.people.indexOf(a))
  }
})
