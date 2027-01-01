import test from 'node:test'
import assert from 'node:assert/strict'
import {Arena} from '../src/game/arena.js'
import {Physics,stepSize as dt} from '../src/game/physics.js'
import {quat,vec} from '../src/game/common.js'
import {WATER,onLand} from '../src/game/world.js'
import {boatParts,vessels} from '../src/game/boats.js'
import {dressed} from '../src/game/ship-look.js'
import {FleetView} from '../src/game/fleet-view.js'
import {boatShot} from '../src/game/boat-damage.js'
import {ram} from '../src/game/held-impact.js'
import {DESTRUCTION} from '../src/game/score.js'
import {DustFeed} from '../src/game/dust-feed.js'
import {attachGrapple,followGrapple} from '../src/game/grapple.js'

await Physics.ready()

const FERRY=0,LAUNCH=1,TUG=2
function harbour(t){
  const cues=[],arena=new Arena('free',(kind,p,size,dir,obj)=>cues.push({kind,p,size,obj}))
  t.after(()=>arena.dispose())
  const eye=vec(0,900,0),dir=vec(0,-1,0)
  const run=(seconds,input={})=>{
    for(let i=Math.round(seconds/dt);i>0;i--)arena.step(dt,{origin:eye,dir,...input})
  }
  run(dt)
  return {arena,cues,run,eye,dir}
}
// A place on the south promenade and the line from there to a boat, with the
// lead that a projectile of this speed needs.
function shore(boat,speed=Infinity,height=1.4){
  const origin=vec(boat.p.x+30,2.6,233),to=boat.p.clone().setY(WATER+height)
  if(speed<Infinity)to.addScaledVector(boat.v,origin.distanceTo(to)/speed)
  return {origin,dir:to.sub(origin).normalize()}
}
const broken=boat=>boat.maxHp-boat.hp

test('rays from the shore meet every boat where it is drawn',t=>{
  const {arena,run}=harbour(t)
  assert.equal(arena.boats.length,vessels.length)
  run(3)
  const boat=arena.boats[FERRY],{origin,dir}=shore(boat)
  for(const hit of [arena.physics.ray(origin,dir,400,null,true),arena.physics.responseRay(origin,dir,400)]){
    assert.ok(hit?.obj===boat)
    assert.ok(Math.abs(hit.p.z-boat.p.z)<6.5)
  }
  // Far out as well, from above the water.
  for(const other of arena.boats){
    const above=other.p.clone().add(vec(40,110,60)),hit=arena.physics.ray(above,other.p.clone().sub(above).normalize(),400)
    assert.ok(hit?.obj===other,'boat '+other.index)
  }
  // Nobody can carry a ferry away.
  assert.equal(arena.grab(origin,dir),false)
  assert.ok(!arena.held&&!boat.active)
})

test('a bolt from the shore damages a passing ferry and sets it on fire',t=>{
  const {arena,cues,run}=harbour(t),boat=arena.boats[FERRY],before=boat.parts.length
  const {origin,dir}=shore(boat,156)
  arena.step(dt,{origin,dir,weapon:0,fire:true})
  run(1.2)
  assert.ok(broken(boat)>25&&broken(boat)<60,'lost '+broken(boat))
  assert.ok(boat.loose&&boat.afloat,'one bolt does not sink a ferry')
  assert.ok(boat.parts.length!==before,'the damage can be seen')
  assert.ok(arena.strikes.some(s=>s.direct)||cues.some(c=>c.kind==='blast'))
  assert.ok(arena.score.total>0&&!arena.score.counts.boat)
  arena.cooldowns[0]=0
  const again=shore(boat,156)
  arena.step(dt,{origin:again.origin,dir:again.dir,weapon:0,fire:true})
  run(1.2)
  assert.ok(boat.fires.length>0&&cues.some(c=>c.kind==='fire'&&c.obj===boat.fires[0]))
})

test('the machine gun needs many rounds for a ferry and fewer for a launch',t=>{
  const {arena,run}=harbour(t),need=[]
  for(const i of [FERRY,LAUNCH]){
    const boat=arena.boats[i]
    let rounds=0
    while(boat.afloat&&rounds<80){
      const from=boat.p.clone().add(vec(0,14,-55)),dir=boat.p.clone().setY(WATER+1.2).addScaledVector(boat.v,.16).sub(from).normalize()
      arena.projectiles.push({kind:'auto',p:from,v:dir.multiplyScalar(371),life:1.26})
      rounds++
      run(.12)
    }
    need.push(rounds)
  }
  assert.ok(need[0]>=12&&need[0]<=40,'ferry '+need[0])
  assert.ok(need[1]>=4&&need[1]<=14,'launch '+need[1])
})

