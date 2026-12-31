import {test} from 'node:test'
import assert from 'node:assert/strict'
import {vec,UP} from '../src/game/common.js'
import {Crowd} from '../src/game/crowd.js'
import {Physics} from '../src/game/physics.js'
import {pavement} from '../src/game/crowd-routing.js'
import {NEUTRAL} from '../src/game/crowd-manner.js'
import {HIP,KNEE,ANKLE,SHOULDER,HEAD,JOINTS,RULES} from '../src/game/ragdoll.js'
import {MOVING} from '../src/game/falls.js'

function fixture(){
  const scored=[],events=[]
  const arena={city:{towers:[],props:[]},cars:[],projectiles:[],
    score:{casualty:a=>scored.push(a.occupation)},emit:kind=>events.push(kind)}
  const crowd=new Crowd(arena)
  function person(x=0,z=20,role='civilian'){
    const a=crowd.add(vec(x,pavement(x,z,arena.craters),z),role)
    a.style.size=1
    a.style.width=.402
    // Upright on both feet, so that only the hit decides how they go down.
    a.style.manner=NEUTRAL
    a.phase=Math.PI*.5
    return a
  }
  return {arena,crowd,person,scored,events}
}
const dt=1/60
// A joint of the falling body, its speed, and the middle of the hips.
const at=(a,i)=>vec().fromArray(a.ragdoll.body.p,i*3)
const speed=(a,i)=>vec().fromArray(a.ragdoll.body.v,i*3)
const hips=a=>at(a,HIP).add(at(a,HIP+1)).multiplyScalar(.5)
const bones=RULES.filter(([i,j,length])=>length&&i+2===j)
const settle=(crowd,a,most=480)=>{
  let ticks=0
  while(!a.settled&&ticks++<most)crowd.settle(a,dt)
  return ticks
}
const launch=(crowd,a,direction,weapon,variant,power,height=1.28,lateral=0)=>
  crowd.kill(a,direction,power,{weapon,variant,point:a.p.clone().add(vec(lateral,height,.11))})

test('Close impacts inherit the current stride and release the armed slot and score exactly once',()=>{
  const {crowd,person,scored,events}=fixture()
  const a=person(0,20,'patrol')
  a.v.z=a.speed=3
  const {rig}=crowd
  rig.begin()
  rig.draw(a,0)
  const oldHead=rig.parts.find(p=>p.shape==='face').p.clone()
  const gaze=rig.parts.find(p=>p.shape==='face').q.clone()
  const boots=rig.parts.filter(p=>p.shape==='boot').map(p=>p.p.clone())
  assert.ok(crowd.armed.has(a))
  assert.ok(launch(crowd,a,vec(.68,0,.7),'katana','slash',2.4))
  assert.ok(!launch(crowd,a,vec(.68,0,.7),'katana','slash',2.4))
  assert.ok(a.dead&&!crowd.armed.has(a)&&!a.cells.length&&!a.airborne)
  assert.ok(scored.length===1&&scored[0]==='patrol'&&events.length===1&&events[0]==='casualty')
  assert.ok(oldHead.distanceTo(at(a,HEAD))<1e-6&&boots.length===2)
  rig.begin()
  rig.draw(a,0)
  assert.ok(gaze.angleTo(rig.parts.find(p=>p.shape==='face').q)<1e-6)
  for(let i=0;i<2;i++)assert.ok(Math.min(...boots.map(b=>b.distanceTo(at(a,ANKLE+i))))<.065)
  const start=hips(a),stood=[at(a,ANKLE),at(a,ANKLE+1)]
  for(let i=0;i<4;i++)crowd.settle(a,dt)
  // One sole still holds while the weight travels on.
  assert.ok(Math.min(...stood.map((p,k)=>p.setY(0).distanceTo(at(a,ANKLE+k).setY(0))))<.03)
  const now=hips(a)
  assert.ok(now.z>start.z+.07&&now.y<start.y)
})

test('Hit location controls torso torque, foot sweep, and the arm on the struck side',()=>{
  const {crowd,person}=fixture()
  const left=person(),right=person(3),low=person(6),high=person(9)
  launch(crowd,left,vec(0,0,1),'katana','thrust',2.4,1.27,-.28)
  launch(crowd,right,vec(0,0,1),'katana','thrust',2.4,1.27,.28)
  launch(crowd,low,vec(1,-.15,.1),'axe','heavy',4.1,.38)
  launch(crowd,high,vec(1,-.15,.1),'axe','heavy',4.1,1.53)
  // The shoulder that was struck runs ahead of the other one.
  const twist=a=>speed(a,SHOULDER+1).z-speed(a,SHOULDER).z
  assert.ok(twist(left)*twist(right)<0&&Math.abs(twist(left))>.2&&Math.abs(twist(right))>.2)
  assert.ok(speed(low,HEAD).x<speed(high,HEAD).x-1)
  assert.ok(speed(low,KNEE).x>speed(high,KNEE).x+1)
  assert.ok(left.ragdoll.reaction.weak!==right.ragdoll.reaction.weak)
})

