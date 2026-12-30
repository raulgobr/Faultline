import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Arena} from '../src/game/arena.js'
import {FORWARD,vec,rot} from '../src/game/common.js'
import {Physics,stepSize as dt} from '../src/game/physics.js'
import {approach,driveUnit,deflectUnit} from '../src/game/dispatch.js'
import {buildUnit,updateUnit,rememberRotor,strikeRotor} from '../src/game/fleet.js'
import {Response} from '../src/game/response.js'
import {fireReachable} from '../src/game/fire-access.js'

await Physics.ready()
function scene(){
  const arena=Object.assign(Object.create(Arena.prototype),{
    city:{towers:[]},objects:[],time:0,score:{},unitImpacts:new WeakMap(),emit(){},award(){},
    physics:{ray(){return null},attach(a){a.body={}}},remove(u){u.body=null}
  })
  const player={eye:vec(2,2,0),dir:FORWARD.clone(),q:rot(),yaw:0,velocity:vec()}
  const r=arena.response=new Response(arena,player)
  return {r,player,arena}
}

test('R007 a low helicopter climbs and slows before the next tall roof without altitude jumps',()=>{
  const {arena,r}=scene()
  arena.city.towers.push({x:5,z:0,w:20,d:22,rows:[{}],top:86,
    crown:[{p:vec(-2,111,0),s:vec(.6,12,.6)}]})
  const u={p:vec(-55,21,0),v:vec(17,0,0),q:rot(),orbit:Math.PI*.5,turn:0,radius:42,band:0}
  r.lastKnown.set(74,5,0)
  let slow=false
  for(let i=0;i<960&&u.p.x<28;i++){
    const before=u.p.clone()
    r.fly(u,dt)
    assert.ok(u.p.clone().sub(before).addScaledVector(u.v,-dt).length()<1e-8)
    assert.ok(u.v.y<=24&&u.v.y>=-12)
    if(u.p.x< -14.5&&u.v.x<9)slow=true
    if(u.p.x>-14.5&&u.p.x<24.5)assert.ok(u.p.y>=93.5)
    if(u.p.x> -11.8&&u.p.x<7.8)assert.ok(u.p.y>=122)
  }
  assert.ok(slow&&u.p.x>27)
})

test('R008 failing rotor tips sweep the facade without an invisible solid disk or duplicate blades',t=>{
  const ph=new Physics()
  t.after(()=>ph.dispose())
  const shards=[],events=[]
  const arena={physics:ph,emit(type){events.push(type)},addRubble(a,v){
    shards.push(a)
    ph.attach(a)
    a.body.setLinvel(v,true)
  }}
  const unit=Object.assign(buildUnit('helicopter'),{p:vec(0,25,0),q:rot(),hp:77,order:1})
  ph.attach(unit)
  updateUnit(unit,0,0,FORWARD)
  rememberRotor(unit)
  // This post lies between the unrotated blades, well inside the rotor
  // radius. A solid disk would have produced a false-positive strike.
  ph.solid(vec(3,27.31,3),vec(.08,.75,.08),{kind:'tower'})
  assert.ok(!strikeRotor(arena,unit))
  assert.ok(unit.blades.length===4)
  // The wall crosses the swept tip between poses, clear of the hub and
  // the final blade span. It should break the rotor on this very tick.
  ph.solid(vec(7.16,27.31,-1.62),vec(.26,2,.34),{kind:'tower'})
  updateUnit(unit,dt,dt,FORWARD)
  assert.ok(strikeRotor(arena,unit))
  assert.ok(unit.rotorShed&&unit.blades.length===0&&unit.rotorPower===0)
  assert.ok(events.includes('impact')&&events.includes('spark'))
  assert.ok(!strikeRotor(arena,unit)&&shards.length===4)
  assert.ok(shards.every(a=>a.body.isDynamic()&&a.mass===.073))
})

