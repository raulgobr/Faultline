import assert from 'node:assert/strict'
import {test} from 'node:test'
import {Arena} from '../src/game/arena.js'
import {vec} from '../src/game/common.js'
import {Crowd} from '../src/game/crowd.js'
import {Physics,stepSize} from '../src/game/physics.js'
import {createSystems,hearSystems} from '../src/game/systems.js'
import {GENERATOR} from '../src/game/areas/cargo-yard.js'
import {SHOPS,Shift} from '../src/game/areas/cargo-crew.js'
import {HANGARS,STAND,TOWER} from '../src/game/areas/cargo-plan.js'

await Physics.ready()

// Cargo City in the real physics world: what hangs together there. Every test has a
// city of its own.
const dir=vec(0,0,1)
function cargo(t,eye=vec(-580,1.7,612)){
  const events=[]
  let arena
  arena=new Arena('free',(...a)=>{
    events.push({kind:a[0],p:a[1]?.clone?.()})
    if(arena?.listeners)hearSystems(arena,...a)
  },false,{areas:['cargo']})
  createSystems(arena,{eye,dir})
  t.after(()=>arena.dispose())
  const run=(seconds,seen=()=>false)=>{
    for(let i=0;i<seconds/stepSize;i++){
      arena.step(stepSize,{origin:eye,dir,weapon:0,fire:false})
      if(seen())return true
    }
    return false
  }
  const find=name=>arena.structures.list.find(s=>s.name===name)
  return {arena,events,run,find,count:kind=>events.filter(e=>e.kind===kind).length}
}
const shoot=(arena,m)=>arena.structures.strike(m,m.maxHp+50,m.p.clone(),vec(1,0,0))

test('the tower of the airport breaks at its shaft, and the cab comes down from 75 m',t=>{
  const {arena,run,find}=cargo(t),tower=find('Tower'),cab=tower.ids.get('cab'),height=cab.p.y
  assert.ok(height>70)
  shoot(arena,tower.ids.get('shaft2'))
  assert.ok(tower.ids.get('base').standing&&tower.ids.get('shaft1').standing,'what is below stays')
  for(const id of ['shaft3','shaft7','neck','gallery','cab','roof','radar'])assert.equal(tower.ids.get(id).standing,false,id+' hangs in the air')
  let low=height
  run(8,()=>{const w=cab.wreck;if(w?.p)low=Math.min(low,w.p.y);return !w})
  assert.ok(!cab.wreck||low<height-25,'the cab hangs at '+low.toFixed(0)+' m')
})

test('one burning tank takes the fuel farm with it, and its fuel burns on to the apron',t=>{
  const {arena,run,count,events}=cargo(t),farm=arena.fuelfarm
  assert.equal(farm.vessels.length,6)
  // A car in the way of the fuel, just short of the stands for the freighters.
  const first=farm.vessels.find(v=>v.p.x===-582&&v.p.z<890)
  farm.light(first,[.5,1])
  assert.ok(run(75,()=>farm.gone===6),farm.gone+' of 6 tanks are gone')
  run(26)
  assert.ok(count('petrolBlast')>=6)
  const north=Math.min(...events.filter(e=>e.kind==='fire').map(e=>e.p.z))
  assert.ok(north<800,'the fuel stopped at z='+north.toFixed(0))
  assert.ok(farm.pools.length<90)
  run(60)
  assert.equal(farm.streams.length,0,'the fuel never stops')
})

test('burning fuel sets a car and the tank of a plane on fire',t=>{
  const {arena,run}=cargo(t),farm=arena.fuelfarm,jet=arena.structures.list.find(s=>s.name==='Business jet 1')
  const wing=[...jet.ids.values()].find(m=>m.fuel>0),before=wing.hp,car=arena.cars.find(c=>!c.wrecked&&c.p.x<-320&&c.p.z>540)
  assert.ok(wing&&car)
  farm.streams.push({x:wing.p.x,z:wing.p.z+1,way:0,speed:.1,bend:0,phase:0,unpaid:true},{x:car.p.x,z:car.p.z,way:0,speed:.1,bend:0,phase:0,unpaid:true})
  farm.last=arena.time
  // The apron ends south of both, so each of them leaves one pool.
  farm.run()
  assert.ok(wing.hp<before,'the wing does not feel it')
  assert.ok(run(9,()=>car.wrecked),'the car stands in burning fuel and does not burn')
})

