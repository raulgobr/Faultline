import test from 'node:test'
import assert from 'node:assert/strict'
import {Crowd} from '../src/game/crowd.js'
import {Score} from '../src/game/score.js'
import {makeTower} from '../src/game/district.js'
import {floorPlan} from '../src/game/floor-plan.js'
import {furnishStorey} from '../src/game/furnish.js'
import {resolveContact,rescue} from '../src/game/outcomes.js'
import {severity} from '../src/game/wounded.js'
import {fireShell} from '../src/game/shotgun.js'
import {bladeRay,advanceMelee} from '../src/game/melee.js'
import {breakAway} from '../src/game/crowd-blast.js'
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

// The test runner keeps what it calls after a test. A function that knows its city
// would keep all of them in memory, so this one only knows the list.
const cities=[]
const leave=()=>{while(cities.length)cities.pop().dispose()}
// With the walls, the furniture and the weapons of the game.
function visit(t,index,f,fits){
  const v=guest(index,f,fits),{arena,b,him}=v,crowd=arena.crowd=new Crowd(arena)
  cities.push(arena)
  t.after(leave)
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
    const sofa=t.sofa?.solid,{p}=hit.person.ragdoll.body,face=vec(Math.sin(t.seat.yaw),0,Math.cos(t.seat.yaw))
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
test('a sword finds somebody at a desk, whatever the stroke brushes on its way',t=>{
  const {arena,crowd,s,floor}=visit(t,21,3,r=>r.use==='office')
  let strokes=0,brushed=0
  for(const who of [...s.tenants]){
    const aim=who.seat.p.clone().setY(floor+1),yaw=who.seat.yaw+(strokes%2?1.6:-1.6)
    const eye=who.seat.p.clone().add(vec(Math.sin(yaw)*1.4,1.62,Math.cos(yaw)*1.4)),dir=aim.sub(eye).normalize()
    if(bladeRay(arena,eye,dir,2.25)?.person!==who.pose)continue
    strokes++
    s.alarm=Infinity
    // The edges of the stroke are where it meets a screen or a wall first.
    const side=vec(-dir.z,0,dir.x).normalize()
    if([-.79,-.6,.6,.79].some(k=>{const hit=bladeRay(arena,eye,dir.clone().addScaledVector(side,k).normalize(),2);return hit&&!hit.person}))brushed++
    arena.melee=null
    arena.cooldowns[5]=0
    for(let i=0;i<40;i++)advanceMelee(arena,eye,dir,5,!i,1/60)
    assert.ok(crowd.people.some(a=>a.resident===who.resident),'the stroke ended before it reached them')
  }
  assert.ok(strokes>2&&brushed>0,strokes+' strokes, '+brushed+' of them past something')
})
test('whoever sits in a bay that breaks away falls with it, the others stay',()=>{
  const {arena,crowd,tower,storey,floor,run,sitting}=office(),[t]=sitting,rest=storey.tenants.filter(a=>a.bay!==t.bay)
  arena.crowd=crowd
  const together=storey.tenants.filter(a=>a.bay===t.bay)
  tower.rows[storey.f-1].tiles[t.bay].alive=false
  storey.version++
  breakAway(crowd,storey)
  assert.ok(together.every(t=>t.person?.dead&&t.resident.status==='dead'))
  assert.ok(rest.length>0&&rest.every(t=>storey.tenants.includes(t)&&!t.person))
  run(3)
  assert.ok(Math.max(...heights(t.person.ragdoll.body,floor))<-1.5,'still up there')
  // The walls of another bay go, its floor stays.
  const other=rest.find(t=>t.seat.on)
  storey.row.tiles[other.bay].alive=false
  storey.version++
  breakAway(crowd,storey)
  assert.ok(other.person&&!other.person.dead&&other.person.injury.severity===3)
  breakAway(crowd,storey)
  assert.ok(crowd.people.length===new Set(crowd.people.map(a=>a.resident)).size)
})
test('a blast also takes those whom nobody has looked at yet, and their bodies are real',()=>{
  const {arena,crowd,tower,storey,run}=office()
  // The storey above has just been furnished, and was never drawn.
  const f=storey.f+1,plan=floorPlan(tower,f),above={b:tower,f,plan,row:tower.rows[f],made:furnishStorey(tower,f,plan),version:1}
  arena.storeys=[storey,above]
  const {p}=above.made.seats[0]
  assert.ok(crowd.impact(p.clone().add(vec(.5,.8,.5)),9,8,null)>2)
  run(1)
  const bodies=crowd.people.filter(a=>a.ragdoll)
  assert.ok(bodies.length>2&&bodies.every(a=>a.ragdoll.body.p.every(Number.isFinite)&&Number.isFinite(a.p.x+a.p.y+a.p.z)))
})
test('a chest wound of somebody on a chair is on the chest, and so is that of somebody behind it',()=>{
  const {crowd,storey,eye,run,sitting:[t]}=office(),chest=t=>.98*t.pose.style.size
  const a=shoot(crowd,t,chest(t))
  assert.ok(a.wounds.at(-1).bone===2||a.wounds.at(-1).bone===1,'bone '+a.wounds.at(-1).bone)
  for(let i=0;i<6;i++){
    run(.2)
    seat(crowd,eye)
  }
  const other=storey.tenants.find(t=>t.seat.on&&t.pose.figure.brace===1),{size}=other.pose.style
  resolveContact(crowd,{tenant:other,p:other.pose.p.clone().add(vec(0,.8*size,0)),bodyPart:'torso',dist:1},vec(0,0,1),3.8,'auto')
  assert.ok(other.person.wounds.at(-1).bone===2)
})
const hips=({ragdoll:{body:{p}}})=>vec((p[0]+p[3])/2,(p[1]+p[4])/2,(p[2]+p[5])/2)
const graze=(crowd,a)=>resolveContact(crowd,{person:a,p:a.p.clone().setY(a.p.y+.3),bodyPart:'arm'},vec(0,0,1),2.4,'katana')
test('a second light cut does not put a wounded resident back on the chair',()=>{
  const {crowd,run,sitting:[t]}=office(),[origin,dir]=ahead(t,1),hit=crowd.personRay(origin,dir,4)
  resolveContact(crowd,{...hit,bodyPart:'arm'},dir,2.4,'katana')
  const a=t.person
  assert.ok(!a.dead&&a.injury.severity===3)
  run(3)
  const before=hips(a)
  graze(crowd,a)
  assert.ok(hips(a).distanceTo(before)<.05,'the body jumped '+hips(a).distanceTo(before).toFixed(2)+' m')
  assert.ok(crowd.wounded.filter(b=>b===a).length<=1)
  run(1)
  assert.ok(crowd.falls.moving.size<=1)
})
test('a resident who was helped to their feet in the street falls there when hit again',()=>{
  const {crowd,tower,run,sitting:[t]}=office(),a=shoot(crowd,t,.5,.14),dx=tower.x+30-a.p.x,dy=-a.p.y
  run(2)
  // As if the storey had broken and they had come down outside.
  a.ragdoll.body.shift(dx,dy,0)
  a.p.x+=dx
  run(2)
  assert.ok(!a.indoor&&!a.dead)
  assert.ok(rescue(crowd,a))
  run(38)
  assert.ok(!a.dead&&!a.ragdoll,'still on the ground')
  const {x,z}=a.p
  crowd.kill(a,vec(0,0,1),3.8,{weapon:'auto',variant:null,bodyPart:'torso',point:a.p.clone().setY(a.p.y+1.2)})
  assert.ok(Math.hypot(hips(a).x-x,hips(a).z-z)<.5&&hips(a).y<1.3,'the body is back in the house')
})
test('somebody laid down without a calculated fall drops when the floor below them breaks',()=>{
  const {crowd,tower,storey,floor,sitting:[t]}=office(),far=vec(tower.x+130,2,tower.z)
  crowd.eye.copy(far)
  const a=shoot(crowd,t,.5,.14),run=n=>{for(let i=0;i<n*60;i++)crowd.step(1/60,far)}
  assert.ok(a.ragdoll&&!a.ragdoll.ground&&!a.dead)
  run(1.5)
  assert.ok(Math.abs(hips(a).y-floor)<.4)
  tower.rows[storey.f-1].tiles[t.bay].alive=false
  run(3)
  assert.ok(hips(a).y<floor-2,'hangs '+(hips(a).y-floor).toFixed(2)+' m from where the floor was')
})
test('the dead of a house leave room for the living, and its wounded are not those of the street',()=>{
  const {crowd,tower,storey,run}=office(),{indoors}=crowd,list=[...storey.tenants]
  for(const t of list)resolveContact(crowd,{tenant:t,p:t.pose.p.clone().add(vec(0,.9,0)),bodyPart:'leg',dist:1},vec(0,0,1),3.8,'auto')
  assert.ok(list.length>8&&list.every(t=>t.person.injury.severity===3)&&crowd.indoors===indoors+list.length)
  const a=crowd.add(vec(tower.x+30,0,0))
  a.trait=.9
  assert.equal(severity(crowd,a,true),3)
  for(const t of list)crowd.kill(t.person,vec(0,0,1),3)
  assert.equal(crowd.indoors,indoors)
  run(1)
  for(const t of list)crowd.remove(crowd.people.indexOf(t.person))
  assert.equal(crowd.indoors,indoors)
})
test('nobody stays lying on the cushion of a sofa that is no longer there',t=>{
  const {arena,crowd,s,floor,run}=visit(t,26,2)
  let lying=null
  for(const who of s.tenants.filter(t=>t.seat.on===.42)){
    s.alarm=Infinity
    const [origin,dir]=ahead(who,1),hit=crowd.personRay(origin,dir,1.6)
    if(hit?.tenant!==who)continue
    resolveContact(crowd,hit,dir,3.8,'auto')
    run(4)
    if(hips(who.person).y>floor+.4)lying??=who
  }
  assert.ok(lying,'nobody stayed on a sofa')
  const box=lying.sofa.solid??lying.sofa,piece=s.goods.find(piece=>piece.solid===box)
  piece.gone=true
  arena.indoors.refresh(s)
  run(3)
  assert.ok(hips(lying.person).y<floor+.32,'hips '+(hips(lying.person).y-floor).toFixed(2)+' m above the floor')
})
test('blood on the floor of a storey lies on its boards and rugs, not below them',t=>{
  const {crowd,s,floor,run}=visit(t,26,2),list=s.tenants.filter(t=>t.seat.on===.42).slice(0,3)
  for(const who of list)resolveContact(crowd,{tenant:who,p:who.pose.p.clone().add(vec(0,.95,0)),bodyPart:'torso',dist:1},vec(0,0,1),3.8,'auto')
  run(8)
  const flat=crowd.blood.marks.filter(m=>m.indoor),covers=s.parts.filter(a=>a.s.y<.05&&a.p.y>floor-.02&&a.p.y<floor+.06)
  assert.ok(flat.length>=list.length&&covers.length>0)
  for(const m of flat){
    const back=new Map(covers.map(a=>[a,m.p.clone().sub(a.p).applyQuaternion(a.q.clone().conjugate())]))
    const top=Math.max(0,...covers.filter(a=>Math.abs(back.get(a).x)<a.s.x/2&&Math.abs(back.get(a).z)<a.s.z/2).map(a=>a.p.y+a.s.y/2-floor))
    assert.ok(m.p.y-floor>top+.004&&m.p.y-floor<top+.04,'a mark at '+(m.p.y-floor).toFixed(3)+' on a floor at '+top.toFixed(3))
  }
})