test('R020 a surviving patrol car slips sideways, loses speed and recovers after a physical broadside hit',()=>{
  const {arena,r}=scene()
  const u=r.deploy('patrol',vec(3,0,96))
  assert.ok(u)
  for(let i=0;i<10;i++)driveUnit(arena,u,dt)
  const before=u.p.clone(),axis=vec(1,0,0).applyQuaternion(u.q),startSpeed=u.speed
  u.body={angvel:()=>vec(),linvel:()=>u.v}
  const debris={kind:'rubble',rubble:true,body:{},mass:.62,active:true,p:before,
    beforeV:axis.clone().multiplyScalar(15),beforeW:vec()}
  arena.resolve(u,debris,{normal:axis,point:u.p.clone()})
  assert.ok(u.route.skid&&u.hp>0&&u.hp<u.maxHp)
  let lateral=0
  for(let i=0;i<270;i++){
    const last=u.p.clone()
    arena.time+=dt
    driveUnit(arena,u,dt)
    if(i===0)assert.ok(u.speed<startSpeed)
    assert.ok(last.distanceTo(u.p)<.37)
    lateral=Math.max(lateral,Math.abs(u.p.clone().sub(before).dot(axis)))
  }
  assert.ok(lateral>.36&&!u.route.skid)
  assert.ok(u.speed>0||u.stopped)
})

test('R020 a yawing patrol car cannot slide into a pile or the side of a parked vehicle',()=>{
  for(const pile of [false,true]){
    const {arena,r}=scene()
    const u=r.deploy('patrol',vec(3,0,96))
    const start=u.p.clone(),side=vec(1).applyQuaternion(u.q),forward=FORWARD.clone().applyQuaternion(u.q)
    const gap=u.s.x*.5+.32
    const p=start.clone().addScaledVector(side,gap+1)
    const s=vec(Math.abs(side.x)>.5?2:24,1.6,Math.abs(side.z)>.5?2:24)
    if(pile)arena.ruins=[{kind:'ruin',p,s}]
    else arena.objects.push({kind:'car',vehicle:true,p,s,q:rot(),speed:0})
    deflectUnit(u,side.clone().multiplyScalar(5*u.mass),start.clone().addScaledVector(forward,2))
    let excursion=0
    for(let i=0;i<34;i++){
      arena.time+=dt
      driveUnit(arena,u,dt)
      const edge=side.dot(u.p.clone().sub(start))+
        Math.abs(side.dot(vec(1).applyQuaternion(u.q)))*u.s.x*.5+
        Math.abs(side.dot(FORWARD.clone().applyQuaternion(u.q)))*u.s.z*.5
      assert.ok(edge<gap-.035)
      excursion=Math.max(excursion,edge-u.s.x*.5)
    }
    assert.ok(excursion>.1)
  }
})

test('R020 the displaced chassis sees the next obstruction ahead of its original lane',()=>{
  const {arena,r}=scene()
  const u=r.deploy('patrol',vec(3,0,96))
  const start=u.p.clone(),side=vec(1).applyQuaternion(u.q),forward=FORWARD.clone().applyQuaternion(u.q)
  deflectUnit(u,side.clone().multiplyScalar(5*u.mass),start)
  for(let i=0;i<12;i++){arena.time+=dt;driveUnit(arena,u,dt)}
  assert.ok(u.route.skid.offset>.5)
  const p=u.p.clone().addScaledVector(forward,7).addScaledVector(side,u.s.x*.5+1+.39-u.route.skid.offset)
  arena.objects.push({kind:'car',vehicle:true,p,s:vec(2,1.6,4.56),q:u.q.clone(),speed:0})
  const before=u.route.skid.speed
  arena.time+=dt
  driveUnit(arena,u,dt)
  assert.ok(u.route.skid.speed<before)
})

