import assert from 'node:assert/strict'
import {test} from 'node:test'
import {Arena} from '../src/game/arena.js'
import {vec} from '../src/game/common.js'
import {Physics,stepSize} from '../src/game/physics.js'
import {createSystems,hearSystems} from '../src/game/systems.js'
import {LANES} from '../src/game/airfield-plan.js'
import {APRON_BAYS} from '../src/game/areas/airport.js'

await Physics.ready()
// Where the short runway was, planes roll to the old terminal.
const LANE=LANES.find(l=>l.id==='N')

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
  assert.equal(plane.ids.get('engR').standing,false,'the engine hangs in the air without its wing')
  // The rest goes by itself: the leg below, the tank in the middle, the hull.
  const nose=plane.ids.get('nose').p.clone()
  run(1.2)
  assert.ok(count('tankRupture')>=2,'the fire did not reach the tank in the hull')
  assert.deepEqual(standing(plane,'mid','front','nose','rear','tail'),[],'the hull still stands')
  run(5)
  const pieceOf=id=>plane.ids.get(id).wreck,[front,rear]=[pieceOf('front'),pieceOf('rear')]
  assert.ok(front&&rear&&front!==rear&&pieceOf('mid')!==front&&pieceOf('mid')!==rear,'the hull lies there as one long tube')
  // Where the front broke off it lies on the ground, no longer up on its wheels.
  const end=vec(plane.p.x,plane.p.y+3.62,plane.p.z-4.8).sub(vec(plane.p.x,plane.p.y+3.62,plane.p.z-8.25)).applyQuaternion(front.q)
  assert.ok(front.p.y+end.y<3.2,'the front hangs in the air at '+(front.p.y+end.y).toFixed(1))
  assert.ok(nose.distanceTo(front.p)>.5)
  const light=w=>w.parts.reduce((n,{color:c})=>n+(c>>16&255)+(c>>8&255)+(c&255),0)/w.parts.length
  assert.ok(light(pieceOf('mid'))<200,'no soot around the tank, '+light(pieceOf('mid')).toFixed(0))
  assert.ok(light(pieceOf('tail'))>2*light(pieceOf('mid')),'the tail is as black as the middle')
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

test('in the physics world the runway and the route from the hangars are clear',t=>{
  const {arena,find}=airfield(t),{physics}=arena
  // The aircraft are really there: a look across the stands meets one.
  const seen=physics.ray(vec(20,3.6,645),vec(1),60,null,true)
  assert.ok(seen?.obj.structure===find('SEALARK')||seen?.obj.structure===find('BREAKWATER AIR'),'nothing at the gates')
  const clear=(from,to,name)=>{
    const way=to.clone().sub(from),long=way.length(),hit=physics.ray(from,way.normalize(),long,null,true)
    assert.ok(!hit,`${name}: ${hit?.obj.kind} ${hit?.obj.structure?.name??''} at ${hit?.p.x.toFixed(0)}, ${hit?.p.z.toFixed(0)}`)
  }
  for(const y of [.8,2,4])for(const across of [-17,-8,0,8,17])
    clear(vec(LANE.from,y,LANE.at+across),vec(LANE.to,y,LANE.at+across),'runway')
  for(const [x,z] of APRON_BAYS)for(const y of [.8,2,4])for(const u of [-5.4,0,5.4])
    clear(vec(x+u,y,z),vec(x+u,y,LANE.at),'way from hangar at '+x)
})

test('all player aircraft have room to take off from the fort, including the full width of both jet lanes',t=>{
  const arena=new Arena('free',()=>{},false,{areas:['fort']})
  const player={eye:vec(-657,1.7,-400),dir}
  createSystems(arena,player)
  t.after(()=>arena.dispose())
  const {stands}=arena.hangar
  assert.equal(stands.length,8)
  for(let i=0;i<4/stepSize;i++)arena.step(stepSize,{origin:player.eye,dir,weapon:0,fire:false})
  for(const {kind,x,z,entry} of stands){
    const u=entry?.obj,name=kind+' at '+x+', '+z
    assert.ok(u?.body,name+' has no place')
    assert.ok(Math.hypot(u.p.x-x,u.p.z-z)<.4&&vec(0,1).applyQuaternion(u.q).y>.985,name+' slid or fell over')
    assert.ok(u.hp===u.maxHp&&u.p.y<4,name+' is damaged')
    if(kind==='jet')for(const y of [.8,2,4])for(const across of [-5.4,0,5.4]){
      const hit=arena.physics.ray(vec(x,y,z+across),vec(1),280,u,true)
      assert.ok(!hit,`${name} blocked by ${hit?.obj?.kind} after ${hit?.dist} m`)
    }
    // The rotor needs nine metres around it. Whatever stood in the way of the
    // machine or above it would stop one of these rays.
    const free=kind==='jet'?7.5:9
    for(let i=0;i<24;i++)for(const y of [.9,2.2,4.4]){
      const a=i/24*Math.PI*2,hit=arena.physics.ray(vec(u.p.x,y,u.p.z),vec(Math.sin(a),0,Math.cos(a)),free,u)
      assert.ok(!hit,name+' touches '+(hit?.obj?.name??hit?.obj?.kind))
    }
    for(let side=-6;side<=6;side+=2)for(let along=-8;along<=8;along+=2){
      const top=vec(side,0,along).applyQuaternion(u.q).add(u.p).setY(30)
      const hit=arena.physics.ray(top,vec(0,-1),40)
      assert.ok(hit&&(hit.obj===u||hit.obj?.kind==='ground'),name+' has '+(hit?.obj?.name??hit?.obj?.kind)+' above it')
    }
  }
})