test('the arc cutter burns through a hull and never frees it from its course',t=>{
  const {arena,run}=harbour(t),boat=arena.boats[FERRY]
  for(let i=0;i<120;i++){
    // Its beam does not reach the fairway from the shore.
    const origin=boat.p.clone().add(vec(20,6,-60)),dir=boat.p.clone().setY(WATER+1.4).sub(origin).normalize()
    arena.step(dt,{origin,dir,weapon:1,fire:true})
  }
  assert.ok(broken(boat)>20&&!boat.active&&boat.body.isKinematic())
  run(.2)
})

test('a blast ten metres away damages a boat, a distant one does not',t=>{
  const {arena}=harbour(t),boat=arena.boats[TUG]
  arena.blast(boat.p.clone().add(vec(0,1,5+40)),9.65)
  assert.equal(broken(boat),0)
  const side=vec(0,0,1).applyQuaternion(boat.q)
  arena.blast(boat.p.clone().addScaledVector(side,boat.s.z*.5+10).setY(WATER+1),9.65)
  assert.ok(broken(boat)>4&&boat.afloat,'lost '+broken(boat))
})

test('a sunk ferry counts once and leaves its place in the shader empty',t=>{
  const {arena,run}=harbour(t),boat=arena.boats[FERRY],view=new FleetView()
  assert.ok('boat' in DESTRUCTION)
  view.update(arena)
  assert.ok(view.turns.slice(0,4).some(v=>v)&&view.strength[FERRY]>.5)
  for(let i=0;i<4;i++)arena.blast(boat.p.clone().setY(WATER+2),9.65)
  assert.ok(!boat.afloat)
  assert.equal(arena.score.counts.boat,1)
  const total=arena.score.total
  assert.ok(total>=3000)
  let gone=0
  for(let s=0;s<40&&!gone;s++){run(1);if(arena.boats[FERRY].gone)gone=s+1}
  assert.ok(gone>=10&&gone<=30,'gone after '+gone+' s')
  run(12)
  view.update(arena)
  assert.ok(view.turns.slice(0,4).every(v=>v===0),'the card draws no twin')
  assert.equal(view.strength[FERRY],0)
  assert.ok(view.boils.every(v=>v===0),'the water has closed')
  assert.ok(!boat.body)
  const {origin,dir}=shore(boat)
  assert.ok(arena.physics.ray(origin,dir,400,null,true)?.obj!==boat)
  assert.equal(arena.score.counts.boat,1)
})

test('what the player did not do earns nothing',t=>{
  const {arena,run}=harbour(t),boat=arena.boats[LAUNCH]
  arena.unpaid=true
  for(let i=0;i<4;i++)arena.blast(boat.p.clone().setY(WATER+1),9.65)
  arena.unpaid=false
  run(2)
  assert.ok(!boat.afloat)
  assert.deepEqual([arena.score.total,arena.score.counts.boat],[0,0])
})

test('a launch goes down faster than a ferry, and a meteor breaks a ferry in two',t=>{
  const {arena,run}=harbour(t),time=i=>{
    let s=0
    while(!arena.boats[i].gone&&s<40){run(.5);s+=.5}
    return s
  }
  for(const i of [LAUNCH,FERRY])while(arena.boats[i].afloat)arena.blast(arena.boats[i].p.clone().setY(WATER+1),7)
  const launch=time(LAUNCH),ferry=launch+time(FERRY)
  assert.ok(launch>=5&&launch<ferry&&ferry<=30,launch+' and '+ferry)
  const boat=arena.boats[3],from=boat.p.clone().add(vec(4,60,3)),v=boat.p.clone().setY(WATER+3).sub(from).normalize().multiplyScalar(148)
  arena.projectiles.push({kind:'meteor',p:from,v,life:3.3,first:true})
  run(1)
  assert.ok(!boat.afloat)
  assert.equal(arena.hulks.filter(h=>h.boat===boat).length,2)
})

