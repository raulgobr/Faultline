import test from 'node:test'
import assert from 'node:assert/strict'
import {Physics,stepSize} from '../src/game/physics.js'
import {Arena} from '../src/game/arena.js'
import {createSystems,hearSystems} from '../src/game/systems.js'
import {stockGarage} from '../src/game/garage.js'
import {vec} from '../src/game/common.js'

// Highmoor while something happens to it: its chalets fall and burn, its bell rings, and
// fire spreads between the chalets, the houses at the square and the forest.
await Physics.ready()
const dir=vec(0,0,-1)
function village(t,eye=vec(98,1.7,-1446)){
  const events=[]
  let arena=null
  arena=new Arena('free',(...a)=>{events.push({kind:a[0],p:a[1]?.clone?.(),size:a[2]});if(arena?.listeners)hearSystems(arena,...a)},false,{areas:['highmoor']})
  createSystems(arena,{eye,dir,velocity:vec()})
  // Only what the test itself starts shall happen.
  arena.wildlife=null
  t.after(()=>arena.dispose())
  const run=seconds=>{for(let i=Math.round(seconds/stepSize);i>0;i--)arena.step(stepSize,{origin:eye,dir,weapon:0,fire:false})}
  const count=kind=>events.filter(e=>e.kind===kind).length
  return {arena,run,count,events,town:arena.highmoor}
}
const named=(arena,name)=>arena.structures.list.find(s=>s.name===name)

test('a chalet that loses a wall keeps standing, and its roof falls with the second one',t=>{
  const {arena,run}=village(t),s=arena.highmoor.homes[9],up=id=>s.ids.get(id).standing,cut=id=>arena.structures.strike(s.ids.get(id),1e4,s.ids.get(id).p.clone(),dir)
  cut('sR')
  run(1.5)
  assert.ok(up('loft')&&up('lF')&&up('rFL'),'the other walls carry it')
  cut('sF')
  run(1.5)
  assert.ok(!up('lF')&&!up('balcony0')&&!up('rFR'),'the gable comes down, and with it the balcony and the slope over the lost wall')
  assert.ok(up('rFL')&&up('lB'),'the other slope still rests on two sides')
  cut('sL')
  run(1.5)
  assert.ok(!up('loft')&&!up('rFL')&&!up('chimney'),'now the floor goes too, and the chimney')
})

test('the bell rings when it is hit, swings out, and clangs when the belfry is gone',t=>{
  const {arena,run,count,town}=village(t),{bell}=town,chapel=named(arena,'Highmoor chapel')
  run(1)
  // From the main street, 24 m away. The scene is asked about places as seen from the eye.
  const placed=[],scene={eye:vec(52,9,-1414),visible:(x,y,z)=>Math.hypot(x,y,z)<30,closeTo:()=>false,model:parts=>parts,moving:{place:(model,p)=>placed.push({shape:model[0].shape,p:p.clone()})}}
  town.draw(scene,null,false)
  assert.equal(placed.length,1,'one sees it hang in the belfry')
  assert.ok(placed[0].shape==='churchBell'&&placed[0].p.distanceTo(vec(34,15.17,-1428))<.1)
  assert.equal(count('churchBell'),0)
  arena.structures.strike(chapel.ids.get('bell'),20,bell.p.clone(),dir)
  run(.2)
  assert.equal(count('churchBell'),1,'a shot rings it once')
  run(2)
  assert.ok(Math.abs(bell.angle)>.01,'and it swings')
  arena.structures.strike(chapel.ids.get('belfry'),1e4,bell.p.clone(),dir)
  const before=count('churchBell')
  run(3)
  assert.ok(!bell.hangs)
  assert.ok(count('churchBell')>before,'it clangs on its way down')
  const parts=chapel.ids.get('bell').parts
  assert.ok(parts.some(a=>a.shape==='churchBell'),'what has fallen is a bell')
})

test('a burning chalet raises the alarm, and the bell tolls until it is over',t=>{
  const {arena,run,count,town}=village(t),s=town.homes[9]
  arena.random=()=>.03
  assert.ok(arena.timber.ignite(s.p.clone().add(vec(0,4,0)),6))
  run(14)
  assert.ok(town.alight.length>=3,town.alight.length+' members burn')
  assert.ok(town.alarm&&town.lit.has(s))
  assert.ok(count('churchBell')>4,count('churchBell')+' strokes of the bell')
  assert.ok(count('alphorn')>=1)
  assert.equal(count('notice'),1)
  arena.timber.list.length=0
  run(9)
  assert.ok(!town.alarm&&!town.bell.rope)
})

