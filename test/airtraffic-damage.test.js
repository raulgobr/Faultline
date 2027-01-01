import assert from 'node:assert/strict'
import {test} from 'node:test'
import {Arena} from '../src/game/arena.js'
import {vec} from '../src/game/common.js'
import {Physics,stepSize} from '../src/game/physics.js'
import {createSystems,hearSystems} from '../src/game/systems.js'
import {PIT,inTheWay} from '../src/game/airtraffic-ground.js'
import {AIR} from '../src/game/airtraffic-motion.js'

await Physics.ready()

// The airport with its solver, and somebody who stands beside the plane that matters.
function field(t){
  const events=[],eye=vec(0,2,900),dir=vec(0,0,-1)
  let arena=null
  arena=new Arena('free',(kind,p,size,way,obj)=>{
    events.push({kind,p,obj})
    if(arena?.listeners)hearSystems(arena,kind,p,size,way,obj)
  },false,{areas:['airfield']})
  createSystems(arena,{eye,dir})
  t.after(()=>arena.dispose())
  const {airtraffic}=arena
  const run=(seconds,seen=()=>false)=>{
    for(let i=0;i<seconds/stepSize;i++){
      arena.step(stepSize,{origin:eye,dir,weapon:0,fire:false})
      if(seen())return true
    }
    return false
  }
  // Goes on without the solver until somebody is in the phase that is asked for.
  const find=want=>{
    for(let i=0;i<9000;i++){
      const plane=airtraffic.planes.find(want)
      if(plane){eye.copy(plane.p).add(vec(40,0,60)).setY(2);run(.1);return plane}
      airtraffic.move(.1)
    }
    return null
  }
  const at=(plane,x,y,z)=>vec(x,y,z).applyQuaternion(plane.q).add(plane.p)
  return {arena,airtraffic,run,find,at,events,count:kind=>events.filter(e=>e.kind===kind).length}
}

test('a plane that is hit in its run breaks, slides and burns, and its runway is closed',t=>{
  const {arena,airtraffic,run,find,at,count}=field(t),plane=find(o=>o.state==='takeoff'&&o.v>48),strip=airtraffic.strips.find(s=>s.runway===plane.path.runway),x=plane.p.x
  assert.ok(plane.solid?.body,'there is nothing that a shot could hit')
  arena.blast(at(plane,4,3,-2),9.65,vec(0,1,0))
  arena.blast(at(plane,4,3,-2),9.65,vec(0,1,0))
  assert.ok(!airtraffic.planes.includes(plane),'it goes on as if nothing had happened')
  run(5)
  assert.equal(count('planeCrash'),1)
  assert.ok(count('tankRupture')>=1,'its tanks do not burn')
  const pieces=[...arena.structures.wrecks].filter(w=>Math.abs(w.p.z-strip.z)<60)
  assert.ok(pieces.length>=3,`${pieces.length} pieces`)
  assert.ok(Math.max(...pieces.map(w=>w.p.x))-x>40,'it stopped at once')
  assert.ok(strip.blocks.length>0&&airtraffic.departs()!==strip.runway,'the next one starts on the same runway')
})

test('a parked plane that is hit stays a wreck on its stand until the lorries come',t=>{
  const {arena,airtraffic,run,find,at}=field(t),plane=find(o=>o.state==='docked'&&o.type!=='bizjet'&&o.type!=='regional'),{stand}=plane,spot=airtraffic.stands.get(stand.id)
  arena.blast(at(plane,0,3,-6),9.65,vec(0,1,0))
  assert.equal(spot.state,'blocked')
  const s=arena.structures.list.find(a=>a.category==='aircraft'&&Math.hypot(a.p.x-stand.x,a.p.z-stand.z)<1)
  assert.ok(s&&s.members.length>=10&&s.members.some(m=>m.hp<m.maxHp),'no structure took the blast')
  run(1)
  assert.ok(Math.abs(s.p.y-plane.p.y)<.01)
  // The player has left, and the field is quiet.
  arena.viewer?.set(0,40,-300)
  const [wreck]=airtraffic.damage.wrecks
  airtraffic.damage.clear(wreck)
  assert.equal(spot.state,'free')
  assert.ok(s.members.every(m=>!m.standing))
})

