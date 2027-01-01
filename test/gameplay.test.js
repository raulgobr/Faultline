import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Arena} from '../src/game/arena.js'
import {Physics,stepSize} from '../src/game/physics.js'
import {Player} from '../src/game/player.js'
import {Response} from '../src/game/response.js'
import {Crowd} from '../src/game/crowd.js'
import {Effects} from '../src/game/effects.js'
import {Targets} from '../src/game/targets.js'
import {destination,relocate,canStand} from '../src/game/navigation.js'
import {vec,UP,FORWARD} from '../src/game/common.js'

await Physics.ready()

function scene(t,live=false){
  const player=new Player()
  const events=[]
  const a=new Arena('free',(name,p,size=1,dir,obj)=>{
    events.push(name)
    a.response?.event(name,p,size)
    a.fx?.emit(name,p,size,player.eye,dir,obj)
    a.crowd?.event(name,p,size,dir,obj)
  })
  t.after(()=>a.dispose())
  const r=a.response=new Response(a,player)
  if(live){
    a.crowd=new Crowd(a)
    a.fx=new Effects()
  }
  const run=(n,weapon=0,fire=false)=>{
    for(let i=0;i<n;i++){
      a.step(stepSize,{origin:player.eye,dir:player.dir,weapon,fire})
      a.crowd?.step(stepSize,player.eye)
      a.fx?.step(stepSize,a)
      a.score.tick(stepSize)
    }
  }
  return {a,r,player,events,run}
}

test('ending a run releases the city, physics references and listeners while retaining the score',t=>{
  const {a,r,player}=scene(t,true)
  const physics=a.physics
  const targets=new Targets({getContext:()=>({})})
  r.level=3
  r.deploy('helicopter',player.eye)
  targets.focus(a,player)
  assert.ok(targets.candidates.length)
  a.score.add(100)
  const {total}=a.score
  a.dispose()
  targets.releaseRun()
  assert.ok(!a.physics&&!a.city&&!a.crowd&&!a.response&&!a.score.onIncident)
  assert.ok(!physics.scene&&!physics.targets.size&&!physics.features.size)
  assert.ok(!targets.lock&&!targets.candidates.length&&!a.objects.length)
  assert.ok(total>0&&a.score.total===total)
  // The scene's cleanup hook calls dispose again.
})

test('map snaps to a sidewalk and actual rooftop, clears air obstacles and resets momentum',t=>{
  const {a,player}=scene(t)
  const b=a.city.towers.find(x=>x.x===28&&x.z===28)
  const road=destination(a,b.x,b.z,'street')
  assert.equal(road.mode,'street')
  assert.ok(road.p.y<2.6 && road.adjusted && canStand(a,road.p))
  const roof=destination(a,b.x,b.z,'roof')
  assert.equal(roof.mode,'roof')
  assert.ok(roof.p.y>b.top && canStand(a,roof.p))
  const air=destination(a,b.x,b.z,'air',14)
  assert.ok(air.p.y>b.top&&air.adjusted)
  const choice=destination(a,201,-112,'air',143)
  assert.deepEqual(choice.p.toArray(),[201,143,-112])
  player.velocity.set(10,8,7)
  player.vanished=true
  assert.ok(relocate(a,player,road))
  assert.ok(!player.vanished && !player.flying && player.grounded)
  assert.equal(player.velocity.lengthSq(),0)
  assert.ok(relocate(a,player,choice))
  assert.ok(player.flying && !player.grounded && player.arrival>0)
})

test('the 50 mm gun strikes a projecting column and overheats on sustained fire',t=>{
  const {a,player,run,events}=scene(t)
  const b=a.city.towers[0]
  const bay=b.rows[1].tiles.find(x=>x.p.z>b.z+b.d*.5-b.dz && Math.abs(x.p.x-b.x)<=b.dx*.55)
  const column=bay.parts.find(p=>p.pillar&&p.p.z>b.z+b.d*.5)
  player.eye.copy(column.p).add(vec(-1.28,0,.17))
  player.dir.set(1,0,0)
  run(1,4,true)
  assert.equal(bay.boreHits,1)
  assert.ok(bay.alive && events.includes('pierce'))
  run(17,4,true)
  assert.ok(!bay.alive)
  player.dir.copy(UP)
  run(470,4,true)
  assert.ok(a.overheat>0)
  const rounds=()=>events.filter(x=>x==='auto').length
  assert.equal(rounds(),60)
  run(30,4,true)
  assert.equal(rounds(),60)
  run(160)
  assert.equal(a.overheat,0)
  run(1,4,true)
  assert.equal(rounds(),61)
})

