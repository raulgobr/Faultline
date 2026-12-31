import assert from 'node:assert/strict'
import {test} from 'node:test'
import {Arena} from '../src/game/arena.js'
import {vec} from '../src/game/common.js'
import {Physics,stepSize} from '../src/game/physics.js'
import {createSystems,hearSystems} from '../src/game/systems.js'
import {RUNWAY} from '../src/game/areas/airport-ground.js'
import {JETS} from '../src/game/areas/airport.js'

await Physics.ready()

// The airport in the real physics world: what is hit gives way, what hangs on it
// falls, and fuel burns. Every test has a city of its own.
const eye=vec(56,1.7,560),dir=vec(0,0,1)
function airfield(t){
  const events=[]
  let arena
  arena=new Arena('free',(...a)=>{
    events.push({kind:a[0],size:a[2]})
    if(arena?.listeners)hearSystems(arena,...a)
  },false,{areas:['airport']})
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
const standing=(s,...ids)=>ids.filter(id=>s.ids.get(id).standing)

test('a parked airliner loses its wing, its fuel goes up and the hull breaks apart',t=>{
  const {arena,run,find,count}=airfield(t)
  const plane=find('BREAKWATER AIR'),before=arena.score.counts.aircraft
  assert.ok(plane,'an airliner stands at the gate')
  const wing=plane.ids.get('wingR')
  assert.ok(wing.standing&&wing.fuel>0)
  // Explosive bolts into the root of the wing, one after the other.
  let bolts=0
  while(wing.standing&&bolts<4){arena.blast(wing.p.clone().setY(wing.p.y+.4),9.65,vec(0,-1),null);bolts++}
  assert.ok(!wing.standing&&bolts<4,'the wing holds')
  assert.equal(plane.ids.get('tipR').standing,false,'the tip hangs in the air without its wing')
  run(1)
  assert.ok(count('tankRupture')>=1,'the fuel did not burn')
  // One more into the hull, which the first fire has already weakened.
  const mid=plane.ids.get('mid')
  if(mid.standing)arena.blast(mid.p.clone(),9.65,vec(0,-1),null)
  run(5)
  assert.deepEqual(standing(plane,'mid','front','nose','rear','tail','fin'),[],'the hull still stands')
  assert.ok(plane.down)
  assert.ok(arena.score.counts.aircraft>before,'the aircraft is not counted')
})

test('the control tower breaks at its shaft and comes down to the ground',t=>{
  const {arena,run,find}=airfield(t)
  const tower=find('Control tower'),cab=tower.ids.get('cab'),height=cab.p.y
  assert.ok(height>38&&height<46,'the control room is '+height.toFixed(1)+' m up')
  const shaft=tower.ids.get('shaft1')
  arena.structures.strike(shaft,shaft.maxHp+50,shaft.p.clone(),vec(1,0,0))
  assert.equal(shaft.standing,false)
  assert.ok(tower.ids.get('base').standing&&tower.ids.get('shaft0').standing,'what is below stays')
  assert.deepEqual(standing(tower,'shaft2','shaft3','shaft4','collar','cab','roof','mast'),[])
  let low=height
  run(9,()=>{const w=cab.wreck;if(w?.p)low=Math.min(low,w.p.y);return !w&&!cab.standing})
  assert.ok(!cab.wreck||low<height-12,'the control room hangs in the air at '+low.toFixed(1))
})

test('a vault of the terminal falls when one of its columns is gone, its neighbours stay',t=>{
  const {arena,run,find}=airfield(t)
  const hall=find('Breakwater Field Terminal'),column=hall.ids.get('c01')
  arena.structures.strike(column,column.maxHp+50,column.p.clone(),vec(0,0,1))
  assert.equal(hall.ids.get('r01').standing,false)
  assert.deepEqual(standing(hall,'r21','r31','r41','c21','c31'),['r21','r31','r41','c21','c31'])
  run(3)
  assert.ok(standing(hall,'r21','r31','r41').length>=2,'the whole hall came down')
  assert.equal(hall.down,false)
})

test('one burning fuel tank reaches the next',t=>{
  const {arena,run,find,count}=airfield(t)
  const first=find('Fuel tank 1'),second=find('Fuel tank 2'),shell=first.ids.get('shell'),hp=second.ids.get('shell').hp
  arena.structures.strike(shell,shell.maxHp+50,shell.p.clone(),vec(0,1,0))
  run(2.5)
  assert.ok(count('tankRupture')>=1)
  assert.ok(second.ids.get('shell').hp<hp||!second.ids.get('shell').standing,'the neighbour feels nothing')
})

test('in the physics world nothing stands on the runway, and each jet can roll there',t=>{
  const {arena,find}=airfield(t),{physics}=arena
  // The aircraft are really there: a look across the stands meets one.
  const seen=physics.ray(vec(20,3.6,645),vec(1),60,null,true)
  assert.ok(seen?.obj.structure===find('SEALARK')||seen?.obj.structure===find('BREAKWATER AIR'),'nothing at the gates')
  const clear=(from,to,name)=>{
    const way=to.clone().sub(from),long=way.length(),hit=physics.ray(from,way.normalize(),long,null,true)
    assert.ok(!hit,`${name}: ${hit?.obj.kind} ${hit?.obj.structure?.name??''} at ${hit?.p.x.toFixed(0)}, ${hit?.p.z.toFixed(0)}`)
  }
  for(const y of [.8,2,4])for(const across of [-17,-8,0,8,17])
    clear(vec(RUNWAY.x0,y,RUNWAY.z+across),vec(RUNWAY.x1,y,RUNWAY.z+across),'runway')
  for(const [x,z] of JETS)for(const y of [.8,2,4])for(const u of [-5.4,0,5.4])
    clear(vec(x+u,y,z+8.6),vec(x+u,y,RUNWAY.z),'way of the jet at '+x)
})