test('fire goes from a chalet to a house at the square and from a house to a chalet',t=>{
  const {arena,town}=village(t),{blaze,timber}=arena,house=arena.city.towers.find(b=>b.name==='MOUNTAIN RESCUE')
  arena.random=()=>.01
  const s=town.homes[0],m=s.ids.get('lF')
  // A chalet beside the house: its flames are what counts, so they are put there.
  town.scan=0
  timber.list.push({m,p:vec(house.x-house.w/2-4,5,house.z),heat:1,since:0,bite:1e9,wants:1e9})
  town.around()
  assert.ok(blaze.of(house),'the house burns')
  timber.list.length=0
  blaze.fires.length=0
  blaze.fires.push({b:{x:s.p.x+14,z:s.p.z,w:10,d:10,top:12},count:5,unpaid:false,eye:vec()})
  town.scan=0
  town.around()
  assert.ok(timber.list.length===1&&timber.list[0].m.structure===s,'the chalet beside it burns')
  timber.list.length=blaze.fires.length=0
})

test('the forest on fire in front of the village rings the bell and counts burnt chalets',t=>{
  const {arena,run,count,town}=village(t),real=arena.wildfire,{villages}=real.town
  real.town.look(0)
  const here=real.town.villages.find(v=>v.name==='Highmoor')
  assert.ok(here,villages?.length+' villages')
  // The real fire goes its own way: this one stands still at the edge.
  arena.wildfire={town:{threat:here,villages:real.town.villages},plumes:{list:[{p:vec(-200,0,-1460)}]},burning:9,step(){},event(){},heat:()=>0,hot:()=>false,ignite:()=>0}
  run(7)
  assert.ok(town.alarm)
  assert.ok(town.danger.x===-200,'they look where it burns')
  assert.ok(count('churchBell')>2)
  const before=here.lost
  arena.timber.ignite(town.homes[0].p.clone().add(vec(0,4,0)),6)
  run(1.2)
  assert.equal(here.lost,before+1)
  arena.wildfire=real
})

test('a snow groomer waits beside the ski jump for the player',t=>{
  const {arena}=village(t)
  stockGarage(arena)
  const entry=arena.garage.find(a=>a.kind==='groomer')
  assert.ok(entry,'it can be entered')
  assert.ok(Math.hypot(entry.p.x-262,entry.p.z+1512)<40)
  assert.ok(entry.obj.wheels.length===4&&entry.obj.hp>0)
})

test('the hill under the ski jump carries people, and the snow lies on the slope where they land',t=>{
  const {arena}=village(t),x=262,z=-1512,down=vec(0,-1),height=at=>arena.physics.ray(vec(x,9,z+at),down,20,null,true)?.p.y
  // Ridge in the middle, 2.85 m high, both feet near the street.
  const heights=[3,9,15,21,27].map(height)
  for(const [i,want] of [.69,1.77,2.85,1.77,.69].entries())assert.ok(Math.abs(heights[i]-want)<.16,`${heights[i]} m instead of ${want} m`)
  const strip=arena.city.fixed.find(a=>a.p.x===x&&a.s.z>15&&a.s.z<16&&a.s.y<.2)
  assert.ok(strip.p.z>z+15&&strip.p.z<z+30,'beyond the ridge')
  assert.ok(Math.abs(strip.p.y-1.56)<.02,'on the slope, not over it')
})

test('the snow that breaks from the summit rings the bell before it is down',t=>{
  const {arena,run,count,town}=village(t)
  run(1)
  assert.ok(!town.alarm)
  arena.cableway.snow.release(1,0)
  run(4)
  assert.ok(arena.cableway.snow.running>0,'it is still under way')
  assert.ok(town.alarm&&town.bell.rope)
  assert.ok(count('churchBell')>0&&count('alphorn')>0)
  assert.ok(town.danger.y>20&&town.danger.z<-1588,'people look up at the slope')
})

test('the ballroom keeps its roof without one wall and loses a quarter with the second',t=>{
  const {arena,run}=village(t),s=named(arena,'Ballroom'),up=id=>s.ids.get(id).standing,cut=id=>arena.structures.strike(s.ids.get(id),1e4,s.ids.get(id).p.clone(),dir)
  run(.5)
  assert.ok(s.members.every(m=>m.standing),'it stands by itself')
  cut('front0')
  run(1.5)
  assert.ok(s.members.filter(m=>m.id.startsWith('roof')).every(m=>m.standing),'one wall is not enough')
  cut('left1')
  run(1.5)
  assert.ok(!up('roofLF'),'the quarter over both lost walls comes down')
  assert.ok(up('roofRF')&&up('roofRB')&&up('roofLB'),'the other three stay')
})