test('R020 a patrol car can separate from the object that just struck its flank',()=>{
  const {arena,r}=scene()
  const u=r.deploy('patrol',vec(3,0,96))
  const side=vec(1).applyQuaternion(u.q),start=u.p.clone()
  const p=start.clone().addScaledVector(side,-u.s.x*.5-.49)
  arena.objects.push({kind:'rubble',active:true,rubble:true,mass:.78,p,s:vec(1,1,1),q:rot()})
  deflectUnit(u,side.clone().multiplyScalar(1.7*u.mass),start)
  arena.time+=dt
  driveUnit(arena,u,dt)
  assert.ok(u.speed>5&&u.p.clone().sub(start).dot(side)>.012)
})

test('R020 a patrol car that wrecks pin in a skid lets its crew out where it stands',()=>{
  const {arena,r}=scene(),u=r.deploy('patrol',vec(3,0,96))
  const side=vec(1).applyQuaternion(u.q),forward=FORWARD.clone().applyQuaternion(u.q)
  deflectUnit(u,side.clone().multiplyScalar(5*u.mass),u.p)
  for(let i=0;i<12;i++){arena.time+=dt;driveUnit(arena,u,dt)}
  // One wreck beside it keeps it out of its lane, the other bars the way.
  const wreck=(along,across,s)=>arena.objects.push({kind:'car',vehicle:true,s,q:u.q.clone(),speed:0,
    p:u.p.clone().addScaledVector(forward,along).addScaledVector(side,across)})
  wreck(0,-u.s.x*.5-1.1,vec(2,1.6,4.56))
  wreck(u.s.z*.5+3.4,0,vec(6,1.6,4.56))
  for(let i=0;i<120;i++){arena.time+=dt;driveUnit(arena,u,dt)}
  assert.ok(u.route.skid&&!u.stopped,'it may still come free')
  for(let i=0;i<120;i++){arena.time+=dt;driveUnit(arena,u,dt)}
  assert.ok(u.route.skid&&u.stopped)
})

test('R020 a lane change projects distance only once while a broadside skid recovers',()=>{
  const {arena,r}=scene()
  const u=r.deploy('patrol',vec(3,0,96))
  u.speed=9
  u.route.bypass={from:0,to:40,ramp:10,offset:3.08}
  for(let i=0;i<30;i++){arena.time+=dt;driveUnit(arena,u,dt)}
  assert.ok(u.route.scale<.94)
  deflectUnit(u,vec(u.mass).applyQuaternion(u.q),u.p)
  for(let i=0;i<12;i++){
    const prior=u.route.skid.speed
    arena.time+=dt
    driveUnit(arena,u,dt)
    assert.ok(u.route.skid.speed>=prior-u.route.brake*dt-.0001)
  }
})

test('R037 stationary civilian wrecks with a retained cruise setting block dispatch routes',()=>{
  const {arena}=scene()
  for(const axis of [0,1])for(const axisPos of [-42,42])for(const lateral of [-4.94,-1.86,1.86,4.94]){
    const p=axis?vec(axisPos,.8,lateral):vec(lateral,.8,axisPos)
    arena.objects.push({kind:'car',vehicle:true,p,s:vec(2,1.6,4.56),q:rot(0,axis*Math.PI*.5),
      active:true,resting:true,wrecked:true,speed:10,velocity:0})
  }
  assert.ok(!approach(arena,buildUnit('patrol'),vec(),1))
  for(const a of arena.objects)Object.assign(a,{active:false,resting:false,wrecked:false,velocity:10})
  arena.time+=dt
  assert.ok(approach(arena,buildUnit('patrol'),vec(),1))
})