test('an airliner on jacks comes down when one of them is shot away',t=>{
  const {arena,run,find}=cargo(t),plane=find('Airliner on jacks'),middle=plane.ids.get('mid'),height=middle.p.y
  run(1)
  assert.ok(middle.standing)
  shoot(arena,plane.ids.get('jackL'))
  assert.equal(middle.standing,false,'200 tonnes stand on one jack')
  run(4)
  assert.ok(!middle.wreck||middle.wreck.p.y<height-1,'it still hangs there')
})

test('when the power fails the generator gives the tower its light back, until it is broken',t=>{
  const {arena,run}=cargo(t),{power}=arena,works=arena.cargoworks
  const lit=()=>power.lit(TOWER.x,TOWER.z)
  assert.ok(lit())
  power.cut(TOWER.x,TOWER.z,300)
  assert.ok(!lit())
  assert.ok(run(7,lit),'the tower stays dark')
  assert.ok(!power.lit(TOWER.x-180,TOWER.z+60),'the generator feeds the whole airport')
  run(5)
  assert.ok(works.generator.level>.6)
  arena.blast(vec(GENERATOR.x,1,GENERATOR.z),7)
  assert.ok(run(4,()=>!lit()),'it runs on in pieces')
  power.restore(TOWER.x,TOWER.z,300)
  assert.ok(lit(),'the line is mended and the tower is dark')
})

test('the engine on the test stand blows away what stands behind it, and nobody gets points for it',t=>{
  const {arena,run}=cargo(t),{engine}=arena.cargoworks
  // A crate that stands and has never been touched. The jet is turned to it.
  const crate=arena.objects.find(o=>o.kind==='crate'&&!o.body&&o.collider&&o.mass<1&&Math.hypot(o.p.x-STAND.x,o.p.z-STAND.z)<450)
  assert.ok(crate)
  const z=crate.p.z
  engine.mouth.set(crate.p.x,2.9,z-9)
  engine.due=arena.time
  run(6)
  assert.ok(engine.level>.6)
  assert.ok(crate.p.z>z+4||Math.hypot(crate.p.x-engine.mouth.x,crate.p.z-z)>4,'it has moved by '+(crate.p.z-z).toFixed(1)+' m')
  assert.equal(crate.unpaid,true)
  shoot(arena,engine.m)
  run(.5)
  assert.equal(engine.level,0,'it roars on without an engine')
})

test('parcels ride on the belt until it loses its power, and fall when it breaks',t=>{
  const {arena,run,find}=cargo(t),{belt}=arena.cargoworks
  run(3)
  const way=belt.way
  assert.ok(way>3.5&&belt.parcels.filter(a=>(belt.place(),a.shown)).length>10)
  arena.power.cut(belt.p.x,belt.p.z,10)
  run(4)
  const stopped=belt.way
  run(1)
  assert.ok(belt.way-stopped<.02,'it runs without power')
  arena.power.restore(belt.p.x,belt.p.z,10)
  run(2)
  const before=arena.objects.length
  shoot(arena,find('Parcel sorter').ids.get('line0'))
  run(.5)
  belt.place()
  assert.ok(arena.objects.length>before+2,'nothing falls to the floor')
  run(3)
  assert.ok(belt.speed<.05,'it runs on with a hole in it')
})

