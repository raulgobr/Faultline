import {test} from 'node:test'
import assert from 'node:assert/strict'
import {vec,quat,seeded} from '../src/game/common.js'
import {CrowdRig} from '../src/game/crowd-model.js'
import {BodyPool,BONE,BONES,FLOATS,ABOUT,memory} from '../src/game/crowd-bones.js'
import {Library} from '../src/render/people-model.js'
import {wardrobe} from '../src/game/wardrobe.js'
import {outfit} from '../src/game/crowd-outfit.js'
import {Crowd} from '../src/game/crowd.js'
import {Score} from '../src/game/score.js'
import {displayWalk} from '../src/game/crowd-motion.js'
import {peopleBody} from './helpers/people-body.js'
import {smallArena,smallView} from './helpers/scene.js'

// Whoever is further away gets a new pose only now and then. In between every
// joint goes on at its last speed.
const {json,data}=peopleBody(),library=new Library(json,data),DT=1/60
function walker(seed,more={}){
  const a={id:seed,role:'civilian',p:vec(0,.02,0),face:vec(0,0,1),v:vec(),aim:vec(0,0,1),nozzle:vec(),speed:1.4,phase:.7*seed,pending:0,panic:0,recover:0,
    figure:memory(),style:{...wardrobe('civilian',seeded(seed*7919)),bag:0},...more}
  Object.assign(outfit(a.style,'civilian'),{hat:null,vest:0,kit:0})
  return a
}
// One rig that counts how often it had to work out a pose.
class Studio{
  constructor(){this.pool=new BodyPool();this.rig=new CrowdRig();this.time=1;this.poses=0
    const {rig}=this,face=rig.face.bind(rig)
    rig.face=(...all)=>{this.poses++;return face(...all)}}
  picture(people,lod,gap){
    const {pool,rig}=this
    rig.begin()
    pool.begin(library,this.time)
    rig.bodies=pool
    pool.group(0,lod)
    for(const a of people){
      a.figure.gap=gap*gap
      rig.draw(a,lod,a)
    }
    rig.bodies=null
    this.time+=DT
    return pool
  }
}
// The height of a pixel at that distance, in the window of the player.
const pixel=gap=>2*gap*Math.tan(36*Math.PI/180)/922
const walk=(people,dt=DT)=>{for(const a of people){a.p.z+=a.speed*dt;a.phase+=dt*6.2}}
const place=(pool,row,bone,out=vec())=>out.fromArray(pool.rows,row*FLOATS+BONE[bone]*8)

test('The further away somebody is, the longer a pose serves',()=>{
  const share=(lod,gap)=>{
    const studio=new Studio(),people=Array.from({length:20},(_,i)=>walker(i+1))
    for(let i=0;i<120;i++){studio.picture(people,lod,gap);walk(people)}
    return studio.poses/(120*20)
  }
  assert.equal(share(0,6),1,'close by in every picture')
  const [near,mid,far]=[share(1,13),share(1,30),share(2,110)]
  assert.ok(near<.7&&near>.3,'at 13 m '+near)
  assert.ok(mid<near-.08,'at 30 m '+mid)
  assert.ok(far<.27,'at 110 m '+far)
})

test('In between every joint goes on where a new pose would have put it',()=>{
  const a=vec(),b=vec()
  for(const [lod,gap,speed,mean,most] of [[1,13,1.4,.1,1.2],[1,30,1.4,.1,1.2],[1,30,4.5,.35,2.2],[2,60,1.4,.1,1.2],[2,110,1.4,.1,1.2],[2,110,4.5,.35,2.2]]){
    const people=Array.from({length:12},(_,i)=>walker(i+1,{speed})),twins=people.map(p=>({...p,figure:memory()}))
    const held=new Studio(),exact=new Studio(),off=[]
    for(let i=0;i<90;i++){
      const shown=held.picture(people,lod,gap)
      // A pose without a time to serve is a new one every picture.
      for(const [k,t] of twins.entries())Object.assign(t,{p:people[k].p,phase:people[k].phase}).figure.hold=0
      const wanted=exact.picture(twins,lod,gap)
      if(i>5)for(let k=0;k<people.length;k++)for(const bone of BONES)off.push(place(shown,k,bone,a).distanceTo(place(wanted,k,bone,b))/pixel(gap))
      walk(people)
    }
    const average=off.reduce((s,x)=>s+x,0)/off.length,worst=off.sort((x,y)=>x-y)[off.length*.99|0]
    assert.ok(exact.poses===90*12&&held.poses<exact.poses*.8,'new poses '+held.poses)
    assert.ok(average<mean&&worst<most,`at ${gap} m and ${speed} m/s ${average.toFixed(3)} pixels on average, one in a hundred over ${worst.toFixed(2)}`)
  }
})

test('A foot on the ground stays there while the body goes on',()=>{
  // Everything about this pose moves along with the body, except its feet.
  const step=side=>({side,height:0,lift:0,pitch:0,along:0,turn:0}),a=walker(3,{speed:0,phase:0,feet:[step(-.09),step(.09)]})
  const held=new Studio(),exact=new Studio(),twin={...a,figure:memory()}
  let between=0
  for(let i=0;i<20;i++){
    const before=held.poses,shown=place(held.picture([a],1,20),0,'footR').z
    twin.figure.hold=0
    const wanted=place(exact.picture([twin],1,20),0,'footR').z
    if(held.poses===before){
      between++
      assert.ok(Math.abs(shown-wanted)<.002&&shown<a.p.z*.1,`${shown.toFixed(3)} instead of ${wanted.toFixed(3)}`)
    }
    a.p.z+=1.2*DT
    for(const f of a.feet)f.along-=1.2*DT/a.style.size
  }
  assert.ok(between>5,'pictures in between '+between)
})

