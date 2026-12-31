import {test} from 'node:test'
import assert from 'node:assert/strict'
import {vec,ID} from '../src/game/common.js'
import {Crowd} from '../src/game/crowd.js'
import {FADES} from '../src/game/remains.js'
import {Physics} from '../src/game/physics.js'
import {MOVING} from '../src/game/falls.js'
import {Score} from '../src/game/score.js'
import {personMeshes,partChannel} from '../src/game/geometry.js'
import {pedestrianHead} from '../src/game/crowd-model.js'
import {resolveContact} from '../src/game/outcomes.js'

const dt=1/60,eye=vec(0,1.67,24),view={eye,q:ID,quality:'high',aspect:16/9}
const aim=(x,y)=>vec(x,y,20).sub(eye).normalize()
function fixture(physics=null){
  const arena={city:{towers:[],props:[]},cars:[],ruins:[],score:new Score(),physics}
  const crowd=arena.crowd=new Crowd(arena)
  while(crowd.people.length)crowd.remove(crowd.people.length-1)
  crowd.refreshBins()
  return {arena,crowd,a:crowd.add(vec(0,.02,20))}
}
const torso=p=>p.bodyPart==='torso'&&p.s.y>.5
const moving=new Set(['handLeft','handRight','boot','face'])
const run=a=>{
  a.face.set(1,0,0)
  a.v.set(4.6,0,0)
  Object.assign(a,{panic:2,speed:4.6,phase:0})
}
test('PEO-01 shots follow the face, torso, moving shoe and nearest solid across grid boundaries',()=>{
  const {crowd:c,a}=fixture()
  assert.ok(c.personRay(eye,aim(0,1.05),8)?.bodyPart==='torso')
  assert.ok(c.personRay(eye,aim(0,1.57),8)?.bodyPart==='head')
  for(const x of [.24,.48])assert.ok(!c.personRay(eye,aim(x,1.63),8))
  run(a)
  a.p.x=-.11
  c.index(a)
  // The leading shoe is only there for the moment it touches down.
  assert.ok(!c.personRay(eye,aim(.33,.06),8))
  a.phase=4.03
  const hit=c.personRay(eye,aim(.33,.06),8)
  assert.ok(hit?.person===a&&hit.bodyPart==='leg')
  assert.ok(!c.personRay(eye,aim(.33,.06),hit.dist-.01))
  a.recover=.5
  const head=c.build(view).find(m=>m.shape==='face')
  const d=head.p.clone().sub(eye).normalize()
  assert.ok(c.personRay(eye,d,8)?.bodyPart==='head')
})

