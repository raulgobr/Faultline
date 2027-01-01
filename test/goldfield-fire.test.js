import test from 'node:test'
import assert from 'node:assert/strict'
import {Arena} from '../src/game/arena.js'
import {Physics} from '../src/game/physics.js'
import {Player} from '../src/game/player.js'
import {createSystems,hearSystems} from '../src/game/systems.js'
import {vec} from '../src/game/common.js'
import {drawLamps} from '../src/game/areas/goldfield-lamps.js'

await Physics.ready()
const eye=vec(716,1.9,-1040),dir=vec(0,0,-1)
function farms(){
  let arena
  const player=new Player()
  player.eye.copy(eye)
  const heard=[]
  arena=new Arena('free',(...a)=>{if(arena?.listeners)hearSystems(arena,...a);heard.push(a[0])},false,{areas:['goldfield']})
  createSystems(arena,player)
  const own=arena.structures.list.filter(s=>s.area==='goldfield')
  const run=seconds=>{for(let i=0;i<seconds*60;i++)arena.step(1/60,{origin:eye,dir})}
  // A minute of fire in a few steps: it looks around four times a second, the solver need not.
  const burn=seconds=>{for(let i=0;i<seconds*4;i++){arena.time+=.25-1/60;arena.step(1/60,{origin:eye,dir})}}
  return {arena,own,run,burn,heard,find:name=>own.find(s=>s.name===name)}
}
const lost=s=>s.members.filter(m=>!m.standing).length

