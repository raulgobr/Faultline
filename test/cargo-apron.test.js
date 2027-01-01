import assert from 'node:assert/strict'
import {test} from 'node:test'
import {Arena} from '../src/game/arena.js'
import {LANES,SIZES,STANDS} from '../src/game/airfield-plan.js'
import {vec} from '../src/game/common.js'
import {FREIGHTERS} from '../src/game/areas/cargo-apron.js'
import {district} from '../src/game/district.js'
import {Physics,stepSize} from '../src/game/physics.js'
import {createSystems,hearSystems} from '../src/game/systems.js'

await Physics.ready()

// The freight apron: what waits there between the stands, and what burning fuel does to
// the planes of the traffic.
const dir=vec(0,0,1)
function apron(t,areas){
  const eye=vec(-463,1.7,716)
  let arena
  arena=new Arena('free',(...a)=>{if(arena?.listeners)hearSystems(arena,...a)},false,{areas})
  createSystems(arena,{eye,dir})
  t.after(()=>arena.dispose())
  const run=seconds=>{for(let i=0;i<seconds/stepSize;i++)arena.step(stepSize,{origin:eye,dir,weapon:0,fire:false})}
  return {arena,run}
}

test('a row of freight is one thing until something hits it, and then every piece stands for itself',t=>{
  const {arena,run}=apron(t,['cargo']),near=o=>Math.abs(o.p.x+463)<9&&Math.abs(o.p.z-723)<6
  run(.1)
  const row=arena.objects.filter(near)
  assert.equal(row.length,1,'the solver carries every piece of a row that nobody has touched')
  const {mass}=row[0],drawn=row[0].parts.length
  // A container is 1.6 m high, also when a pallet of 2.4 m stands in the same row.
  const top=x=>arena.physics.ray(vec(x,6,720.1),vec(0,-1,0),8)
  assert.ok(Math.abs(top(-463+5.35).dist-top(-463-6.7).dist-.78)<.1,'an invisible step over the containers')
  arena.activate(row[0])
  const pieces=arena.objects.filter(near),at=pieces.map(o=>o.p.clone())
  assert.equal(pieces.length,12)
  assert.ok(pieces.every(o=>o.body),'some of them are still fixed')
  assert.ok(Math.abs(pieces.reduce((n,o)=>n+o.mass,0)-mass)<.001)
  assert.equal(pieces.reduce((n,o)=>n+o.parts.length,0),drawn,'parts of the picture are lost')
  run(1.5)
  // They stand side by side without a push from one into the other.
  assert.ok(pieces.every((o,i)=>o.p.distanceTo(at[i])<.15),'the row bursts')
})

test('burning fuel under a freighter of the traffic reaches its tanks',t=>{
  const {arena}=apron(t,['airfield','cargo']),{airtraffic:traffic,fuelfarm:farm}=arena
  // One of the stands may wait for a plane that is still in the air.
  const spots=['F1','F2','F4'].map(id=>traffic.stands.get(id))
  let spot=spots.find(a=>a.state==='docked')
  if(!spot){
    const one=traffic.make('wide')
    spot=spots.find(a=>a.state==='free')
    traffic.park(one,spot)
    traffic.planes.push(one)
  }
  const {plane,stand}=spot
  assert.ok(traffic.stands.get('F3').resident,'the traffic does not see who stands on F3 for good')
  farm.lick(vec(stand.x,.3,stand.z+70),3)
  assert.ok(traffic.planes.includes(plane),'fuel far behind it is enough')
  // The first pool makes a structure of it, the next one finds the tanks in there.
  for(let i=0;i<2;i++)farm.lick(vec(stand.x,.3,stand.z),3)
  assert.ok(!traffic.planes.includes(plane),'it stands over burning fuel and does not feel it')
  const wreck=arena.structures.list.find(s=>s.category==='aircraft'&&Math.hypot(s.p.x-stand.x,s.p.z-stand.z)<1)
  assert.ok(wreck?.members.some(m=>m.fuel&&(m.doomed||!m.standing||m.hp<m.maxHp)),'its tanks are whole')
})

test('nothing that stands loose is in the way of a plane',()=>{
  const city=district({areas:['cargo']}),here=p=>p.x<-300&&p.x>-1020&&p.z>546&&p.z<930
  const half=(o,k)=>(Math.abs(vec(o.s.x).applyQuaternion(o.q)[k])+Math.abs(vec(0,0,o.s.z).applyQuaternion(o.q)[k]))*.5
  const things=[...city.props.filter(o=>here(o.p)).map(o=>({x:o.p.x,z:o.p.z,w:half(o,'x'),d:half(o,'z'),low:o.s.y<1,name:o.kind})),
    ...city.yards.filter(y=>y.area==='cargo').flatMap(y=>y.customers.map(c=>({x:c.p.x,z:c.p.z,w:2,d:2,low:false,name:c.kind})))]
  assert.ok(things.length>200)
  const wrong=[]
  for(const a of things){
    const where=`${a.name} at ${a.x.toFixed(0)}, ${a.z.toFixed(0)}`
    for(const l of LANES.filter(l=>['F','F1','F2','H1','H2'].includes(l.id))){
      const across=Math.abs((l.axis?a.z:a.x)-l.at)-(l.axis?a.d:a.w),along=l.axis?a.x:a.z
      if(along<l.from||along>l.to)continue
      if(across<(a.low?10:11.5))wrong.push(`${where} is on lane ${l.id}`)
    }
    // Pushed back, a plane stands with its wheels at the south edge of the apron.
    for(const s of STANDS.filter(s=>s.cargo))if(Math.abs(a.x-s.x)-a.w<8&&a.z>s.z&&a.z<850)wrong.push(`${where} is behind stand ${s.id}`)
    for(const s of STANDS.filter(s=>s.cargo&&!FREIGHTERS.some(f=>f.stand===s.id))){
      const [long]=SIZES[s.size]
      if(Math.abs(a.x-s.x)-a.w<25&&Math.abs(a.z-s.z)-a.d<long*.5-3)wrong.push(`${where} is on stand ${s.id}`)
    }
  }
  assert.deepEqual(wrong,[])
})
