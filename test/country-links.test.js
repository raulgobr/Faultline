import test from 'node:test'
import assert from 'node:assert/strict'
import {Arena} from '../src/game/arena.js'
import {Player} from '../src/game/player.js'
import {Response} from '../src/game/response.js'
import {Physics,stepSize as dt} from '../src/game/physics.js'
import {closeSystems,createSystems,hearSystems} from '../src/game/systems.js'
import {stockGarage} from '../src/game/garage.js'
import {board,drive} from '../src/game/pilot.js'
import {heightAt} from '../src/game/terrain.js'
import {STATIONS} from '../src/game/cableway-line.js'
import {COUNTRY} from '../src/game/operations-country.js'
import {vec} from '../src/game/common.js'

await Physics.ready()

// What the open country does for the city: roads and a power line that can be lost,
// helicopters that are kept busy, and the operations that make use of it.
function land(t,areas,eye){
  const player=new Player(),news=[],ears=[]
  const arena=new Arena('free',(kind,p,size,dir,obj)=>{
    if(kind==='notice')news.push(obj.text)
    if(arena?.listeners)hearSystems(arena,kind,p,size,dir,obj)
    for(const goal of ears)goal.hear?.(kind,p,size,dir,obj)
  },false,{areas})
  player.eye.copy(eye)
  player.flying=false
  arena.response=new Response(arena,player)
  createSystems(arena,player)
  stockGarage(arena)
  t.after(()=>{closeSystems(arena);arena.dispose()})
  const input={held:()=>false,stickX:0,stickY:0,consumeFire:()=>false}
  return {arena,player,news,
    step(seconds){for(let i=Math.round(seconds/dt);i>0;i--)arena.step(dt,player.craft?drive(arena,player,input,dt):{origin:player.eye,dir:player.dir})},
    start(id){
      const mission=COUNTRY.find(m=>m.id===id),goals=mission.goals(mission.find(arena),arena,player)
      ears.push(...goals)
      return {goals,medal:()=>mission.medal({goals},arena)}
    }}
}

test('a forest fire below the pylons leaves the north dark, and far from them it is worth gold',t=>{
  const {arena,news,start}=land(t,['pinewood','hills'],vec(-560,40,-900)),{wildfire,country}=arena,{goals:[goal],medal}=start('wind')
  const lit=()=>[[-900,-1050],[-100,-950],[100,-1450]].map(([x,z])=>arena.power.lit(x,z))
  assert.deepEqual(lit(),[true,true,true])
  wildfire.ignite({x:-500,y:heightAt(-500,-1200),z:-1200},8,true)
  for(let s=0;s<240&&country.line.up;s+=.1){
    arena.time+=.1
    arena.physics.steps++
    arena.weather.wind.set(0,0,8)
    wildfire.step(.1)
  }
  goal.look()
  assert.ok(country.line.burnt)
  assert.deepEqual(lit(),[false,false,false])
  assert.equal(news.filter(a=>a==='The fire took the power line').length,1)
  assert.ok(goal.progress===1&&medal()===3)
})

test('with the fire watch gone nobody comes to a forest fire',t=>{
  const {arena,news}=land(t,['pinewood'],vec(-560,40,-900)),{watch}=arena.wildfire
  const cabin=arena.structures.list.find(s=>s.def.role==='firewatch').ids.get('cabin')
  assert.equal(watch.blind,false)
  arena.structures.strike(cabin,1e5,cabin.p.clone())
  assert.equal(watch.blind,true)
  arena.wildfire.ignite({x:-500,y:heightAt(-500,-1200),z:-1200},20,true)
  // With it the helicopter is there after a minute.
  for(let i=0;i<1000;i++){arena.time+=.1;arena.physics.steps++;arena.wildfire.step(.1)}
  assert.ok(watch.known&&!watch.busy)
  assert.ok(!news.includes('Forest fire reported'))
})

