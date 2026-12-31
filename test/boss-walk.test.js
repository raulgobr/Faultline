import test from 'node:test'
import assert from 'node:assert/strict'
import {bossRun,vec,dt} from './helpers/boss.js'
import {tread} from '../src/game/boss-crush.js'
import {Route} from '../src/game/boss-route.js'

test('it does not get stuck in five minutes of chasing somebody through the city',t=>{
  const run=bossRun(t),{arena,boss,player}=run
  run.ashore(0,168)
  const places=[[4,8],[-168,-100],[140,196],[-220,30],[200,-215],[-60,140],[60,-150],[-560,56],[-700,-170],[0,560],[170,650],[40,-600]]
  const from=vec().copy(boss.walk.at)
  let since=0,worst=0,where=null
  for(let i=0;i<300/dt;i++){
    const s=i*dt
    if(i%1500===0){
      const [x,z]=places[Math.floor(s/25)%places.length]
      player.eye.set(x,1.7,z)
      run.response.lastKnown.copy(player.eye)
      boss.guns.known.copy(player.eye)
      since=s
      from.copy(boss.walk.at)
    }
    run.response.hp=100
    run.response.coolAt=Infinity
    arena.time+=dt
    boss.step(dt)
    if(i%90===0)arena.rebuild()
    const at=boss.walk.at,far=Math.hypot(at.x-player.eye.x,at.z-player.eye.z)
    if(from.distanceToSquared(at)>16||far<70||boss.standing||boss.retreat){from.copy(at);since=s}
    if(s-since>worst){worst=s-since;where=[Math.round(at.x),Math.round(at.z),Math.round(far)]}
  }
  assert.ok(boss.walk.way>600,'walked only '+Math.round(boss.walk.way)+' m')
  assert.ok(worst<14,'stood still for '+worst.toFixed(1)+' s at '+where)
})

test('the way leads through streets and water and never along a bridge',t=>{
  const route=new Route(),at=vec()
  assert.ok(t)
  route.plan(vec(4,0,8))
  const start=route.landing(vec(4,0,8))
  assert.ok(start,'nowhere to come from')
  let n=start.node,steps=0,before=route.far[n]
  while(route.next[n]>=0){
    n=route.next[n]
    assert.ok(route.far[n]<before)
    before=route.far[n]
    route.place(n,at)
    steps++
    const bridge=Math.abs(at.x-56)<1&&Math.abs(at.z)>240&&Math.abs(at.z)<460
    assert.equal(bridge,false,'on a bridge at '+at.toArray())
  }
  assert.ok(steps>2&&steps<14)
  assert.ok(at.distanceTo(vec(0,0,0))<1)
})

test('a car under its foot is flat, and the player does not get a cent for it',t=>{
  const run=bossRun(t,{traffic:true}),{arena,boss}=run
  run.ashore(0,112)
  const car=arena.cars.find(c=>c.kind==='car'||c.kind==='cab'),leg=boss.model.legs[0]
  const height=car.s.y,mass=car.mass
  leg.ground.set(car.p.x,0,car.p.z)
  arena.unpaid=true
  tread(boss,leg)
  arena.unpaid=false
  assert.ok(car.wrecked)
  assert.ok(car.s.y<height*.5,'still '+car.s.y+' m high')
  assert.equal(car.mass,mass)
  assert.equal(arena.score.total,0)
  assert.equal(arena.score.counts.traffic,0)
})

test('lamps and trees on its way go down, and the bill goes to the city',t=>{
  const run=bossRun(t,{x:4,z:-60}),{arena,boss}=run
  run.ashore(0,168)
  run.step(26)
  const down=arena.objects.filter(o=>o.toppled&&(o.kind==='lamp'||o.kind==='tree')).length
  assert.ok(boss.walk.way>70,'walked '+boss.walk.way)
  assert.ok(down>0,'nothing fell over')
  assert.equal(arena.score.total,0)
  assert.equal(run.response.points,3000)
  assert.ok(boss.prints.length>1&&boss.prints.length<=36)
  assert.equal(arena.craters.list.length>0,true)
})