test('the switch from the card to the processor moves nothing',t=>{
  const {arena,run}=harbour(t),view=new FleetView(),p=vec(),q=quat(),at=vec()
  run(7.3)
  view.update(arena)
  const parts=boatParts()
  for(const boat of arena.boats){
    const i=boat.index
    // What the vertex stage does, see boatSail in wakes.js.
    q.fromArray(view.turns,i*4)
    assert.ok(Math.abs(q.length()-1)<1e-5)
    // Both draw the list in its baked pieces, see ship-look.js.
    const drawn=dressed(boat.parts).flatMap(piece=>piece.parts)
    for(const [n,a] of parts.filter(a=>-1000-a.canyon===i).entries()){
      p.copy(a.p).setY(a.p.y-WATER).applyQuaternion(q)
      p.x+=view.places[i*4];p.y+=view.heights[i];p.z+=view.places[i*4+1]
      at.copy(drawn[n].p).applyQuaternion(boat.q).add(boat.p)
      assert.ok(a.shape===drawn[n].shape&&p.distanceTo(at)<2e-3,'boat '+i+' part '+n)
    }
  }
  const boat=arena.boats[FERRY],before=boat.p.clone(),turn=boat.q.clone()
  arena.blast(boat.p.clone().add(vec(0,3,12)),9.65)
  view.update(arena)
  assert.ok(boat.loose&&view.turns.slice(0,4).every(v=>v===0))
  assert.ok(boat.p.equals(before)&&boat.q.equals(turn))
  run(dt)
  assert.ok(boat.p.distanceTo(before)<.2)
})

test('a disabled boat stops, and its wake dies with it',t=>{
  const {arena,run}=harbour(t),boat=arena.boats[FERRY],view=new FleetView()
  while(boat.hp>boat.maxHp*.44)arena.blast(boat.p.clone().add(vec(0,2,0)),2)
  assert.ok(boat.afloat)
  const speed=boat.v.length()
  run(6)
  view.update(arena)
  assert.ok(boat.v.length()<speed*.6)
  assert.ok(view.strength[FERRY]<.8)
})

test('boats react to an explosion but keep to their course',t=>{
  const {arena,run}=harbour(t),boat=arena.boats[FERRY],other=arena.boats[TUG]
  const behind=boat.p.clone().addScaledVector(boat.v,-14).setY(4)
  arena.blast(behind,9.65)
  assert.equal(broken(boat),0)
  const speed=boat.v.length(),calm=other.way
  run(4)
  assert.ok(boat.v.length()>speed*1.15,'it runs from the blast')
  assert.equal(other.way,calm)
})

test('a thrown car dents a boat, and a grapple holds on to it',t=>{
  const {arena,run}=harbour(t),boat=arena.boats[FERRY]
  const car=arena.cars.find(c=>!c.speed&&c.kind!=='tanker')
  arena.activate(car)
  const from=boat.p.clone().add(vec(0,7,-30))
  car.body.setTranslation(from,true)
  car.body.setLinvel(boat.p.clone().setY(WATER+2).sub(from).setLength(80),true)
  car.thrown=3
  const hook=attachGrapple({p:boat.p.clone().add(vec(3,2,-5)),obj:boat}),before=hook.p.clone()
  run(1)
  assert.ok(broken(boat)>3&&boat.afloat,'lost '+broken(boat))
  assert.ok(car.damage>.3&&!boat.active)
  assert.ok(followGrapple(hook)&&hook.p.distanceTo(before)>2)
})

test('survivors of a sunken launch gather at a raft on open water',t=>{
  const {arena,run}=harbour(t),boat=arena.boats[LAUNCH]
  while(boat.afloat)arena.blast(boat.p.clone().setY(WATER+1),7)
  run(45)
  const people=arena.flotsam.filter(o=>o.raft)
  assert.ok(people.length>1&&arena.flotsam.length>people.length+3)
  for(const o of arena.flotsam){
    assert.ok(!o.waiting&&Math.abs(o.p.y-WATER)<.3,'height '+(o.p.y-WATER))
    assert.ok(!onLand(o.p.x,o.p.z)&&o.p.distanceTo(boat.p.clone().setY(WATER))<60)
  }
  for(const o of people)assert.ok(o.p.distanceTo(o.raft.p)<3.5,'swims '+o.p.distanceTo(o.raft.p)+' m away')
})

test('another boat takes over the course much later, far away and unseen',t=>{
  const {arena,run}=harbour(t),boat=arena.boats[LAUNCH]
  while(boat.afloat)arena.blast(boat.p.clone().setY(WATER+1),7)
  run(20)
  assert.ok(boat.gone&&arena.boats[LAUNCH]===boat)
  const eye=boat.p.clone().setY(20)
  arena.trafficGrid.player={eye,dir:vec(1,0,0),health:100}
  boat.sunkAt-=150
  for(let i=0;i<4&&arena.boats[LAUNCH]===boat;i++)run(1)
  const fresh=arena.boats[LAUNCH]
  assert.ok(fresh!==boat&&fresh.afloat&&fresh.hp===fresh.maxHp&&!!fresh.body)
  assert.ok(fresh.p.distanceTo(eye)>150,'came in '+fresh.p.distanceTo(eye)+' m away')
})