test('R021 weapon traverse takes time, cannot track directly above and fires along the posed muzzle',()=>{
  const {arena,r,player}=scene()
  r.level=6
  const u=Object.assign(buildUnit('tank'),{q:rot(),p:vec(0,1.36,0),hp:110,viewDistance:5,
    cooldown:0,fired:0,burst:0,speed:0})
  const place=(x,y,z)=>{player.eye.set(x,y,z);r.lastKnown.copy(player.eye)}
  place(58,2,0)
  let prior=0
  for(let i=0;i<186&&!r.shots.length;i++){
    arena.time+=dt
    r.aim(u,dt)
    assert.ok(Math.abs(u.traverse-prior)<.8*dt)
    if(i<110)assert.ok(!r.shots.length)
    prior=u.traverse
  }
  assert.equal(r.shots.length,1)
  const shot=r.shots.pop(),axis=FORWARD.clone().applyQuaternion(u.gun.q)
  assert.ok(shot.v.clone().normalize().dot(axis)>.9999)
  assert.ok(shot.p.distanceTo(u.hardpoint.p.clone().applyQuaternion(u.gun.q).add(u.gun.p).add(u.p))<1e-5)
  place(0,65,0)
  u.cooldown=0
  for(let i=0;i<240;i++){
    const pitch=u.elevation
    arena.time+=dt
    r.aim(u,dt)
    assert.ok(Math.abs(u.elevation-pitch)<.43*dt)
  }
  assert.ok(!r.shots.length&&u.elevation<=.4)
})

test('R037 fire dispatch skips high roofs and blocked access, and ignores elevated rubble on a clear road',()=>{
  const {arena,r}=scene()
  const roof={life:40,p:vec(0,73,0)},curb={life:6,p:vec(159,1,95)}
  r.event('fire',roof.p,4)
  arena.fx={fires:[roof]}
  r.reinforcements()
  assert.ok(!r.units.length)
  const blocked={life:28,p:vec(-144,1,4)}
  arena.ruins=[{kind:'ruin',p:blocked.p.clone(),s:vec(78,2,85)},
    {kind:'ruin',p:curb.p.clone(),s:vec(103,3,121),elevated:true}]
  arena.time=2
  arena.fx.fires.push(blocked,curb)
  // Each fire has a step of its own. The blocked one burns longer and is first.
  for(let i=0;i<4;i++){
    arena.time+=dt
    r.reinforcements()
  }
  assert.equal(r.units.length,1)
  const engine=r.units[0]
  assert.ok(engine.site.equals(curb.p))
  assert.ok(fireReachable(curb,vec(engine.route.goal.x,0,engine.route.goal.z)))
  assert.ok(!approach(arena,buildUnit('engine'),roof.p,2,roof))
})

test('R037 an extinguished fire does not supersede a later ground evacuation call',()=>{
  const {arena,r}=scene()
  const site=vec(4,.25,109)
  arena.fx={fires:[{p:site,life:0}]}
  r.event('fire',site,3)
  r.reinforcements()
  assert.equal(r.units.length,0)
  arena.time=1.5
  r.event('collapse',site,5)
  r.reinforcements()
  assert.equal(r.units.length,1)
  assert.ok(r.units[0].kind==='engine'&&r.units[0].site.equals(site))
})

test('R048 recycling preserves visible, nearby moving and held wrecks under a twelve-body budget',()=>{
  const {r,arena}=scene()
  const wreck=(x,z,settled=true,at=24)=>{
    const u={p:vec(x,0,z),body:{isSleeping:()=>settled},resting:settled}
    r.wrecks.push({u,at,burst:false})
    return u
  }
  const close=wreck(2,-7),moving=wreck(3,33,false),visible=wreck(1,-43)
  const distant=wreck(110,90)
  r.recycle(25,dt)
  assert.ok(close.body&&moving.body&&visible.body&&!distant.body)
  const held=arena.held=wreck(117,160)
  const farther=wreck(160,220,true,90)
  for(let i=0;i<8;i++)wreck(2+i,-14-i,true,90)
  r.recycle(26,dt)
  assert.equal(r.wrecks.length,12)
  assert.ok(close.body&&moving.body&&visible.body&&held.body&&!farther.body)
})
