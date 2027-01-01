import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Tornado,quarter} from '../src/game/tornado.js'
import {HEIGHT,axisAt,gale,radiusAt} from '../src/game/tornado-wind.js'
import {MOST} from '../src/game/tornado-catch.js'
import {OUT} from '../src/game/pay.js'
import {vec} from '../src/game/common.js'
import {inWorld} from '../src/game/world.js'
import {blame} from '../src/game/score.js'
import {collapse} from '../src/game/wounded.js'
import {soundness} from '../src/game/disaster-harm.js'
import {emptyCity,struckCity} from './helpers/disaster-city.js'

test('the funnel is 25 to 40 metres wide at the ground, 250 high, and opens towards the cloud',()=>{
  const {arena,player}=emptyCity()
  for(let i=0;i<30;i++){
    const storm=new Tornado(arena,player)
    storm.power=1
    storm.r=storm.full
    const wide=2*radiusAt(storm,0)
    assert.ok(wide>=25&&wide<=40.01,wide+' m')
    let before=vec()
    axisAt(storm,0,before)
    assert.ok(Math.hypot(before.x-storm.p.x,before.z-storm.p.z)<1e-9,'it stands on its foot')
    for(let y=5;y<=HEIGHT;y+=5){
      const at=axisAt(storm,y,vec())
      assert.ok(Math.hypot(at.x-before.x,at.z-before.z)<4,'no kink at '+y)
      before=at
    }
    assert.ok(radiusAt(storm,HEIGHT)>60&&radiusAt(storm,40)<30)
  }
  assert.equal(gale(17,17),1)
  assert.ok(gale(0,17)<.5&&gale(40,17)<.4&&gale(40,17)>gale(80,17))
})

test('it comes from far away, passes close by at 10 to 16 m/s and wanders on inside the world',()=>{
  for(let seed=1;seed<=24;seed++){
    const {arena,player,disasters,run}=emptyCity(seed)
    player.eye.set([3,-300,120][seed%3],1.7,[96,200,-500][seed%3])
    disasters.start('tornado')
    const storm=disasters.run
    storm.pull=()=>{}                // somebody who has a firm hold
    const first=Math.hypot(storm.p.x-player.eye.x,storm.p.z-player.eye.z)
    let nearest=Infinity,when=0,last=storm.p.clone(),far=0
    run(70.1,()=>{
      if(!disasters.active)return true
      const d=Math.hypot(storm.p.x-player.eye.x,storm.p.z-player.eye.z),moved=Math.hypot(storm.p.x-last.x,storm.p.z-last.z)*60
      assert.ok(moved>9.9&&moved<16.1,'speed '+moved)
      assert.ok(inWorld(storm.p.x,storm.p.z,0),'seed '+seed+' left the world')
      last=storm.p.clone()
      far=Math.max(far,d)
      if(d<nearest){nearest=d;when=storm.age}
    })
    assert.ok(first>300,'seed '+seed+' begins '+first)
    assert.ok(nearest>18&&nearest<60,'seed '+seed+' passes at '+nearest.toFixed(0))
    assert.ok(when>20&&when<45,'seed '+seed+' after '+when.toFixed(0)+' s')
  }
})

test('the banner says where it comes from, and the card how far away it is',()=>{
  const {disasters,player,events,run}=emptyCity(3)
  disasters.start('tornado')
  const {p}=disasters.run,side=quarter(player.eye,p)
  assert.ok(events.find(e=>e.kind==='notice').obj.sub.includes(side))
  assert.equal(quarter(vec(),vec(0,0,-9)),'north')
  assert.equal(quarter(vec(),vec(9,0,0)),'east')
  assert.equal(quarter(vec(),vec(-9,0,9)),'southwest')
  run(3)
  assert.match(disasters.hud().text,/\d+ m, coming closer/)
  assert.equal(disasters.hud().timer,67)
  const places=[]
  disasters.marks((at,text)=>places.push({at:at.clone(),text}))
  assert.equal(places[0].text,'Tornado')
  run(68)
  assert.equal(events.filter(e=>e.kind==='tornadoEnd').length,1)
})