test('a plane that loses its strength in the air falls and breaks on the ground',t=>{
  const {arena,airtraffic,run,find,at,count}=field(t),plane=find(o=>o.state==='approach'&&o.p.x>-1120&&o.type!=='bizjet')
  for(let i=0;i<5&&airtraffic.planes.includes(plane);i++)arena.blast(at(plane,8,3,-1),9.65,vec(0,1,0))
  assert.ok(!airtraffic.planes.includes(plane))
  assert.equal(count('planeFall'),1)
  const [fall]=airtraffic.damage.falls
  assert.ok(fall.w.body&&fall.w.p.y>6,'it is down already')
  assert.ok(run(12,()=>count('planeCrash')>0),'it never comes down')
  run(3)
  assert.equal(airtraffic.damage.falls.length,0)
  assert.ok(arena.structures.wrecks.size>=3||count('splash')>0,'it did not break')
})

test('a taxiing plane with a few holes stops, and the people leave it on the slides',t=>{
  const {arena,airtraffic,run,find,at}=field(t),plane=find(o=>o.state==='taxiout'&&o.on&&o.v>8&&(o.type==='narrow'||o.type==='wide'||o.type==='heavy'))
  const people=[]
  arena.crowd={people:[],queue:[],evacuationLimit:200,time:0,add(p){const o={p,face:vec()};people.push(o);return o},alarm(){},step(){}}
  for(let i=0;i<3;i++)arena.emit('pierce',at(plane,0,4,0),1.8,vec(0,1,0))
  assert.equal(plane.state,'halt')
  assert.ok(run(25,()=>!airtraffic.planes.includes(plane)),'it rolls on')
  run(6)
  assert.ok(people.length>=5,`${people.length} got out`)
  assert.ok(people.every(o=>o.p.y<2&&Math.hypot(o.p.x-plane.p.x,o.p.z-plane.p.z)<60))
})

test('the shock wave of the reactor brings down whoever flies near it and sets fire to those farther out',t=>{
  // As reactor-front.js calls it, `d` metres from the core.
  const {airtraffic,find,count}=field(t),wave=(plane,d)=>airtraffic.damage.harm(plane,airtraffic.full(plane)*1.9*(1-d/720),plane.p,vec(1,0,0))
  const near=find(o=>o.state==='climb'&&o.p.x<900)
  wave(near,200)
  assert.ok(!airtraffic.planes.includes(near)&&count('planeFall')===1,'it flies on')
  const far=find(o=>AIR.has(o.state)&&o.p.x>-1100&&o.p.x<900)
  wave(far,600)
  assert.ok(airtraffic.planes.includes(far)&&far.jet&&count('planeHit')===1,'it does not burn')
})

test('the lorries take away every heavy piece that is in the way, also a wing that came off by itself, and nothing else',t=>{
  const {arena,airtraffic,run,find}=field(t),plane=find(o=>o.state==='approach'&&o.p.x>-980&&o.type!=='bizjet'),{watch,damage,strips}=airtraffic
  damage.bringDown(plane,plane.p.clone().setX(plane.p.x).add(vec(0,0,9)),null)
  run(7)
  watch.survey()
  const size=w=>Math.min(12,Math.max(w.s.x,w.s.z)*.4),heavy=blocks=>[...arena.structures.wrecks].filter(w=>w.mass>.6&&inTheWay(w.p.x,w.p.z,size(w))===blocks)
  assert.ok(heavy(true).length>=2&&strips.some(a=>a.blocks.length),'nothing lies there')
  // Only the pieces of the plane itself go with it, wherever they lie.
  const hull=damage.wrecks.map(w=>w.structure),beside=heavy(false).filter(w=>!hull.includes(w.structure))
  arena.response&&(arena.response.level=0)
  arena.viewer.set(0,40,-300)
  for(let i=0;i<90;i++){airtraffic.time+=i?1:80;watch.next=0;watch.step()}
  assert.equal(heavy(true).length,0)
  assert.ok(beside.every(w=>arena.structures.wrecks.has(w)),'a ruin that was in nobody\'s way is gone')
  assert.ok(strips.every(a=>!a.blocks.length),'a runway stays closed')
  // Where the plane has dug a deep hole nobody can roll any more, and nobody fills it.
  const pit=arena.craters.list.some(c=>c.depth>=PIT&&inTheWay(c.x,c.z,c.radius))
  assert.equal(!airtraffic.closed,!pit)
})
