import {test} from 'node:test'
import assert from 'node:assert/strict'
import {vec,UP} from '../src/game/common.js'
import {Crowd} from '../src/game/crowd.js'
import {pavement} from '../src/game/crowd-routing.js'
import {NEUTRAL} from '../src/game/crowd-manner.js'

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
  const b=a.impactBody
  assert.ok(a.dead&&!crowd.armed.has(a)&&!a.cells.length&&!a.airborne)
  assert.ok(scored.length===1&&scored[0]==='patrol'&&events.length===1&&events[0]==='casualty')
  assert.ok(oldHead.distanceTo(b.head.p)<1e-6&&boots.length===2)
  rig.begin()
  rig.draw(a,0)
  assert.ok(gaze.angleTo(rig.parts.find(p=>p.shape==='face').q)<1e-6)
  for(let i=0;i<2;i++)assert.ok(boots[i].distanceTo(b.limbs[i].ankle.p)<.065)
  const planted=b.limbs.find(l=>l.hold>.1)
  const startHeight=b.hips.y
  assert.ok(planted)
  for(let i=0;i<4;i++)crowd.settle(a,dt)
  assert.ok(planted.ankle.p.distanceTo(planted.anchor)<.022)
  assert.ok(b.hips.z>20.07&&b.hips.y<startHeight-.01)
})

test('Hit location controls torso torque, foot sweep, and the arm on the struck side',()=>{
  const {crowd,person}=fixture()
  const left=person(),right=person(),low=person(),high=person()
  launch(crowd,left,vec(0,0,1),'katana','thrust',2.4,1.27,-.28)
  launch(crowd,right,vec(0,0,1),'katana','thrust',2.4,1.27,.28)
  launch(crowd,low,vec(1,-.15,.1),'axe','heavy',4.1,.38)
  launch(crowd,high,vec(1,-.15,.1),'axe','heavy',4.1,1.53)
  const twist=b=>b.limbs[1].shoulder.v.z-b.limbs[0].shoulder.v.z
  assert.ok(twist(left.impactBody)<-.6&&twist(right.impactBody)>.6)
  assert.ok(low.impactBody.head.v.x<high.impactBody.head.v.x-1)
  assert.ok(low.impactBody.limbs[0].knee.v.x>high.impactBody.limbs[0].knee.v.x+1)
  for(let i=0;i<18;i++)for(const a of [left,right])crowd.settle(a,dt)
  const roll=b=>b.limbs[1].wrist.p.y-b.limbs[0].wrist.p.y
  assert.ok(roll(left.impactBody)*roll(right.impactBody)<0)
})