test('it carries cars, trees and furniture round and up, never more than sixty, and throws them out',async t=>{
  const {arena,player,disasters,free,run}=await struckCity(t)
  assert.ok(disasters.start('tornado',{at:{x:0,z:170},passes:5}))
  const storm=disasters.run,held=new Map()
  storm.age=6
  let most=0,cars=0,with_=0,against=0,high=0,kinds=new Set()
  run(11,()=>{
    most=Math.max(most,storm.catch.count)
    cars=Math.max(cars,storm.catch.cars)
    if(Math.round(arena.time*60)%10)return
    for(const slot of storm.catch.slots)if(slot.obj&&slot.age>1.4&&!slot.stuck){
      const o=slot.obj,v=o.body.linvel(),axis=axisAt(storm,o.p.y-storm.p.y,vec())
      const turn=(o.p.x-axis.x)*(v.z-storm.v.z)-(o.p.z-axis.z)*(v.x-storm.v.x)
      turn<0?with_++:against++
      high=Math.max(high,o.p.y)
      kinds.add(o.vehicle?'car':o.kind)
      held.set(o,true)
    }
  })
  assert.ok(most>25&&most<=MOST,most+' at once')
  assert.ok(cars>=5&&cars<=22,cars+' cars at once')
  assert.ok(kinds.size>=5,[...kinds].join())
  assert.ok(with_>against*8,`${with_} turn with it, ${against} against it`)
  assert.ok(high>18,'up to '+high.toFixed(0)+' m')
  assert.ok(storm.catch.thrown>10,storm.catch.thrown+' thrown out')
  storm.age=storm.seconds-1
  run(1.2)
  assert.equal(disasters.active,null)
  assert.equal(storm.catch.held.size,0)
  assert.ok(free(),'points '+arena.score.total+', wanted '+arena.response.points)
  assert.ok(player.eye.y>0)
})

test('a light house is taken apart, a tower loses glass and front and stands as long as it is sound',async t=>{
  const {arena,disasters,heard,run}=await struckCity(t,{eye:vec(0,1.7,900)})
  const house=arena.city.towers.find(b=>b.residential&&b.rows.length>=2&&b.rows.length<=5)
  const tower=arena.city.towers.find(b=>!b.residential&&!b.landmark&&b.rows.length>14)
  const bays=b=>b.rows.reduce((n,row)=>n+row.tiles.filter(tile=>tile.alive).length,0)
  const work=(b,seconds)=>{
    disasters.start('tornado',{at:{x:b.x+b.w*.5+9,z:b.z}})
    const storm=disasters.run
    storm.walk=()=>{}
    storm.age=8
    let sound=1
    run(seconds,()=>{
      if(!b.rows.length||b.failure)return true
      sound=soundness(b)
      return false
    })
    disasters.stop()
    return sound
  }
  work(house,14)
  run(1.5)
  assert.ok(heard('collapse').length>0,'the house falls')
  const before=bays(tower)
  // Long enough for three or four blows to its front, whatever the dice say.
  const sound=work(tower,9)
  run(.5)
  assert.ok(bays(tower)<before-3,'its front is torn')
  assert.ok(tower.boreRevision>0,'its glass is gone')
  // The storm wears it down. In some runs a storey has lost a fifth of its
  // strength before the nine seconds are over, and only then may it give way.
  assert.ok(tower.rows.length>12||sound<.8,`it fell with ${sound} of its strength`)
})

test('people are swept up a few metres, set down again, and nobody is charged for them',async t=>{
  const {arena,disasters,run}=await struckCity(t,{crowd:true,eye:vec(3,66,96)})
  disasters.start('tornado',{at:{x:0,z:150},passes:8})
  const storm=disasters.run,{crowd}=arena,flown=new Set()
  const walkers=crowd.people.filter(a=>!a.indoor&&a.p.y<2)
  storm.age=6
  let most=0,high=0
  run(8,()=>{
    most=Math.max(most,storm.lifted)
    for(const a of walkers)if(a.airborne&&a.p.y>1.5&&Math.hypot(a.p.x-storm.p.x,a.p.z-storm.p.z)<storm.r+9){
      flown.add(a)
      high=Math.max(high,a.p.y)
    }
  })
  assert.ok(flown.size>=4,flown.size+' people flew')
  assert.ok(most<=16,most+' at once')
  assert.ok(high>2.5&&high<26,'up to '+high.toFixed(1)+' m')
  disasters.stop()
  // Time enough for somebody who slides off a roof or an awning after that.
  run(7)
  assert.ok(![...flown].some(a=>a.airborne&&!a.indoor),'nobody hangs in the air')
  assert.ok([...flown].some(a=>!a.dead),'most get up again')
  // What is paid is for those who got out of a building.
  const {score,response}=arena
  assert.ok(score.total<=OUT*score.evacuated&&response.points===0,'paid '+score.total+', wanted '+response.points)
  assert.ok(Object.values(score.counts).every(n=>!n))
})

