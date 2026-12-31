import test from 'node:test'
import assert from 'node:assert/strict'
import {Crowd} from '../src/game/crowd.js'
import {Score} from '../src/game/score.js'
import {makeTower} from '../src/game/district.js'
import {floorPlan} from '../src/game/floor-plan.js'
import {furnishStorey} from '../src/game/furnish.js'
import {resolveContact} from '../src/game/outcomes.js'
import {fireShell} from '../src/game/shotgun.js'
import {H,seeded,vec,quat} from '../src/game/common.js'
import {smallArena,smallView} from './helpers/scene.js'
import {guest} from './helpers/visitor.js'

// Look at a storey once, so that its residents take their seats.
const seat=(crowd,eye)=>crowd.build(smallView({eye,q:quat(),fov:80,aspect:16/9,alpha:1,people:null}))
// One office storey that stands open, without the walls of the physics.
function office(){
  const f=2,tower=makeTower(28,-28,5,5,6,0,seeded(3),7),events=[]
  const arena=smallArena({score:new Score(),cars:[],emit:(...e)=>events.push(e)})
  tower.shapeCache=new Map()
  arena.city.towers=[tower]
  const crowd=arena.crowd=new Crowd(arena),plan=floorPlan(tower),floor=tower.base+f*H,made=furnishStorey(tower,f,plan)
  // From behind all of them, so that everybody is in view.
  const eye=vec(tower.x,floor+1.64,Math.max(...made.seats.map(s=>s.p.z))+1.2)
  while(crowd.people.length)crowd.remove(crowd.people.length-1)
  crowd.refreshBins()
  const storey={b:tower,f,plan,row:tower.rows[f],made,version:1}
  arena.storeys=[storey]
  arena.inside={tower,floor:f}
  const run=(seconds,each)=>{for(let i=0;i<seconds*60;i++){crowd.step(1/60,eye);each?.()}}
  run(1/60)
  seat(crowd,eye)
  return {arena,crowd,tower,storey,floor,eye,events,run,sitting:storey.tenants.filter(t=>t.seat.on)}
}
// A level ray at one of them, from 1.4 metres in front of the seat.
const ahead=(t,height,aside=0)=>{
  const dir=vec(-Math.sin(t.seat.yaw),0,-Math.cos(t.seat.yaw)),origin=t.seat.p.clone().add(vec(dir.z*aside,height,-dir.x*aside))
  return [origin.addScaledVector(dir,-1.4),dir]
}
const shoot=(crowd,t,height,aside=0,power=3.8)=>{
  const [origin,dir]=ahead(t,height,aside),hit=crowd.personRay(origin,dir,4)
  assert.ok(hit,'the shot meets nobody')
  resolveContact(crowd,hit,dir,power,'auto')
  return hit.person
}
const heights=({p},floor)=>[...p].filter((_,i)=>i%3===1).map(y=>y-floor)