test('a hit on a boat raises smoke but no stone dust, a hit on the quay still does',t=>{
  const {arena}=harbour(t),boat=arena.boats[FERRY],feed=new DustFeed()
  feed.step(dt,arena)
  feed.viewer=null
  const stone=p=>{
    feed.queue.length=feed.running.length=0
    for(const kind of ['impact','dust','creak','blast'])feed.event(kind,p,8,vec(0,1,0))
    const smoke=feed.running.length
    for(let i=0;i<60;i++)feed.step(dt,arena)
    return {smoke,mineral:feed.queue.reduce((sum,e)=>sum+(e.density??0)*(1-(e.dark??0)),0)}
  }
  const deck=stone(boat.p.clone().add(vec(4,5,2)))
  assert.ok(deck.smoke>0&&deck.mineral===0,'on deck '+deck.mineral)
  assert.equal(stone(vec(0,WATER,300)).mineral,0)
  assert.ok(stone(vec(0,1,200)).mineral>1)
})

test('flames come down with the deck that carried them',t=>{
  const {arena,run}=harbour(t),boat=arena.boats[FERRY]
  const top=f=>boat.parts.reduce((y,a)=>a.solid&&!a.hull&&Math.abs(a.p.x-f.at.x)<a.s.x*.5&&Math.abs(a.p.z-f.at.z)<a.s.z*.5?Math.max(y,a.p.y+a.s.y*.5):y,boat.make.deck)
  const house=boat.parts.filter(a=>a.solid&&!a.hull).sort((a,b)=>b.p.y+b.s.y*.5-a.p.y-a.s.y*.5)[0]
  const at=(dy)=>house.p.clone().setY(house.p.y+dy).applyQuaternion(boat.q).add(boat.p)
  for(let i=0;i<9&&!boat.fires.length;i++)boatShot(arena,{obj:boat,p:at(house.s.y*.5),normal:vec(0,1,0)},'round',vec(0,-1,0))
  const [fire]=boat.fires,before=fire.at.y
  assert.ok(before>boat.make.deck+2)
  arena.blast(at(-1),6)
  assert.ok(top(fire)<before-1,'the blast took its support away')
  assert.ok(Math.abs(fire.at.y-top(fire))<.01,'it hangs '+(fire.at.y-top(fire)).toFixed(1)+' m above it')
  run(.1)
})

test('every round leaves its hole in a ferry, up to the last one',t=>{
  const {arena}=harbour(t),boat=arena.boats[FERRY]
  for(let i=0;i<22&&boat.afloat;i++){
    const before=boat.parts.length,x=(i/21-.5)*boat.s.x*.7
    const p=vec(x,1.2,-boat.s.z*.5).applyQuaternion(boat.q).add(boat.p)
    boatShot(arena,{obj:boat,p,normal:vec(0,0,-1)},'round',vec(0,0,1))
    assert.ok(boat.parts.length>before,'round '+(i+1))
  }
})

test('the wake of a boat that breaks up fades instead of vanishing',t=>{
  const {arena,run}=harbour(t),boat=arena.boats[TUG],view=new FleetView()
  const wake=()=>view.update(arena).strength[TUG]
  run(1)
  const before=wake()
  assert.ok(before>.5)
  arena.blast(boat.p.clone(),30)
  assert.ok(boat.broken)
  assert.ok(wake()>before*.9)
  run(2.5)
  assert.ok(wake()>before*.2&&wake()<before*.8)
  run(3)
  assert.equal(wake(),0)
})

test('a car swung in the hand damages the boat that it hits',t=>{
  const {arena}=harbour(t),boat=arena.boats[FERRY],car=arena.cars.find(c=>c.body&&!c.occupied)??arena.cars[0]
  const point=vec(0,1.5,-boat.s.z*.5).applyQuaternion(boat.q).add(boat.p)
  arena.activate(car)
  arena.held=car
  car.grip={swing:vec(0,0,22),eye:vec(),p:vec(),slower:0,rush:0}
  ram(arena,car,boat,{point,normal:vec(0,0,-1),ongoing:false})
  arena.held=null
  assert.ok(broken(boat)>3,'lost '+broken(boat))
})