test('foam holds the fire back while its plant stands, and a tender stops fuel that runs',t=>{
  const {arena,run}=cargo(t),farm=arena.fuelfarm,{foam}=farm,[v]=farm.vessels
  assert.ok(foam.plant&&foam.cannons.length>=3)
  farm.light(v,[9,9])
  const due=v.due
  run(1)
  assert.ok(foam.flows,'the cannons stay dry')
  assert.ok(v.due>due+.3,'the foam is of no use')
  arena.remove(foam.plant)
  run(.4)
  assert.ok(!foam.flows,'foam without a plant')
  // Two rivers of fuel, one of them under the cannon of a tender.
  const at={x:-470,z:840},other={x:-560,z:840}
  for(const p of [at,other])farm.streams.push({...p,way:0,speed:3,bend:0,phase:0,unpaid:true})
  farm.last=arena.time
  for(let i=0;i<12;i++){
    run(.1)
    const s=farm.streams.find(s=>s.x>-500)
    if(s)arena.ramp?.brigade?.douse?.(vec(s.x,.3,s.z),4)??farm.douse({x:s.x,z:s.z},4)
  }
  assert.equal(farm.streams.some(s=>s.x>-500),false,'it runs on through the foam')
  assert.ok(farm.streams.some(s=>s.x<-500),'the other one stopped as well')
})

test('horses in the freight hall break out of their pen when something blows up beside it',t=>{
  const {arena,run}=cargo(t,vec(-392,1.7,668)),pen=arena.livestock.pastures.find(a=>a.id==='freight'),[horses]=pen.herds
  run(1)
  assert.ok(pen.herds.every(h=>h.members.every(a=>!a.out&&pen.holds(a.p.x,a.p.z))),'they stay in there while nothing happens')
  const panels=arena.objects.filter(o=>o.kind==='fence'&&pen.distance(o.p)<1),whole=panels.length
  assert.equal(whole,12)
  arena.livestock.scare(vec(-375,1,662),30,1.2)
  run(7)
  assert.ok(horses.members.some(a=>a.out),'nobody runs')
  assert.ok(panels.some(o=>o.active||!arena.objects.includes(o)),'they went through a fence that still stands')
})

test('people work in the halls while somebody is near, and can walk from place to place',t=>{
  const arena=new Arena('free',()=>{},false,{areas:['cargo']}),eye=vec(HANGARS[0].x-30,1.7,HANGARS[0].z+20)
  t.after(()=>arena.dispose())
  const step=()=>arena.step(stepSize,{origin:eye,dir:vec(0,0,1),weapon:0,fire:false})
  for(let i=0;i<5;i++)step()
  // Nobody stands in something, and nothing waist-high is in the way.
  const down=vec(0,-1),from=vec(),way=vec(),bad=[]
  for(const shop of SHOPS)for(const [n,round] of shop.rounds.entries())for(const [i,a] of round.entries()){
    const b=round[(i+1)%round.length]
    for(const [u,v] of [[0,0],[.2,0],[-.2,0],[0,.2],[0,-.2]])if(arena.physics.ray(from.set(shop.x+a.x+u,2,shop.z+a.z+v),down,1.5)){bad.push(`${shop.name} ${n}.${i} stands in something`);break}
    way.set(b.x-a.x,0,b.z-a.z)
    const d=way.length()
    if(d>.1&&arena.physics.ray(from.set(shop.x+a.x,1,shop.z+a.z),way.normalize(),d))bad.push(`${shop.name} ${n}.${i} cannot go on`)
  }
  assert.deepEqual(bad,[])
  // The people of the city, and the gangs among them.
  const crowd=arena.crowd=new Crowd(arena),shift=new Shift(arena),ours=()=>crowd.people.filter(a=>a.unit?.shop)
  const live=seconds=>{for(let i=0;i<seconds*60;i++){if(i%30===0)shift.look(arena.time+i/60);crowd.step(1/60,eye,null)}}
  live(3)
  const first=ours(),start=first.map(a=>a.p.clone()),shops=new Set(first.map(a=>a.unit.shop.name))
  assert.ok(first.length>=6&&first.length<=14&&shops.size<=2,`${first.length} people of ${[...shops]}`)
  live(24)
  assert.ok(first.filter((a,i)=>a.p.distanceTo(start[i])>3).length>=3,'nobody goes from place to place')
  // One of them is frightened: he runs, and belongs to the city from now on.
  first[0].panic=5
  live(1)
  assert.equal(ours().includes(first[0]),false)
  eye.set(600,1.7,-300)
  step()
  live(1)
  assert.equal(ours().length,0,'somebody was left behind')
  arena.crowd=null
})