test('Contact falls preserve bone lengths, resolve the floor, then sleep without repeated updates',()=>{
  const {crowd,person}=fixture()
  for(const [weapon,variant,power,x,y,z] of [['katana','slash',2.4,.7,0,.7],
    ['katana','reverse',2.4,-.7,0,-.7],['axe','heavy',4.1,.25,-.72,.7],['chainsaw','thrust',1.65,0,0,-1]]){
    const a=person()
    const start=a.p.clone()
    launch(crowd,a,vec(x,y,z),weapon,variant,power,weapon==='chainsaw'?.85:1.36)
    const b=a.impactBody
    let folded=false,braced=false
    for(let i=1;i<=135;i++){
      crowd.settle(a,dt)
      assert.ok(!a.airborne&&a.p.y===start.y)
      for(const rule of b.links)assert.ok(Math.abs(rule.a.p.distanceTo(rule.b.p)-rule.length)<.04)
      for(const n of b.points)assert.ok(n.p.y>=start.y+n.radius-1e-5)
      // Even a rearward fall bends at least one knee by 25 degrees.
      if(i<30&&b.limbs.some(l=>l.hip.p.distanceTo(l.ankle.p)<.866*Math.cos(12.5*Math.PI/180)))folded=true
      if(i<55&&b.limbs.some(l=>l.wrist.p.y<.15))braced=true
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
    assert.ok(folded&&braced&&a.settled&&a.v.lengthSq()===0&&b.head.p.y<.34)
    assert.ok(!crowd.strikes.size&&b.hips.distanceTo(start)<1.9)
    const final=b.head.p.clone()
    crowd.settle(a,dt)
    assert.ok(b.head.p.equals(final))
    a.deathAge=12
    crowd.rig.begin()
    crowd.rig.draw(a,0)
    assert.ok(!crowd.rig.parts.length)
  }
})

test('Repeated close contacts are bounded and release to the ordinary fall on lost terrain',()=>{
  const {arena,crowd,person}=fixture()
  const group=Array.from({length:10},(_,i)=>person(i*.4))
  for(const a of group)assert.ok(launch(crowd,a,UP,'axe','heavy',4.1))
  assert.ok(crowd.strikes.size===8&&group.every(a=>a.dead&&!a.airborne))
  const a=group[0]
  arena.craters={list:[{}],revision:1,heightAt:()=>-2}
  crowd.settle(a,dt)
  assert.ok(!a.impactBody&&a.airborne&&crowd.strikes.size===7)
  for(let i=0;i<120;i++)crowd.settle(a,dt)
  assert.ok(a.settled&&a.p.y===-2)
})

test('Close joints respect street fronts, curbs and the local slope of disturbed pavement',()=>{
  const {arena,crowd,person}=fixture()
  crowd.blocks.get(0).towers.push({x:17,z:20,w:10,d:16,top:15,rows:[{}]})
  const wall=person(11.15),curb=person(6.6)
  for(const a of [wall,curb]){
    launch(crowd,a,vec(1,-.2,.19),'axe','heavy',4.1,1.51,.1)
    for(let i=0;i<130;i++){
      crowd.settle(a,dt)
      for(const {p,radius} of a.impactBody.points){
        assert.ok(p.x+radius<=12.001)
        assert.ok(p.y>=pavement(p.x,p.z)+radius-.004)
      }
    }
    assert.ok(a.settled)
  }
  arena.craters={list:[{}],revision:1,heightAt:(x,z)=>-1.6+.11*x+.06*(z-20)}
  const slope=person(0)
  launch(crowd,slope,vec(.52,-.13,1),'katana','slash',2.4)
  for(let i=0;i<135;i++)crowd.settle(slope,dt)
  assert.ok(slope.settled&&slope.p.y< -1.2)
  for(const {p,radius} of slope.impactBody.points){
    assert.ok(p.y>=arena.craters.heightAt(p.x,p.z)+radius-.004)
  }
})

test('The same strike poses match at 30 and 120 updates per second',()=>{
  const {crowd,person}=fixture()
  const slow=person(),fast=person()
  for(const a of [slow,fast])launch(crowd,a,vec(.1,-.82,1),'axe','heavy',4.1,1.31,-.23)
  for(let i=0;i<50;i++){
    crowd.settle(slow,1/30)
    for(let j=0;j<4;j++)crowd.settle(fast,1/120)
    assert.ok(slow.impactBody.head.p.distanceTo(fast.impactBody.head.p)<.004)
    assert.ok(slow.p.distanceTo(fast.p)<.004)
  }
})

test('Leaving an elevated support hands the pose to free fall at the original elevation',()=>{
  const {crowd,person}=fixture()
  const a=person(20,20)
  a.p.y=4.22
  crowd.indoors++
  a.indoor={x:20,z:20,base:.22,w:2,d:.55,dx:2,dz:.55,nx:1,nz:1,rows:[{tiles:[{alive:true}]}]}
  launch(crowd,a,vec(0,0,1),'katana','thrust',2.4)
  for(let i=0;i<60&&!a.airborne;i++)crowd.settle(a,dt)
  assert.ok(a.airborne&&!a.indoor&&!a.impactBody&&a.p.y>4&&a.v.y<0)
  for(let i=0;i<120;i++)crowd.settle(a,dt)
  assert.ok(a.settled&&a.p.y===.22&&!crowd.indoors&&!crowd.strikes.size)
})
