import test from 'node:test'
import assert from 'node:assert/strict'
import {MAT,part,rot,stack,vec,waterTower,yard} from '../tools/steel-yard.mjs'
import {fuelTank} from '../src/game/steelwork-parts.js'
import {createStructures} from '../src/game/steelwork.js'
import {frameOf} from '../src/game/block.js'
import {makeTower} from '../src/game/district.js'
import {seeded} from '../src/game/common.js'
import {FREIGHTER,harbour,moveTo,speedOf} from './helpers/harbour.js'
import {tankRun} from './helpers/tank.js'

// What runs into a structure, and what a structure falls on.

const post=(id,x,z,extra={})=>({id,mass:4,parts:[part(x,4,z,.6,8,.6,0x777777,MAT.METAL)],...extra})
const posts=(name,...members)=>({name,category:'crane',x:0,z:0,members})
const standing=s=>s.members.filter(m=>m.standing).length
// The system of structures in a city that was built without the others.
function raise(arena){
  arena.structures=createStructures(arena)
  arena.systems=[arena.structures]
  return arena.structures
}

test('a house that comes down takes along what stands under it',async t=>{
  const {a,s}=await yard(t,[waterTower(0,0),waterTower(60,0)])
  const block={p:vec(0,32,0),q:rot(),s:vec(16,12,16),velocity:vec(0,-14,0),axis:vec(0,1),spin:0,motionStep:1/60,chain:{unpaid:true},
    hulls:[{p:vec(),s:vec(16,12,16),q:rot(),half:vec(8,6,8),offset:vec()}],parts:[part(0,0,0,16,12,16,0x999999,MAT.CONCRETE)]}
  for(let i=0;i<70;i++){
    a.time+=1/60
    block.p.addScaledVector(block.velocity,1/60)
    block.frame=frameOf(block)
    s.under(block)
  }
  assert.ok(!s.list[0].ids.get('tank').standing)
  assert.ok(block.velocity.y>-14,'the steel takes some of its speed')
  assert.equal(standing(s.list[1]),5)
  assert.equal(a.score.total,0,'the house fell by itself')
})

test('a ship takes away the leg that it runs into and loses speed',t=>{
  const {arena,run,board}=harbour(t),boat=board(FREIGHTER),crane=raise(arena).add({...posts('Jetty',{id:'leg',mass:20,parts:[part(0,4,0,1.4,16,1.4,0x777777,MAT.METAL)]},
    {id:'deck',on:['leg'],mass:30,parts:[part(0,12.5,0,8,1,8,0x777777,MAT.METAL)]}),x:-300,z:200})
  moveTo(boat,-300-boat.s.x*.5-12,200,0,6)
  let before=0
  run(5,'W',()=>{if(crane.ids.get('leg').standing)before=speedOf(boat)})
  assert.ok(!crane.ids.get('leg').standing&&!crane.ids.get('deck').standing)
  assert.ok(before>3&&speedOf(boat)>1,'and it goes on')
  assert.ok(boat.hp<boat.maxHp)
})

test('a tank drives through a post and stops at the foot of a chimney',t=>{
  const run=tankRun(t,{x:0,z:180}),{arena,tank,keys}=run
  const structures=raise(arena)
  const thin=structures.add({...posts('Rack',post('post',0,0)),x:0,z:160}).members[0]
  const thick=structures.add({...stack(0,120,3),name:'Chimney'}).members[0]
  run.start()
  keys.add('KeyW')
  run.step(4.2)
  assert.ok(!thin.standing,'the post is down')
  assert.ok(tank.p.z<158,'and behind it, z='+tank.p.z)
  run.step(5)
  assert.ok(thick.standing,'the chimney is not')
  assert.ok(tank.p.z>123,'z='+tank.p.z)
})

test('a heavy piece that is thrown breaks a leg, a light one leaves it alone',async t=>{
  const {a,s,run}=await yard(t,[posts('Crane',post('a',0,0),post('b',0,20))])
  const [left,right]=s.list[0].members
  const slab=(z,mass)=>a.addRubble({kind:'rubble',active:true,rubble:true,p:vec(-6,3,z),q:rot(),s:vec(1.4,1.4,1.4),mass,
    parts:[part(0,0,0,1.4,1.4,1.4,0x888888,MAT.CONCRETE)]},vec(24,2,0),false)
  slab(0,9)
  slab(20,.1)
  run(1)
  assert.ok(!left.standing)
  assert.ok(right.standing&&right.hp>right.maxHp*.9)
})

