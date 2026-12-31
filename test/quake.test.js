import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Quake,rhythm,swell,weakness} from '../src/game/quake.js'
import {Cracks,inStreet} from '../src/game/quake-cracks.js'
import {MOOD} from '../src/game/crowd-mood.js'
import {crushCar} from '../src/game/tank-ram.js'
import {seeded,vec} from '../src/game/common.js'
import {emptyCity,struckCity} from './helpers/disaster-city.js'

const SECONDS=25

test('the ground moves in waves that grow and fade',()=>{
  const at=Array.from({length:SECONDS*20+1},(_,i)=>swell(i/20,SECONDS))
  assert.equal(at[0],0)
  assert.equal(at.at(-1),0)
  const most=(from,to)=>Math.max(...at.slice(from*20,to*20))
  assert.ok(most(0,4)<most(5,9)&&most(5,9)<most(10,17),'grows')
  assert.ok(most(22,25)<most(10,17)*.7,'fades')
  let waves=0
  for(let i=1;i<at.length-1;i++)if(at[i]>at[i-1]&&at[i]>=at[i+1])waves++
  assert.ok(waves>=3&&waves<=6,waves+' waves')
  assert.ok(Math.max(...at)<=1)
})

test('every block swings at the pace of its tallest building, and a tower slower than a house',()=>{
  assert.ok(rhythm(120)>rhythm(16)*2)
  const {arena,disasters,run}=emptyCity()
  const house=(x,z,top)=>({x,z,w:26,d:26,top,base:0,rows:[{tiles:[],load:9,capacity:10,scar:0}],crown:[]})
  arena.city.towers=[house(28,28,120),house(-28,28,14)]
  disasters.start('quake')
  const {sway}=disasters,beat=(x,z)=>sway.beats[(Math.floor(x/56)-sway.x)*8+Math.floor(z/56)-sway.z]
  assert.ok(beat(28,28)<beat(-28,28)*.6)
  assert.equal(beat(84,28),0,'nothing stands there')
  arena.viewer.set(28,121.7,28)
  run(5)
  assert.ok(sway.perch===1&&sway.perchX===0&&sway.perchZ===0,'the roof under the player stands still')
  arena.viewer.set(3,1.7,96)
  arena.city.towers=[]
  run(7)
  assert.ok(sway.power>.3&&Math.abs(sway.time-12)<.05)
  assert.equal(sway.perch,0)
  run(14)
  assert.equal(disasters.sway,null)
})

test('damaged, slender and brittle buildings are the first to give way',()=>{
  const house=(o={})=>({w:26,d:26,top:40,style:0,rows:[{load:10,capacity:10,scar:0}],...o})
  assert.ok(weakness(house({rows:[{load:6,capacity:10,scar:1}]}))>weakness(house())+1)
  assert.ok(weakness(house({residential:true}))>weakness(house()))
  assert.ok(weakness(house({top:150}))>weakness(house()))
})

test('cracks open in streets only, grow outwards and never lie under a building or over a pit',()=>{
  const arena={random:seeded(5),streetHeight:p=>p.z>70?-2:0,city:{towers:[{x:0,z:40,w:8,d:8,rows:[{}]}]}}
  const cracks=new Cracks(arena),crack=cracks.open(0,20,0,60,.4)
  assert.ok(crack.lines.length>1,'it branches')
  for(const {part} of crack.pieces){
    assert.ok(part.p.z<=71,'nothing over the pit')
    assert.ok(Math.abs(part.p.x)>4||Math.abs(part.p.z-40)>4,'nothing under the house')
  }
  const counts=[]
  for(let i=0;i<40;i++){
    for(let k=0;k<6;k++)cracks.step(1/60)
    counts.push(crack.parts.length)
  }
  assert.ok(counts[0]<counts[8]&&counts[8]<counts.at(-1),counts.join())
  cracks.step(9)
  const {revision}=cracks
  cracks.step(1)
  assert.equal(cracks.revision,revision,'a crack that has opened costs nothing')
  assert.equal(cracks.open(0,340,0,30,.4),null,'there is no road in the harbour')
  assert.ok(inStreet(3,28)&&!inStreet(28,28))
  for(let i=0;i<14;i++)cracks.open(56,20,0,30,.3)
  assert.ok(cracks.list.length<=9)
})