test('one shot or cosmetic damage warrants a delayed patrol, even prolonged empty fire cannot summon the military',t=>{
  const {a,r,player,events}=scene(t)
  r.event('meteor',player.eye,1)
  r.event('hit',player.eye,9000)
  a.time=14.95;r.updateLevel()
  assert.equal(r.level,0)
  a.time=15;r.updateLevel()
  assert.equal(r.level,1)
  a.time=16;r.updateLevel()
  assert.equal(r.level,1)
  for(let n=0;n<300;n++){
    a.time++
    r.event('auto',player.eye,1)
    r.event('hit',player.eye,12000)
    r.updateLevel()
    assert.equal(r.level,1)
  }
  assert.equal(events.filter(x=>x==='alert').length,1)
  a.time+=18
  r.updateLevel()
  assert.equal(r.level,0)
})

test('invisibility preserves wanted stars and teleport sends a search to the previous location',t=>{
  const {a,r,player,run,events}=scene(t,true)
  r.level=6;r.points=1800;r.lastAct=a.time;r.coolAt=17
  run(900)
  assert.equal(r.level,6)
  for(const kind of ['patrol','helicopter','apc','tank']){
    assert.ok(r.units.some(o=>o.kind===kind),kind)
  }
  assert.ok(events.includes('enemyShot'))
  assert.ok(r.hp>80)
  const last=r.lastKnown.clone()
  const shots=events.filter(x=>x==='enemyShot').length
  player.vanished=true
  a.emit('vanish',player.eye,3)
  a.time+=90
  run(120)
  assert.equal(r.level,6)
  const target=destination(a,-184,-173,'air',150)
  assert.ok(relocate(a,player,target))
  run(240)
  assert.ok(r.searching && last.equals(r.lastKnown))
  assert.equal(r.level,6)
  assert.equal(events.filter(x=>x==='enemyShot').length,shots)
  assert.equal(r.shots.length,0)
  run(140)
  assert.ok(r.areaReported&&!last.equals(r.lastKnown))
  assert.ok(r.lastKnown.distanceTo(player.eye)>1)
  player.arrival=0
  run(1,4,true)
  assert.equal(r.searching,false)
  assert.equal(r.level,6)
  assert.ok(r.lastKnown.equals(player.eye))
  assert.ok(a.crowd.people.length>100)
})

test('patrol officers cannot fire at high flyers and most distant military shots miss',t=>{
  const {a,r,player}=scene(t)
  r.level=6
  const p=vec(0,122,0),dir=vec(0,1,0)
  player.eye.set(0,212,0)
  r.rifle({kind:'patrol',hp:50},p,dir)
  assert.equal(r.shots.length,0)
  const apc={kind:'apc',hp:50}
  let hits=0
  for(let n=0;n<150;n++){
    r.rifle(apc,p,dir)
    assert.equal(r.shots.length,1)
    const shot=r.shots.pop()
    const projected=p.clone().addScaledVector(shot.v,90/shot.v.y)
    if(projected.distanceTo(player.eye)<.91)hits++
  }
  assert.ok(hits>0&&hits<40,'expected most shots to miss at 90 metres')
  player.eye.y=125
  assert.ok(r.canEngage('patrol',p))
})

test('aircraft lose lift, shed rotors and fall even if the cutter continues firing from below',t=>{
  const {a,r,player,run}=scene(t)
  player.eye.set(1,154,5)
  r.level=3;r.points=430;r.coolAt=100;r.lastAct=0
  const unit=r.deploy('helicopter',player.eye)
  unit.p.set(1,207,5)
  unit.q.identity()
  unit.body.setTranslation(unit.p,true)
  unit.body.setRotation(unit.q,true)
  a.physics.dirty=true
  for(let i=0;i<42&&unit.hp>0;i++){
    player.dir.subVectors(unit.p,player.eye).normalize()
    run(1,1,true)
  }
  assert.equal(unit.hp,0)
  assert.equal(a.score.counts.helicopter,1)
  const start=unit.p.y
  let blades=0
  for(let i=0;i<125;i++){
    player.dir.subVectors(unit.p,player.eye).normalize()
    run(1,1,true)
    blades=Math.max(blades,Array.from(a.rubble).filter(o=>o.mass===.073).length)
  }
  assert.equal(blades,4)
  assert.ok(unit.rotorShed&&unit.p.y<start-12)
  assert.equal(r.units.filter(o=>o.kind==='helicopter').length,0)
  assert.ok(unit.body.linvel().y<-9)
  assert.equal(a.score.counts.helicopter,1)
})

test('one nonlethal 50 mm hit causes a smoking uncontrolled descent and physical impact without further fire',t=>{
  const {a,r,player,run,events}=scene(t,true)
  player.eye.set(1,148,5)
  r.level=3;r.points=430;r.coolAt=100;r.lastAct=0
  const helicopter=r.deploy('helicopter',player.eye)
  helicopter.p.set(1,190,5)
  helicopter.q.identity()
  helicopter.body.setTranslation(helicopter.p,true)
  helicopter.body.setRotation(helicopter.q,true)
  a.physics.dirty=true
  player.dir.copy(UP)
  run(1,4,true)
  run(16)
  assert.equal(helicopter.hp,80)
  assert.ok(helicopter.failing&&helicopter.body.isDynamic())
  assert.equal(a.score.counts.helicopter,0)
  assert.ok(helicopter.body.angvel().y!==0)
  const start=helicopter.p.y
  run(120)
  assert.ok(helicopter.p.y<start-9)
  assert.ok(helicopter.rotorSpeed<15)
  assert.ok(events.includes('exhaust'))
  assert.ok(!r.shots.some(s=>s.unit===helicopter))
  for(let i=0;i<600&&helicopter.hp>0;i++)run(1)
  assert.ok(helicopter.crashed&&helicopter.wrecked)
  assert.equal(helicopter.hp,0)
  assert.equal(a.score.counts.helicopter,1)
  run(35)
  assert.ok(helicopter.rotorShed&&events.includes('blast'))
  assert.equal(a.score.counts.helicopter,1)
  assert.ok(!r.units.some(o=>o.kind==='helicopter'))
  assert.equal(events.filter(x=>x==='auto').length,1)
})