test('somebody shot at a desk dies as a person of the crowd, and falls from the chair to the floor of the storey',()=>{
  const {crowd,tower,storey,floor,run,sitting:[t]}=office(),{style}=t.pose,before=storey.tenants.length
  const a=shoot(crowd,t,1)
  assert.ok(a.dead&&crowd.people.includes(a))
  assert.ok(a.style===style&&a.resident===t.resident&&a.indoor===tower)
  assert.equal(t.resident.status,'dead')
  assert.ok(storey.tenants.length===before-1&&!storey.tenants.includes(t))
  const hips=(a.ragdoll.body.p[1]+a.ragdoll.body.p[4])/2-floor
  assert.ok(hips>.4&&hips<.75,'the fall starts on the chair, not at '+hips.toFixed(2))
  run(4)
  const all=heights(a.ragdoll.body,floor)
  assert.ok(Math.min(...all)>-.06&&Math.max(...all)<1,'lies between '+Math.min(...all).toFixed(2)+' and '+Math.max(...all).toFixed(2))
  assert.ok(Math.hypot(a.p.x-t.seat.p.x,a.p.z-t.seat.p.z)<1.6)
})
test('a look along the barrel finds a resident and changes nobody',()=>{
  const {crowd,storey,sitting:[t]}=office(),before=storey.tenants.length
  for(let i=0;i<20;i++){
    const hit=crowd.personRay(...ahead(t,1),4)
    assert.ok(hit&&hit.dist>1&&hit.dist<1.7&&hit.bodyPart==='torso')
  }
  assert.ok(crowd.personRay(ahead(t,1)[0],ahead(t,1)[1].negate(),4)===null,'nobody sits behind the muzzle')
  assert.ok(crowd.people.length===0&&storey.tenants.length===before&&t.resident.status!=='dead')
})
test('a round in the leg brings somebody down for good, and nobody wounded walks about in the house',()=>{
  const {crowd,tower,floor,run,sitting:[t]}=office(),a=shoot(crowd,t,.5,.14)
  assert.ok(!a.dead&&a.injury.severity===3)
  let highest=0
  run(14,()=>{if(a.ragdoll&&crowd.time>4)highest=Math.max(highest,...heights(a.ragdoll.body,floor))})
  assert.ok(!a.dead&&a.down>0&&a.indoor===tower)
  assert.ok(highest<1.2,'the head came up to '+highest.toFixed(2))
  assert.ok(Math.abs(a.p.y-floor)<.05&&Math.hypot(a.p.x-t.seat.p.x,a.p.z-t.seat.p.z)<2.5)
  assert.ok(!crowd.fallen.includes(a),'nobody runs in from the street to kneel there')
})
test('the others scream once and get down behind their chairs',()=>{
  const {crowd,storey,eye,events,run,sitting:[t,other]}=office(),screams=()=>events.filter(e=>e[0]==='panic').length
  assert.ok(storey.tenants.every(t=>!t.pose.figure.brace))
  shoot(crowd,t,1)
  assert.equal(screams(),1)
  shoot(crowd,other,1)
  assert.equal(screams(),1)
  for(let i=0;i<8;i++){
    run(.2)
    seat(crowd,eye)
  }
  assert.ok(storey.tenants.length>1&&storey.tenants.every(t=>t.lost||t.pose.figure.brace===1&&t.pose.seated===0))
})
test('a shot that hits nobody frightens the storey, one in the street below does not',()=>{
  const {crowd,storey,eye,events}=office()
  crowd.event('shotgun',eye.clone().setY(1.6),1,vec(0,0,-1))
  assert.ok(!events.some(e=>e[0]==='panic'))
  crowd.event('shotgun',eye,1,vec(0,0,-1))
  assert.ok(events.some(e=>e[0]==='panic')&&storey.alarm<=crowd.time)
})
test('a blast in the room kills those in reach, and a wall between shields them',()=>{
  const near=t=>t.seat.p.clone().add(vec(.8,.9,.6)),radius=4
  {
    const {arena,crowd,storey,sitting:[t]}=office()
    arena.physics={ray:()=>({dist:.2})}
    crowd.impact(near(t),radius,8,null)
    assert.ok(crowd.people.length===0&&storey.tenants.includes(t))
  }
  const {crowd,storey,sitting:[t]}=office(),p=near(t),far=storey.tenants.filter(t=>t.seat.p.distanceTo(p)>radius*2)
  const dead=crowd.impact(p,radius,8,null)
  assert.ok(dead>0&&t.resident.status==='dead'&&!storey.tenants.includes(t))
  assert.ok(crowd.people.length>=dead&&far.length>0&&far.every(t=>storey.tenants.includes(t)))
})
test('a ray in another storey asks nobody, and one without an open storey costs nothing',()=>{
  const {arena,crowd,storey,sitting:[t]}=office(),[origin,dir]=ahead(t,1)
  let asked=0
  const seats=storey.tenants
  Object.defineProperty(storey,'tenants',{get(){asked++;return seats},set(){}})
  assert.ok(crowd.personRay(origin.clone().setY(origin.y-H),dir,40)===null&&asked===0)
  arena.storeys=[]
  assert.ok(crowd.personRay(origin,dir,4)===null&&asked===0)
})