test('helicopters go down in it, light units are wrecked, a tank only waits',async t=>{
  const {arena,response,disasters,run}=await struckCity(t,{eye:vec(0,900,0)})
  Object.assign(response,{level:6,points:1800,rng:()=>.37})
  response.reinforcements=()=>{}
  response.lastKnown.set(0,900,0)
  const tank=response.deploy('tank',vec(0,1.7,60)),flyer=response.deploy('helicopter',vec(0,60,60))
  assert.ok(tank&&flyer)
  disasters.start('tornado',{at:{x:tank.p.x+6,z:tank.p.z}})
  const storm=disasters.run
  storm.walk=()=>{}
  storm.age=8
  flyer.p.set(storm.p.x+18,60,storm.p.z)
  flyer.body.setTranslation(flyer.p,true)
  run(4)
  assert.ok(flyer.failing||flyer.hp<=0,'the helicopter spins')
  assert.ok(tank.hp>0&&tank.holdUntil>arena.time-1,'the tank waits')
  assert.equal(arena.score.total,0)
})

test('on foot the player is pulled in and thrown out, finds shelter indoors, and lives',()=>{
  const ride=inside=>{
    const {arena,player,disasters,run,events}=emptyCity(5)
    player.eye.set(0,1.7,0)
    arena.inside=inside
    disasters.start('tornado',{at:{x:26,z:0}})
    const storm=disasters.run,from=player.eye.clone()
    storm.walk=()=>{}
    storm.age=8
    let far=0,high=0,fast=0
    run(9,()=>{
      player.eye.y=Math.max(1.7,player.eye.y-3/60)
      far=Math.max(far,Math.hypot(player.eye.x-from.x,player.eye.z-from.z))
      high=Math.max(high,player.eye.y)
      fast=Math.max(fast,storm.drift.length())
    })
    return {far,high,fast,events,drift:storm.drift.length()}
  }
  const loose=ride(null),held=ride({floor:0})
  assert.ok(loose.far>12,'pulled '+loose.far.toFixed(1)+' m')
  assert.ok(loose.high>4&&loose.high<45,'up to '+loose.high.toFixed(1)+' m')
  assert.ok(loose.fast<34)
  assert.ok(held.far<loose.far*.45,'indoors '+held.far.toFixed(1)+' m')
  assert.ok(!loose.events.some(e=>e.kind==='hurt'))
})

test('far away from it nothing pulls',()=>{
  const {player,disasters,run}=emptyCity(5)
  player.eye.set(0,1.7,0)
  disasters.start('tornado',{at:{x:120,z:0}})
  disasters.run.walk=()=>{}
  disasters.run.age=8
  run(5)
  assert.ok(player.eye.distanceTo(vec(0,1.7,0))<1e-6)
})

test('over the harbour it draws up water and pushes the boats about',async t=>{
  const {arena,disasters,heard,run}=await struckCity(t,{eye:vec(0,1.7,180)})
  const boat=arena.boats.find(b=>b.afloat)
  disasters.start('tornado',{at:{x:boat.p.x+14,z:boat.p.z}})
  const storm=disasters.run
  storm.walk=()=>{storm.wet=1}
  storm.age=8
  run(4)
  assert.ok(heard('splash').length>6)
  assert.ok(boat.loose&&boat.push.length()>.3)
})

test('whoever the storm has hurt does not die later on the account of the player',async t=>{
  const {arena,player,free,run}=await struckCity(t,{crowd:true}),{crowd}=arena
  const near=crowd.people.filter(a=>a.role==='civilian'&&!a.dead&&!a.tenant&&!a.indoor)
    .sort((a,b)=>a.p.distanceToSquared(player.eye)-b.p.distanceToSquared(player.eye))
  const bleedsOut=(a,unpaid)=>{
    a.injury={down:true,bodyPart:'leg',side:1,duration:5,remaining:5,pause:3,severity:3,bleeding:1,dies:Infinity,treated:false}
    blame(arena,unpaid,()=>collapse(crowd,a,vec(0,0,1),5,{p:a.p.clone(),bodyPart:'leg'},'debris'))
    a.injury.dies=crowd.time+.1
    run(.6)
    assert.ok(a.dead)
  }
  bleedsOut(near[0],true)
  assert.ok(free(),'the storm did it')
  bleedsOut(near[1],false)
  assert.ok(!free(),'the player did it')
})