test('a stack that falls on a house breaks its front',async t=>{
  const tower=makeTower(26,0,3,3,8,1,seeded(5),3)
  tower.kind='tower'
  tower.floorsAtStart=tower.rows.length
  const {a,s,run}=await yard(t,[stack(0,0,6)],{towers:[tower]})
  const bays=()=>tower.rows.reduce((n,row)=>n+row.tiles.filter(tile=>tile.alive).length,0),whole=bays()
  s.fell(s.list[0],vec(1))
  run(7)
  assert.ok(bays()<whole-3,`${whole-bays()} bays are gone`)
})

test('names of categories, a shaken structure, and one that comes from elsewhere',async t=>{
  const {a,s,run}=await yard(t,[{...waterTower(0,0),category:'tank'},{...waterTower(30,0),category:'machine'}])
  assert.deepEqual(s.list.map(b=>[b.category,b.kind]),[['tank','tankfarm'],['machine','structure']])
  const [one]=s.list,hp=()=>one.members.reduce((n,m)=>n+m.hp,0),full=hp()
  s.shake(one,.4)
  assert.ok(hp()<full&&one.members.every(m=>m.standing))
  for(let i=0;i<40;i++)s.shake(one,1)
  assert.ok(standing(one)<5)
  const before=s.list.length
  const w=s.drop({name:'Wagon',category:'train',members:[{id:'box',mass:20,parts:[part(0,2,0,3,3,12,0x555555,MAT.METAL)]}]},{p:vec(80,6,0),v:vec(12,0,0)})
  assert.ok(w.body.isDynamic()&&s.wrecks.has(w)&&s.list.length===before)
  run(3)
  assert.ok(w.p.x>85&&w.p.y<3)
  const bodies=a.physics.scene.bodies.len()
  s.discard(w)
  assert.ok(!w.body&&!s.wrecks.has(w)&&a.physics.scene.bodies.len()===bodies-1&&!a.objects.includes(w))
})

test('fuel in a piece that falls hard goes up when it lands',async t=>{
  const {s,run,of}=await yard(t,[{name:'High tank',category:'tankfarm',x:0,z:0,members:[
    post('leg',0,0,{parts:[part(0,7,0,1,14,1,0x777777,MAT.METAL)]}),
    {id:'drum',on:['leg'],mass:12,fuel:7,parts:[part(0,16,0,4,4,4,0x888888,MAT.METAL,rot(),'barrel')]}]}])
  s.strike(s.list[0].ids.get('leg'),900,vec(-.5,4,0),vec(1))
  assert.equal(of('tankRupture').length,0)
  run(7)
  assert.equal(of('tankRupture').length,1)
  assert.ok(of('petrolBlast')[0].p.y<6)
})

test('a chimney that falls along a street flattens the car that waits there',t=>{
  const run=tankRun(t,{x:0,z:180,traffic:true}),{arena}=run,structures=raise(arena)
  const car=arena.cars.find(c=>c.kind==='car'&&!c.active)
  for(const c of [...arena.cars])if(c!==car&&Math.hypot(c.p.x,c.p.z-110)<90)arena.remove(c)
  car.p.set(.3,car.s.y*.5+.01,100)
  car.q.set(0,Math.SQRT1_2,0,Math.SQRT1_2)
  car.velocity=car.speed=0
  car.turn=null
  arena.physics.guides.stale=true
  const height=car.s.y,chimney=structures.add(stack(0,128,6))
  arena.physics.sync()
  structures.fell(chimney,vec(0,0,-1))
  run.step(8)
  assert.ok(car.wrecked,'nobody drives it any more')
  assert.ok(car.s.y<height*.5,`${car.s.y} of ${height} m`)
  assert.ok([...structures.wrecks].some(w=>w.p.z<105&&w.p.y<6),'the chimney lies in the street')
})