// With the walls, the furniture and the weapons of the game.
function visit(t,index,f,fits){
  const v=guest(index,f,fits),{arena,b,him}=v,crowd=arena.crowd=new Crowd(arena)
  t.after(()=>arena.dispose())
  while(crowd.people.length)crowd.remove(crowd.people.length-1)
  crowd.refreshBins()
  crowd.step(1/60,him.eye)
  seat(crowd,him.eye)
  const s=arena.storeys.find(s=>s.b===b&&s.f===f),floor=b.base+f*H
  const run=(seconds,each)=>{
    for(let i=0;i<seconds*60;i++){
      crowd.step(1/60,him.eye)
      arena.physics.step()
      each?.()
    }
  }
  return {arena,crowd,s,floor,run}
}
test('a shell through the back of an office chair brings down whoever sits on it, and the chair rolls away',t=>{
  const {arena,crowd,s,floor,run}=visit(t,21,3,r=>r.use==='office'),yaw=t=>vec(Math.sin(t.seat.yaw),0,Math.cos(t.seat.yaw))
  // The first one with two metres of free floor behind the chair.
  const from=t=>t.seat.p.clone().setY(floor+1.3).addScaledVector(yaw(t),-1.9),way=t=>t.seat.p.clone().setY(floor+.9).sub(from(t)).normalize()
  const who=s.tenants.find(t=>{const hit=arena.physics.ray(from(t),way(t),1.9,null,true);return hit?.dist>1.2&&hit.fitting?.thing})
  assert.ok(who,'nobody with a free back')
  const eye=from(who),aim=way(who)
  arena.cooldowns[8]=0
  fireShell(arena,eye,aim)
  const a=crowd.people.find(a=>a.resident===who.resident)
  assert.ok(a?.dead,'the shell did nothing')
  assert.ok(who.chair?.body,'the chair is loose')
  const start=a.p.clone()
  run(4)
  const all=heights(a.ragdoll.body,floor)
  assert.ok(Math.min(...all)>-.08&&Math.max(...all)<1.25&&start.distanceTo(a.p)<3)
})
test('whoever is hit on a sofa slides off it or stays on the cushion, but never sinks into it',t=>{
  const {crowd,s,floor,run}=visit(t,26,2),list=s.tenants.filter(t=>t.seat.on===.42).slice(0,3)
  let hits=0
  for(const t of list){
    // As if nobody had been hit before.
    s.alarm=Infinity
    const [origin,dir]=ahead(t,1),hit=crowd.personRay(origin,dir,1.6)
    if(!hit?.tenant)continue
    hits++
    resolveContact(crowd,hit,dir,3.8,'auto')
    const {sofa}=t,{p}=hit.person.ragdoll.body,face=vec(Math.sin(t.seat.yaw),0,Math.cos(t.seat.yaw))
    assert.ok(sofa,'no sofa below the seat')
    let deepest=0
    run(3,()=>{
      for(const j of [0,3,42,45]){
        const x=p[j]-sofa.p.x,z=p[j+2]-sofa.p.z,along=x*face.x+z*face.z,side=x*face.z-z*face.x
        if(Math.abs(along)<sofa.s.z/2-.12&&Math.abs(side)<sofa.s.x/2-.12)deepest=Math.max(deepest,.42-(p[j+1]-floor))
      }
    })
    assert.ok(deepest<.12,'sank '+deepest.toFixed(2)+' m into the sofa')
  }
  assert.ok(hits>1,'hit on a sofa: '+hits)
})