// Independent two-dimensional projection of the displayed triangles.
// The sample spacing is wider than the full comparison probe's 2 cm grid.
test('PEO-01 the fine contact test matches the projected gait at four phases',()=>{
  const {crowd:c,a}=fixture()
  const meshes=personMeshes(),pt=vec(),N=34,M=42,scale=20
  const project=(p,data,i)=>{
    pt.fromArray(data,i).multiply(p.s).applyQuaternion(p.q).add(p.p)
    const k=4/(eye.z-pt.z)
    return [17.31+k*pt.x*scale,(eye.y+k*(pt.y-eye.y))*scale-.39]
  }
  run(a)
  for(const phase of [0,.9,2.1,4.7]){
    a.phase=phase
    const mask=new Uint8Array(N*M)
    for(const p of c.build(view)){
      const tri=meshes[p.shape]
      for(let i=0;i<tri.length;i+=24){
        const [x,y]=project(p,tri,i),[u,v]=project(p,tri,i+8),[r,s]=project(p,tri,i+16)
        const area=(u-x)*(s-y)-(v-y)*(r-x)
        if(Math.abs(area)<1e-10)continue
        for(let ix=Math.max(0,Math.ceil(Math.min(x,u,r)));ix<=Math.min(N-1,Math.max(x,u,r));ix++)
        for(let iy=Math.max(0,Math.ceil(Math.min(y,v,s)));iy<=Math.min(M-1,Math.max(y,v,s));iy++){
          const a=((ix-x)*(s-y)-(iy-y)*(r-x))/area
          const b=((iy-y)*(u-x)-(ix-x)*(v-y))/area
          if(a>=0&&b>=0&&a+b<=1)mask[iy*N+ix]=1
        }
      }
    }
    let empty=0,miss=0
    for(let i=0;i<N*M;i++){
      const d=aim((i%N-17.31)/scale,(Math.floor(i/N)+.39)/scale)
      const hit=c.personRay(eye,d,8)
      if(hit&&!mask[i])empty++
      if(!hit&&mask[i])miss++
    }
    assert.ok(mask.some(Boolean)&&empty===0&&miss===0,'phase '+phase+' empty '+empty+' missed '+miss)
  }
})
test('PEO-02 a fall and a full pool of falling bodies preserve the gait through contact',()=>{
  for(const mode of ['stand','run','turn','overflow']){
    const {crowd:c,a}=fixture()
    if(mode!=='stand')run(a)
    if(mode==='turn')a.face.set(.51,0,.86).normalize()
    const sample=()=>c.build(view).filter(p=>moving.has(p.shape)||torso(p)).map(p=>p.p.clone())
    const before=sample()
    const melee={weapon:'katana',variant:'slash'}
    if(mode==='overflow'){
      for(let i=0;i<MOVING;i++)c.kill(c.add(vec(i%8,.02,70+Math.floor(i/8))),vec(1,0,0),2.4,melee)
      assert.equal(c.falls.moving.size,MOVING)
    }
    c.kill(a,aim(0,1.05),3.8,mode==='overflow'?melee:{weapon:'auto'})
    // Without a free body of joints the script takes over from the same pose.
    assert.ok(a.fallPose&&!!a.ragdoll===(mode!=='overflow'))
    const after=sample()
    assert.equal(after.length,before.length)
    for(const p of before)assert.ok(after.some(q=>p.distanceTo(q)<.05),mode)
    for(let i=0;i<16;i++)c.settle(a,dt)
    assert.ok(!a.fallPose)
  }
})
test('PEO-03 a 12 cm solid stops both the sliding torso and the articulated fall',async t=>{
  await Physics.ready()
  const physics=new Physics()
  t.after(()=>physics.dispose())
  physics.solid(vec(0,1.2,19.35),vec(4,2.4,.12),{kind:'ground'})
  for(const weapon of ['auto','axe']){
    const {crowd:c,a}=fixture(physics)
    c.kill(a,aim(0,1.05),3.8,{weapon})
    for(let i=0;i<360&&!a.settled;i++){
      c.settle(a,dt)
      const coat=c.build(view).find(torso)
      assert.ok(a.p.z>=19.41&&coat.p.z>=19.41,weapon+' at step '+i)
    }
    assert.ok(a.settled)
  }
})
test('PEO-04 fading does not resize either fall rig and the actor is released at its end',()=>{
  for(const weapon of ['auto','axe']){
    const {crowd:c,a,arena}=fixture()
    c.kill(a,aim(0,1.05),3.8,{weapon})
    for(let i=0;i<600;i++)c.step(dt,eye)
    const coat=()=>c.build(view).find(torso)
    const width=coat().s.x
    assert.equal(partChannel(coat()),1)
    // Bodies stay until their place is needed, see remains.js.
    for(let i=0;i<120;i++)c.step(dt,eye)
    assert.equal(partChannel(coat()),1)
    a.deathAge=FADES
    for(let i=0;i<15;i++)c.step(dt,eye)
    assert.equal(coat().s.x,width)
    assert.ok(partChannel(coat())>0&&partChannel(coat())<1)
    for(let i=0;i<31;i++)c.step(dt,eye)
    assert.ok(!c.people.includes(a)&&!c.falls.down.size&&!a.cells.length)
    assert.equal(arena.score.fatalities.civilian,1)
    assert.equal(arena.score.total,0)
  }
})

test('A graze and an incapacitating hit ease into different poses and keep the exposed head in sync',()=>{
  for(const bodyPart of ['arm','leg'])for(const side of [-1,1]){
    const {crowd:c,a}=fixture()
    const sample=()=>{
      const parts=c.build(view)
      const face=parts.find(m=>m.shape==='face').p.clone()
      assert.ok(pedestrianHead(a,vec()).distanceTo(face)<.001)
      const hands=parts.filter(m=>m.shape==='handLeft'||m.shape==='handRight').map(m=>m.p.clone())
      return {face,hands}
    }
    const before=sample()
    const hit={person:a,p:a.p.clone().add(vec(side*.1,.6,0)),bodyPart}
    resolveContact(c,hit,vec(0,0,-1),bodyPart==='arm'?1.45:3.8,'auto')
    const initial=sample()
    assert.ok(before.face.distanceTo(initial.face)<.001)
    for(let i=0;i<2;i++)assert.ok(before.hands[i].distanceTo(initial.hands[i])<.001)
    let last=initial.face,drop=0
    for(let i=1;i<=35;i++){
      c.step(dt,eye)
      const {face,hands}=sample()
      assert.ok(face.distanceTo(last)<.12)
      last=face
      drop=Math.max(drop,before.face.y-face.y)
      if(i===18&&bodyPart==='arm')assert.ok(hands[0].distanceTo(hands[1])<.23)
      if(i===35&&bodyPart==='leg'){
        const contact=c.personRay(eye,face.clone().sub(eye).normalize(),8)
        assert.ok(contact?.person===a&&contact.bodyPart==='head')
      }
    }
    assert.ok(bodyPart==='leg'?drop>.42:drop>.08&&drop<.30)
    assert.ok(!a.reactionPose&&!a.dead)
  }
})