test('an earthquake wrecks part of the city, one building after another, and pays nobody',async t=>{
  const {arena,player,response,disasters,events,heard,free,run}=await struckCity(t)
  const active=arena.active.size,lamps=arena.objects.filter(o=>o.kind==='lamp'&&o.active).length
  const panes=()=>arena.city.towers.reduce((n,b)=>n+(b.boreRevision||0),0),before=panes()
  assert.ok(disasters.start('quake',{seconds:14}))
  const {run:quake}=disasters,victims=quake.victims.map(v=>v.b),times=quake.victims.map(v=>v.at)
  assert.ok(victims.length>=3&&victims.length<=7,victims.length+' victims')
  assert.equal(new Set(victims).size,victims.length)
  assert.ok(!victims.some(b=>b.landmark))
  for(let i=1;i<times.length;i++)assert.ok(times[i]-times[i-1]>.4,'spread over the time')
  assert.ok(times[0]>2.5)
  let braked=0
  run(16,()=>{
    braked=Math.max(braked,arena.cars.filter(c=>c.impactStopUntil>arena.time).length)
  })
  assert.equal(disasters.active,null)
  const falls=heard('collapse')
  assert.ok(falls.length>=2,falls.length+' fell')
  assert.ok(falls.some((e,i)=>i&&e.time-falls[i-1].time>1),'not all at once')
  assert.ok(heard('shatter').length>8,'glass comes down')
  assert.ok(panes()-before>3,'windows are gone')
  assert.ok(arena.objects.filter(o=>o.kind==='lamp'&&o.active).length>lamps,'lamps topple')
  assert.ok(arena.active.size>active+10)
  assert.ok(braked>20,braked+' cars stopped')
  assert.ok(disasters.cracks.list.length>=2,'the streets crack')
  assert.ok(arena.craters.list.length>=1,'and sink')
  assert.ok(events.some(e=>e.kind==='creak'))
  assert.ok(free(),'points '+arena.score.total+', wanted '+response.points)
  assert.ok(player.eye.distanceTo(vec(3,1.7,96))<.01,'the player stands still')
})

test('the harbour rocks, and a bridge loses a plate without falling',async t=>{
  const {arena,disasters,run}=await struckCity(t)
  const boats=arena.boats.filter(b=>b.afloat)
  assert.ok(boats.length)
  const cells=()=>arena.bridges.reduce((n,b)=>n+b.units.reduce((m,u)=>m+(u.role==='deck'?u.cells.filter(c=>c.alive).length:0),0),0),before=cells()
  disasters.start('quake',{seconds:12})
  let rolled=0
  run(10,()=>{for(const b of boats)rolled=Math.max(rolled,Math.abs(b.spin.x))})
  assert.ok(rolled>.02,'roll '+rolled)
  const lost=before-cells()
  assert.ok(lost>=1&&lost<=6,lost+' plates')
  assert.ok(arena.bridges.every(b=>b.units.filter(u=>u.standing).length>b.units.length*.9))
})

test('people run out, crouch while it is worst, and some fall',async t=>{
  const {arena,disasters,run}=await struckCity(t,{crowd:true})
  const {crowd}=arena,near=a=>!a.dead&&Math.hypot(a.p.x-3,a.p.z-96)<120&&a.role==='civilian'
  const afraid=()=>crowd.people.filter(a=>near(a)&&(a.panic>0||a.act)).length
  const calm=afraid()
  disasters.start('quake',{seconds:13})
  let scared=0,crouched=0
  run(9,()=>{
    if(Math.round(arena.time*60)%15)return
    scared=Math.max(scared,afraid())
    crouched=Math.max(crouched,crowd.people.filter(a=>near(a)&&a.act===MOOD.SHELTERING).length)
  })
  assert.ok(scared>calm+15,calm+' then '+scared)
  assert.ok(crouched>=3,crouched+' crouched')
})

test('a building with the player in it is spared, and so is one next door',()=>{
  const {arena,player}=emptyCity()
  const house=(x,z)=>({x,z,w:20,d:20,top:24,base:0,style:0,crown:[],rows:Array.from({length:6},(_,f)=>({f,load:9,capacity:10,scar:0,tiles:[]}))})
  const home=house(30,0)
  arena.city.towers=[home,house(12,0),house(60,0),house(-60,0),house(0,70),house(0,-70)]
  arena.inside={tower:home}
  for(let i=0;i<20;i++){
    const quake=new Quake(arena,player)
    quake.near=arena.city.towers
    const victims=quake.choose().map(v=>v.b)
    assert.ok(!victims.includes(home)&&!victims.includes(arena.city.towers[1]))
    assert.ok(victims.length>=3)
  }
})

test('steel that lands on a car in moving traffic flattens it',async t=>{
  const {arena,run}=await struckCity(t)
  run(.2)
  const car=arena.cars.find(c=>!c.active&&c.body&&c.kind==='car'&&c.hulls.length>c.colliders.length)
  assert.ok(car,'one that still follows its lane')
  assert.ok(crushCar(arena,car))
  assert.equal(car.colliders.length,car.hulls.length)
  assert.ok(car.active&&car.wrecked&&car.s.y<.5,car.s.y+' m high')
})