test('tracking leads a moving helicopter and releases the wreck after a short 50 mm burst',t=>{
  const {a,r,player,run,events}=scene(t,true)
  const targets=new Targets({getContext:()=>({})})
  player.eye.set(3,158,96)
  player.weapon=4
  r.lastKnown.copy(player.eye)
  r.level=3;r.points=430;r.coolAt=99;r.lastAct=0
  const aircraft=r.deploy('helicopter',player.eye)
  r.dispatch=99
  const start=aircraft.p.clone()
  for(let i=0;i<120&&aircraft.hp>0;i++){
    const target=targets.focus(a,player)
    assert.ok(targets.lock===aircraft,'tracking should stay on the live helicopter')
    player.focus(target,stepSize)
    run(1,4,i>=36)
  }
  assert.ok(start.distanceTo(aircraft.p)>5)
  assert.equal(aircraft.hp,0)
  assert.ok(events.filter(k=>k==='auto').length<=6)
  assert.equal(a.score.counts.helicopter,1)
  targets.focus(a,player)
  assert.ok(targets.lock!==aircraft,'tracking should drop a wrecked helicopter')
  assert.ok(!targets.candidates.some(m=>m.obj===aircraft))
})

// Seconds from the first shot until the last of the first helpers is at work.
const ARRIVAL=60
test('ground response arrives at an incident and deploys a crew on foot',t=>{
  const {a,player,r,run}=scene(t,true)
  player.eye.set(2,3,106)
  player.yaw=0;player.pitch=-.1;player.orient()
  run(36,0,true)
  // An engine drives on as soon as its fire is out, and nobody knows when that
  // is. So look at every step instead of one instant. Both vehicles come from
  // outside the city and need their time.
  const kinds=['patrol','engine'],arrived=new Set()
  for(let i=0;i<ARRIVAL*60&&arrived.size<kinds.length;i++){
    run(1)
    for(const u of r.units){
      if(kinds.includes(u.kind)&&u.stopped&&a.crowd.people.some(p=>p.unit===u))arrived.add(u.kind)
    }
  }
  for(const kind of kinds)assert.ok(arrived.has(kind),`no ${kind} has stopped and let its crew out`)
})

test('line of sight blocks fire, destroyed units retain momentum and recycle safely',t=>{
  const {a,r,player,run,events}=scene(t)
  const b=a.city.towers[0]
  player.eye.set(b.x,9,b.z-b.d*.5-5)
  r.event('shoot',player.eye,1)
  a.time=15.1
  run(2)
  const police=r.units.find(u=>u.kind==='patrol')
  r.launch(police,vec(b.x,9,b.z+b.d*.5+1),FORWARD,175,0,true)
  run(18)
  assert.equal(r.shots.length,0)
  assert.equal(r.hp,100)
  assert.ok(events.includes('pierce'))
  const prev=police.p.clone()
  r.damage(police,police.p.clone(),100,UP)
  assert.equal(police.hp,0)
  assert.equal(a.score.counts.patrol,1)
  assert.ok(police.active && !police.body.isKinematic())
  run(6)
  assert.ok(police.p.distanceTo(prev)>.3)
  assert.ok(!r.units.includes(police))
  assert.ok(events.includes('fire') && events.includes('blast'))
  assert.equal(a.physics.targets.size+1,a.physics.scene.colliders.len())
})

test('near-invincible armor absorbs sustained fire, regenerates and redeploys after a knockout',t=>{
  const {a,player,r,events}=scene(t)
  const shell={heavy:true,v:vec(2,0,-12)}
  for(let i=0;i<60*30;i++){a.time+=stepSize;r.hurt(shell)}
  assert.ok(r.hp>35&&r.hp<98)
  player.vanished=true
  const prior=r.hp
  a.time+=1;r.hurt(shell)
  assert.equal(r.hp,prior)
  for(let i=0;i<60*6;i++){a.time+=stepSize;r.step(stepSize)}
  assert.equal(r.hp,100)
  player.vanished=false
  r.hp=.12
  r.hurt(shell)
  assert.equal(r.hp,100)
  assert.ok(events.includes('disabled')&&player.arrival>1)
  assert.ok(canStand(a,player.eye))
})