test('a spark in the straw burns the hay barn down and hands brands to the forest',()=>{
  const {arena,burn,find}=farms(),barn=find('Hay barn'),brands=[]
  arena.wildfire={burning:0,hot:()=>false,ignite:p=>brands.push(p),heat:()=>0,plumes:{list:[]}}
  const {fire}=arena.farms
  assert.equal(fire.active,false)
  arena.emit('ignite',barn.p.clone().setY(2),4)
  assert.equal(fire.alight.length,1)
  burn(12)
  assert.ok(fire.alight.length>=5,fire.alight.length+' members burn after twelve seconds')
  burn(60)
  assert.ok(lost(barn)>=6,lost(barn)+' members have fallen')
  assert.ok(brands.length>0)
  assert.ok(fire.alight.length<=56)
})
test('a bale that burns lights the stack around it, takes its fire along and ends black',()=>{
  const {arena,burn}=farms(),{fire}=arena.farms,stack=fire.bales.filter(o=>Math.hypot(o.p.x-727,o.p.z+1069)<6)
  assert.ok(stack.length>=6)
  arena.emit('ignite',stack[0].p.clone(),1)
  const [f]=fire.pools
  assert.ok(f.o===stack[0]&&f.p===f.o.p&&!fire.alight.length)
  burn(24)
  assert.ok(stack.filter(o=>o.lit).length>=3,stack.filter(o=>o.lit).length+' bales have caught')
  burn(36)
  assert.ok(stack[0].parts.every(a=>a.coverage>1)&&!fire.pools.includes(f))
})
test('the load of a hay lorry burns on, goes along with it, lights the stack beside it and blows up the tank',()=>{
  const {arena,burn}=farms(),{fire}=arena.farms,lorry=arena.cars.find(c=>c.kind==='straw'&&Math.hypot(c.p.x-726.5,c.p.z+1065.6)<2)
  assert.ok(lorry&&!fire.pools.length)
  arena.emit('ignite',lorry.p.clone(),1)
  const f=fire.pools.find(f=>f.o===lorry)
  assert.ok(f&&fire.pools.length===1)
  arena.activate(lorry)
  lorry.body.setTranslation({x:lorry.p.x+1,y:lorry.p.y,z:lorry.p.z},true)
  burn(2)
  assert.ok(Math.hypot(f.p.x-lorry.p.x,f.p.z-lorry.p.z)<1.8&&Math.abs(lorry.p.x-727.5)<.5,'the fire stays on the lorry')
  burn(20)
  assert.ok(fire.bales.some(o=>o.lit)||fire.alight.length>0,'what stands beside it has caught')
  burn(16)
  assert.ok(lorry.wrecked===true)
})
test('one fire sees to the farms, not two',()=>{
  const {arena,find}=farms(),barn=find('Red barn')
  arena.emit('ignite',barn.p.clone().setY(2),6)
  assert.ok(arena.farms.fire.alight.some(f=>f.s===barn))
  assert.equal(arena.timber.list.length,0)
})
test('fire out of the forest lights a building of the farms',()=>{
  const {arena,burn,find}=farms(),barn=find('Hay barn')
  arena.wildfire={burning:9,hot:(x,z)=>Math.hypot(x-barn.p.x,z-barn.p.z)<30,ignite(){},heat:()=>1,plumes:{list:[]}}
  burn(25)
  assert.ok(arena.farms.fire.alight.some(f=>f.s===barn)||arena.farms.fire.burnt>0)
})
test('a wall that is shot through lets the grain run, and a torn ring lets go of a heap',()=>{
  const {arena,run,find}=farms(),store=find('Grain store'),{grain}=arena.farms,wall=store.ids.get('b10')
  arena.structures.strike(wall,wall.maxHp*.5,wall.p.clone().add(vec(0,0,-4)),vec(0,0,1))
  run(1)
  assert.ok(wall.standing)
  assert.equal(grain.streams.length,1)
  const heap=grain.heaps[0],before=heap.r
  run(3)
  assert.ok(heap.r>before)
  const ring=store.ids.get('b40')
  arena.structures.strike(ring,1e4,ring.p.clone(),vec(0,0,1))
  assert.equal(grain.heaps.length,2)
  run(9)
  assert.ok(grain.heaps[1].r>3)
})
test('a shot goes on through the glasshouses behind the first one',()=>{
  const {arena,run,find,heard}=farms(),pane=find('Greenhouse 1').ids.get('w5')
  arena.structures.strike(pane,60,pane.p.clone(),vec(1,0,0))
  run(1)
  assert.ok(lost(find('Greenhouse 2'))>0&&lost(find('Greenhouse 3'))>0)
  assert.ok(heard.includes('shatter'))
  assert.equal(arena.farms.shots.length,0)
})
test('the front of the reactor reaches the glass late, spread over many steps',()=>{
  const {arena,run,own}=farms(),houses=own.filter(s=>s.def.role==='glass'),gone=()=>houses.reduce((n,s)=>n+lost(s),0)
  arena.emit('reactorBlast',vec(840,10,-500),1)
  run(1)
  assert.equal(gone(),0)
  run(6)
  assert.ok(gone()>120,gone()+' panes have gone')
})
test('a pole that falls takes the current from the farms, and the arm over the field runs dry',()=>{
  const {arena,find}=farms(),p=vec(),pole=find('Overhead line').ids.get('pole2')
  assert.ok(arena.farms.rain(p)&&arena.power.lit(700,-1060))
  arena.structures.strike(pole,1e4,pole.p.clone(),vec(1,0,0))
  assert.ok(!arena.power.lit(700,-1060),'the yard is dark')
  assert.equal(arena.farms.rain(p),null)
  // At night the lamps of the yard tell it, and by day there are none to draw.
  const shown=(look,power)=>{
    const list=[]
    drawLamps({lit:{add:a=>list.push(a)},glow:{add(){}}},arena.farms.lamps,power,{eye,look})
    return list.length
  }
  assert.equal(shown('day',null),0)
  assert.ok(shown('night',null)>20&&shown('night',arena.power)<shown('night',null)-4,shown('night',arena.power)+' of '+shown('night',null)+' lamps still burn')
  // While night falls they get brighter with every picture.
  const shine=night=>{let sum=0;drawLamps({lit:{add:(p,k)=>{sum+=k}},glow:{add(){}}},arena.farms.lamps,null,{eye,look:'gold',light:{night,storm:0}});return sum}
  assert.ok(shine(1)>200&&Math.abs(shine(.4)-shine(1)*.4)<1e-6)
})