test('Contact falls preserve bone lengths, resolve the floor, then sleep without repeated updates',()=>{
  const {crowd,person}=fixture()
  for(const [weapon,variant,power,x,y,z] of [['katana','slash',2.4,.7,0,.7],
    ['katana','reverse',2.4,-.7,0,-.7],['axe','heavy',4.1,.25,-.72,.7],['chainsaw','thrust',1.65,0,0,-1]]){
    const a=person()
    const start=a.p.clone()
    launch(crowd,a,vec(x,y,z),weapon,variant,power,weapon==='chainsaw'?.85:1.36)
    const {body}=a.ragdoll
    let folded=false
    for(let i=1;i<=420&&!a.settled;i++){
      crowd.settle(a,dt)
      for(const [m,n,length] of bones)assert.ok(Math.abs(at(a,m).distanceTo(at(a,n))-length)<.04)
      for(let n=0;n<JOINTS;n++)assert.ok(body.p[n*3+1]>=start.y+.03)
      // Every fall bends at least one knee by 25 degrees.
      if(i<60&&[0,1].some(k=>at(a,HIP+k).distanceTo(at(a,ANKLE+k))<.866*Math.cos(12.5*Math.PI/180)))folded=true
      if(i%11===1)for(const level of [0,1,2]){
        crowd.rig.begin()
        crowd.rig.draw(a,level)
        const parts=crowd.rig.parts
        assert.ok(parts.length>5&&parts.length<66)
        for(const p of parts){
          assert.ok(Math.abs(p.q.length()-1)<1e-5&&Number.isFinite(p.p.lengthSq()))
          assert.ok(Math.min(p.s.x,p.s.y,p.s.z)>0)
        }
      }
    }
    assert.ok(folded&&a.settled&&!a.airborne&&a.v.lengthSq()===0&&at(a,HEAD).y<.34)
    assert.ok(Math.abs(a.p.y-start.y)<.02&&!crowd.falls.moving.size&&hips(a).setY(0).distanceTo(start.setY(0))<2.6)
    const final=at(a,HEAD)
    crowd.settle(a,dt)
    assert.ok(at(a,HEAD).equals(final))
    a.deathAge=12
    crowd.rig.begin()
    crowd.rig.draw(a,0)
    assert.ok(!crowd.rig.parts.length)
  }
})

test('Falling bodies are bounded, the rest falls by the script, and lost terrain takes them down',()=>{
  const {arena,crowd,person}=fixture()
  const group=Array.from({length:MOVING+4},(_,i)=>person((i%7)*.9,20+Math.floor(i/7)*.9))
  for(const a of group)assert.ok(launch(crowd,a,UP,'axe','heavy',4.1))
  assert.ok(crowd.falls.moving.size===MOVING&&group.every(a=>a.dead&&!a.airborne))
  assert.ok(group.filter(a=>a.ragdoll).length===MOVING&&group.filter(a=>!a.ragdoll).every(a=>a.fallPose))
  arena.craters={list:[{}],revision:1,heightAt:()=>-2}
  for(const a of group)settle(crowd,a)
  assert.ok(group.every(a=>a.settled&&Math.abs(a.p.y+2)<.02))
})

test('Close joints respect street fronts, curbs and the local slope of disturbed pavement',async t=>{
  await Physics.ready()
  const {arena,crowd,person}=fixture()
  const physics=arena.physics=new Physics()
  t.after(()=>physics.dispose())
  physics.solid(vec(17,7.5,20),vec(10,15,16),{kind:'ground'})
  const wall=person(11.15),curb=person(6.6)
  const clear=(a,floor)=>{
    const {p,radius}=a.ragdoll.body
    for(let n=0;n<JOINTS;n++)assert.ok(p[n*3+1]>=floor(p[n*3],p[n*3+2])+Math.min(radius[n],.1)-.03)
  }
  for(const a of [wall,curb]){
    launch(crowd,a,vec(1,-.2,.19),'axe','heavy',4.1,1.51,.1)
    settle(crowd,a)
    assert.ok(a.settled)
    clear(a,pavement)
    for(let n=0;n<JOINTS;n++)assert.ok(at(a,n).x<=12.02)
  }
  arena.craters={list:[{}],revision:1,heightAt:(x,z)=>-1.6+.11*x+.06*(z-20)}
  const slope=person(0)
  launch(crowd,slope,vec(.52,-.13,1),'katana','slash',2.4)
  settle(crowd,slope)
  assert.ok(slope.settled&&slope.p.y< -1.2)
  clear(slope,arena.craters.heightAt)
})

test('The same strike on the same person is the same fall',()=>{
  const one=fixture(),two=fixture()
  const [a,b]=[one,two].map(({crowd,person})=>{
    const a=person()
    a.id=7
    launch(crowd,a,vec(.1,-.82,1),'axe','heavy',4.1,1.31,-.23)
    return a
  })
  for(let i=0;i<90;i++){
    one.crowd.settle(a,dt);two.crowd.settle(b,dt)
    assert.ok(at(a,HEAD).equals(at(b,HEAD))&&a.p.equals(b.p))
  }
})

test('Whoever is struck off a floor falls to the street below',()=>{
  const {crowd,person}=fixture()
  const a=person(20,20)
  a.p.y=4.22
  crowd.indoors++
  a.indoor={x:20,z:20,base:.22,w:2,d:.55,dx:2,dz:.55,nx:1,nz:1,rows:[{tiles:[{alive:true}]}]}
  a.v.set(0,0,2.4)
  launch(crowd,a,vec(0,0,1),'axe','heavy',8)
  let fell=false
  for(let i=0;i<480&&!a.settled;i++){
    crowd.settle(a,dt)
    if(a.airborne&&a.p.y>.5&&a.p.y<4&&a.v.y< -2)fell=true
  }
  assert.ok(fell&&a.settled&&Math.abs(a.p.y-.22)<.05&&!a.indoor&&!crowd.indoors&&!crowd.falls.moving.size)
})
