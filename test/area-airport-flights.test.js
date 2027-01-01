import assert from 'node:assert/strict'
import {test} from 'node:test'
import {Arena} from '../src/game/arena.js'
import {vec} from '../src/game/common.js'
import {Physics,stepSize} from '../src/game/physics.js'
import {createSystems} from '../src/game/systems.js'
import {heightAt,speedAt} from '../src/game/areas/airport-flights.js'
import {LANES,RUNWAYS} from '../src/game/airfield-plan.js'

await Physics.ready()
// It comes down on the western half of taxiway B: the runways belong to the airliners.
const {x:middle,z}={x:-380,z:LANES.find(a=>a.id==='B').at}

// The light aircraft that lands and takes off again while somebody is near.
function airfield(t,eye){
  const events=[],dir=vec(0,0,1)
  const arena=new Arena('free',kind=>events.push(kind),false,{areas:['airport','airfield']})
  createSystems(arena,{eye,dir})
  t.after(()=>arena.dispose())
  const run=(seconds,seen=()=>false)=>{
    for(let i=0;i<seconds/stepSize;i++){
      arena.step(stepSize,{origin:eye,dir,weapon:0,fire:false})
      if(seen())return true
    }
    return false
  }
  return {arena,run,events,flights:arena.flights}
}

test('the path comes down to the runway, stays on it and never jumps',()=>{
  let touched=0
  for(let u=-660;u<660;u++){
    const h=heightAt(u),next=heightAt(u+1)
    assert.ok(h>=0&&Math.abs(next-h)<.13,'a step in the path at '+u)
    assert.ok(speedAt(u)>=20&&speedAt(u)<=34)
    if(h===0){touched++;assert.ok(Math.abs(u)<270,'on the wheels beside the runway at '+u)}
  }
  assert.ok(touched>150&&heightAt(-660)>40&&heightAt(660)>40)
})

test('a light aircraft lands, takes off again and is gone, its shell with it',t=>{
  const {arena,run,flights}=airfield(t,vec(middle+40,1.7,z-64)),before=new Set(arena.objects)
  assert.ok(run(12,()=>flights.plane),'nobody comes')
  const {plane}=flights
  assert.ok(plane.p.y>40&&Math.abs(plane.p.x-middle)>600)
  assert.ok(RUNWAYS.every(r=>Math.abs(r.z-plane.p.z)>100),'it is in the way of the airliners')
  assert.ok(run(45,()=>plane.p.y<1.75),'it does not touch down')
  assert.ok(Math.abs(plane.p.x-middle)<270&&Math.abs(plane.p.z-z)<1)
  const hit=arena.physics.ray(vec(plane.p.x,plane.p.y,z-50),vec(0,0,1),80)
  assert.ok(hit?.obj===plane,'a shot would miss it')
  assert.ok(run(60,()=>!flights.plane),'it never leaves')
  assert.ok(!plane.active&&plane.body===null)
  // Cars come and go with the traffic around the player, everything else stays.
  assert.deepEqual(arena.objects.filter(o=>!before.has(o)&&!o.vehicle).map(o=>o.kind),[],'something of it is left')
})

test('one that is hit falls out of the sky, explodes and leaves its pieces behind',t=>{
  const {arena,run,flights,events}=airfield(t,vec(middle+40,1.7,z-64))
  assert.ok(run(12,()=>flights.plane))
  const {plane}=flights
  assert.ok(run(45,()=>Math.abs(plane.p.x-middle)<240&&plane.p.y>4),'it is not in the air above the field')
  arena.activate(plane)
  assert.ok(run(9,()=>!flights.plane),'it hangs in the air')
  assert.ok(events.includes('fire')&&events.includes('blast'),'it came down like a feather')
  const pieces=arena.objects.filter(o=>o.kind==='panel'&&o.rubble&&Math.abs(o.p.z-z)<60)
  assert.equal(pieces.length,4)
  run(3)
  assert.ok(pieces.every(o=>o.p.y<3),'pieces stay in the air')
  assert.equal(run(20,()=>flights.plane),false,'the next one comes at once')
})

test('it flies over a runway that is not free, and nobody comes while the player is far away',t=>{
  const eye=vec(middle-40,1.7,z),{run,flights}=airfield(t,eye)
  assert.ok(run(12,()=>flights.plane))
  const {plane}=flights
  let low=99
  run(90,()=>{if(flights.plane)low=Math.min(low,plane.p.y);return !flights.plane})
  assert.ok(low>12,'it would have hit somebody on the runway, '+low.toFixed(1)+' m')
  eye.set(0,1.7,-60)
  assert.equal(run(50,()=>flights.plane),false,'it flies for nobody')
})

test('cars stand in the car park and at the kerb whenever the player comes, also after he was far away',t=>{
  const eye=vec(60,1.7,556),{arena,run}=airfield(t,eye)
  const here=()=>arena.cars.filter(c=>!c.active&&!c.speed&&c.p.x>5&&c.p.x<156&&c.p.z>515&&c.p.z<573.4).length
  run(2)
  const first=here()
  assert.ok(first>=18,first+' cars when he comes')
  eye.set(0,1.7,-700)
  run(6)
  eye.set(60,1.7,556)
  run(4)
  assert.ok(here()>=first-1,here()+' of '+first+' cars when he comes back')
})