test('Whoever carries a thing in the hand or a hat is posed in every picture, a bag moves along',()=>{
  const count=(change,lod=1)=>{
    const studio=new Studio(),a=walker(5)
    change(a)
    let parts=null
    for(let i=0;i<30;i++){
      studio.picture([a],lod,20)
      parts??=studio.rig.count
      assert.equal(studio.rig.count,parts,'nothing flickers')
      walk([a])
    }
    return studio.poses
  }
  assert.ok(count(()=>{})<20)
  assert.ok(count(a=>{a.style.bag=0x334455})<20)
  assert.equal(count(a=>{Object.assign(a.style.outfit,{hat:'cap',hatColor:0x223344})}),30)
  // A bag that is not shown does not stand for a thing that is.
  assert.equal(count(a=>{a.style.bag=0x334455;Object.assign(a.style.outfit,{civilian:false,hat:'cap',hatColor:0x223344})}),30)
  // The bag stays at the same place of the back.
  const studio=new Studio(),a=walker(5),q=quat(),off=vec(),first=vec()
  a.style.bag=0x334455
  for(let i=0;i<30;i++){
    const pool=studio.picture([a],1,20),[bag]=studio.rig.parts,o=BONE.chest*8
    off.copy(bag.p).sub(place(pool,0,'chest')).applyQuaternion(q.fromArray(pool.rows,o+4).normalize().conjugate())
    if(!i)first.copy(off)
    assert.ok(off.distanceTo(first)<.004,'bag moves by '+off.distanceTo(first))
    walk([a])
  }
})

test('A blow, a fall or a weapon ends the wait at once, and a body at rest waits at any distance',()=>{
  const studio=new Studio(),a=walker(4)
  for(let i=0;i<9;i++){studio.picture([a],2,140);walk([a])}
  const {rig}=studio,fallen=[]
  rig.close=(close=>function(p,...rest){if(p.dead)fallen.push(studio.time);return close.call(this,p,...rest)})(rig.close)
  a.dead=true;a.deathAge=.1;a.fallDir=vec(0,0,1)
  for(let i=0;i<6;i++){studio.picture([a],2,140);a.deathAge+=DT}
  assert.equal(fallen.length,6,'falls in every picture')
  // At rest: nothing but time goes by until something wakes the body.
  a.deathAge=5;a.deathGroundAge=4
  const rest={ground:null}
  Object.defineProperty(a,'ragdoll',{value:rest,configurable:true})
  assert.ok(rig.lasts(a,0)>.05&&rig.lasts(a,2)>.05)
  assert.equal(rig.lasts({...a,ragdoll:rest,carried:{deck:null}},0),0,'on a stretcher')
  rest.ground={}
  assert.equal(rig.lasts(a,2),0)
  assert.equal(rig.lasts({...walker(1),aiming:true,role:'patrol'},2),0)
  assert.equal(rig.lasts({...walker(1),recover:.4},2),0)
  assert.equal(rig.lasts(walker(1),0),0)
})

test('A held pose still tells what has changed about the person since, and takes no new memory',()=>{
  const studio=new Studio(),people=[walker(1),walker(2)]
  for(let i=0;i<8;i++){studio.picture(people,2,120);walk(people)}
  const {at,pace}=people[0].figure
  for(let i=0;i<60;i++){
    const pool=studio.picture(people,2,120)
    walk(people)
    if(i)assert.equal(pool.rows[ABOUT.BEFORE*8+3],0,'knows its last row')
    assert.equal(pool.rows[FLOATS+ABOUT.COAT*8+3],people[1].style.coat)
  }
  assert.ok(at instanceof Float32Array&&people[0].figure.at===at&&people[0].figure.pace===pace)
})

test('In a street half the people serve again, all where they really are, and a cut ends that',()=>{
  const arena=smallArena({score:new Score(),cars:[]}),crowd=arena.crowd=new Crowd(arena),{rig}=crowd,at=vec()
  while(crowd.people.length)crowd.remove(crowd.people.length-1)
  crowd.refreshBins()
  // Seventeen metres away and further, beyond the level with a pose per picture.
  for(let i=0;i<9;i++)Object.assign(crowd.add(vec(i%3-1,.02,-2-(i/3|0)*6)).style,{bag:0})
  for(const a of crowd.people)Object.assign(outfit(a.style,'civilian'),{hat:null,phone:0})
  const view=smallView({eye:vec(0,1.7,24),aspect:16/9,alpha:1,people:library})
  let poses=0
  const face=rig.face.bind(rig)
  rig.face=(...all)=>{poses++;return face(...all)}
  const picture=(more={})=>{
    crowd.step(DT,view.eye,{p:view.eye})
    poses=0
    crowd.build(Object.assign(view,{resetMotion:false},more))
    return poses
  }
  const shown=picture()
  assert.ok(shown>=7,'people in view '+shown)
  picture()
  let sum=0
  for(let i=0;i<24;i++){
    sum+=picture()
    for(let row=0;row<crowd.bodies.count;row++){
      const a=crowd.bodies.people[row],hip=place(crowd.bodies,row,'pelvis'),{p}=displayWalk(a,view,crowd.dt,1,null)
      assert.ok(Math.hypot(hip.x-p.x,hip.z-p.z)<.09&&hip.y-p.y>.7&&hip.y-p.y<1.15,'hips over the feet '+at.subVectors(hip,p).toArray())
    }
  }
  assert.ok(sum<24*shown*.75,`${sum} poses for ${24*shown} people`)
  assert.equal(picture({resetMotion:true}),crowd.bodies.count,'new poses after a cut')
})