test('helicopters fly to cabins that hang still, for three minutes at most',t=>{
  const {arena,step}=land(t,['highmoor'],vec(57,20,-1560)),{cableway}=arena
  for(let i=0;i<90&&!cableway.cabins.some(c=>c.state==='run'&&c.v>3);i++)step(1)
  assert.equal(cableway.bound,0)
  const way=cableway.cabins.find(c=>c.state==='run'),{side}=way,rope=cableway.ropes.find(side,way.span()<3?4:1)
  cableway.snap(rope,'haul',rope.knots[rope.knots.length>>1])
  step(20)
  assert.equal(cableway.bound,2)
  assert.ok(cableway.rescue.lifter.out,'one of them shows')
  step(190)
  assert.equal(cableway.bound,0)
})

test('the store closes the quarry road for good, and a crater as wide as a road does the same',t=>{
  const {arena,step,news}=land(t,['quarry'],vec(905,6,-1330)),{country}=arena
  assert.ok(['farm','pass','sawmill','quarry'].every(id=>country.road(id)))
  const {ids}=arena.structures.list.find(s=>s.def.role==='store'),store=ids.get('store')
  arena.structures.strike(store,1e4,store.p.clone())
  step(4)
  assert.equal(country.road('quarry'),false)
  assert.ok(news.includes('Rock on the quarry road'))
  arena.craters.list.push({x:168,z:-1230,radius:3,depth:1})
  arena.craters.revision++
  country.look(.5)
  assert.ok(country.road('pass'),'cars get around a small one')
  arena.craters.list.push({x:168,z:-1230,radius:9,depth:3})
  arena.craters.revision++
  country.look(.5)
  assert.equal(country.road('pass'),false)
})

test('a truck with explosives goes up when it is hit, and whoever drives it gets away alive',t=>{
  const {arena,player,step,start}=land(t,['quarry'],vec(930,1.9,-1480))
  step(.2)
  const {loads}=arena.quarry,{goals:[goal],medal}=start('bigbang'),[load]=loads.list,{u}=load
  assert.equal(loads.list.length,2)
  player.eye.set(u.p.x+4,u.p.y,u.p.z)
  board(arena,player)
  step(.5)
  assert.equal(player.craft.obj,u)
  // As if he had come from far away.
  load.from.x-=650
  arena.blast(u.p.clone().add(vec(4,0,0)),6)
  step(.5)
  assert.ok(!player.craft&&arena.response.hp>0)
  assert.ok(!loads.list.includes(load)&&arena.craters.list.length>0)
  assert.ok(goal.progress===1&&medal()===2)
})

test('the broken dam stays broken, and the wave takes the farm road',t=>{
  const {arena,player,step,start}=land(t,['reservoir','goldfield'],vec(640,30,-1100)),{reservoir,country}=arena,{goals:[goal]}=start('highwater')
  player.flying=true
  for(const b of reservoir.blocks)if(b.row===2&&Math.abs(b.k)<2)arena.structures.strike(b.m,1e4)
  step(.5)
  reservoir.left=0
  step(1)
  assert.ok(reservoir.broken&&country.road('farm'))
  reservoir.field.front.time=60
  step(4)
  goal.look()
  step(5)
  goal.look()
  assert.ok(reservoir.broken&&!country.road('farm'))
  assert.equal(goal.progress,1)
})

test('one cut wire takes the television off the air, and the last cabin needs a ride first',t=>{
  const {arena,step,start}=land(t,['hills','highmoor'],vec(-180,3,-1040)),{goals:[mast],medal}=start('deadair'),{goals:[up,cut]}=start('cabin')
  const wire=arena.structures.list.find(s=>s.name==='Television mast').ids.get('guy40')
  arena.structures.strike(wire,1e4,wire.p.clone())
  step(1)
  mast.look()
  assert.ok(mast.progress===1&&medal()===3)
  up.look()
  const rope=arena.cableway.ropes.find(1,1)
  arena.cableway.snap(rope,'haul',rope.knots[rope.knots.length>>1])
  up.look()
  assert.ok(cut.progress===0&&!!up.failed,'without a ride it does not count')
  assert.ok(STATIONS[1].y>STATIONS[0].y)
})
