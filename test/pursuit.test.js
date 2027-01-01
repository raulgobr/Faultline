import {test} from 'node:test'
import assert from 'node:assert/strict'
import {FORWARD,MAT,rot,vec} from '../src/game/common.js'
import {Physics,stepSize as dt} from '../src/game/physics.js'
import {Response} from '../src/game/response.js'
import {buildUnit} from '../src/game/fleet.js'
import {Targets} from '../src/game/targets.js'

await Physics.ready()

function scene(t,physical=false){
  const events=[]
  const physics=physical?new Physics():{ray(){return null},attach(a){a.body={}}}
  if(physical)t.after(()=>physics.dispose())
  const arena={objects:[],city:{towers:[]},ruins:[],physics,score:{multiplier:1},time:0,
    emit(kind,p,size){events.push({kind,p,size,at:arena.time})}}
  const player={eye:vec(0,2,0),dir:FORWARD.clone(),velocity:vec(),yaw:0,weapon:1}
  const r=arena.response=new Response(arena,player)
  const advance=time=>{arena.time=time;r.updateLevel()}
  const by=kind=>events.filter(e=>e.kind===kind)
  return {r,arena,player,advance,by,physics}
}

test('G001 breaking sight around two blocks freezes the last observation through the entire search',t=>{
  const {r,arena,player,advance,by,physics}=scene(t,true)
  r.level=4
  r.coolAt=90
  r.points=810
  const u={hp:190,kind:'tank',s:vec(3,3,7),p:vec(0,1.5,-19)}
  r.units.push(u,{hp:95,kind:'engine',p:vec(50,1,1)})
  physics.solid(vec(28,15,0),vec(23,30,40),{kind:'tower'})
  physics.solid(vec(84,15,0),vec(23,30,40),{kind:'tower'})
  player.eye.x=3
  advance(0)
  const last=r.lastKnown.clone()
  player.eye.x=56
  advance(.2)
  assert.ok(!r.searching&&!r.canEngage('tank',u.p))
  r.event('hit',player.eye,25)
  advance(2.2)
  assert.ok(!r.searching&&r.lastKnown.equals(last))
  player.eye.x=112
  advance(2.8)
  assert.ok(r.searching&&r.lastKnown.equals(last))
  advance(9.7)
  assert.ok(r.areaReported&&r.lastKnown.equals(last)&&!r.canEngage('tank',u.p))
  player.eye.set(4,2,-8)
  advance(10)
  assert.ok(!r.searching&&r.lastKnown.equals(player.eye)&&r.level===4)
  assert.ok(!r.canEngage('tank',u.p)&&by('reacquire').length===1)
  advance(10.6)
  assert.ok(r.canEngage('tank',u.p)&&!by('alert').length)
  arena.physics.solid(vec(2,2,-14),vec(12,5,1),{kind:'tower'})
  advance(11)
  advance(14)
  assert.ok(r.searching)
  player.eye.x=75
  r.event('auto',player.eye,1)
  assert.ok(!r.searching&&r.lastKnown.equals(player.eye)&&by('reacquire').length===2)
})

test('G001 a dismounted eyewitness can restore contact while firefighters and disabled aircraft cannot',t=>{
  const {arena,player,r,advance}=scene(t)
  r.level=4
  r.coolAt=50
  const u={kind:'patrol',p:vec(10,1,1),hp:50}
  r.units.push(u,{kind:'engine',p:vec(0,1,4),hp:100},{kind:'helicopter',p:vec(0,11,0),hp:9,failing:true})
  arena.physics.ray=p=>p.x>6?{dist:3}:null
  advance(0)
  advance(3)
  assert.ok(r.searching)
  player.eye.z=7
  arena.crowd={armed:new Set([{unit:u,role:'patrol',p:vec(0,0,2)}])}
  advance(3.4)
  assert.ok(!r.searching&&r.lastKnown.equals(player.eye))
})

test('G001 an unseen player moving after teleport leaves just one coarse arrival report',t=>{
  const {player,r,advance}=scene(t)
  r.level=3
  r.points=490
  player.vanished=true
  r.event('vanish',player.eye,3)
  player.eye.set(71,75,-151)
  advance(90)
  player.vanished=false
  r.event('arrival',player.eye.clone(),3)
  player.eye.set(-148,31,9)
  advance(94)
  assert.ok(r.searching&&r.level===3&&r.lastKnown.equals(vec(0,2,0)))
  advance(96.1)
  assert.ok(r.searching&&r.areaReported&&r.lastKnown.equals(vec(56,70,-168)))
  player.eye.set(218,220,218)
  advance(105)
  assert.ok(r.lastKnown.equals(vec(56,70,-168)))
})

test('G008 an angled loose or held slab intercepts fire just in front of the player while chips pass through',t=>{
  const {r,physics,by,player}=scene(t,true)
  r.level=5
  const source={kind:'apc'},start=vec(0,1.62,10)
  const loose=(z,s,mass)=>{
    const o={kind:'rubble',rubble:true,p:vec(0,1.62,z),q:rot(0,.27),s,mass}
    physics.attach(o)
    // Rays meet loose pieces from the step after they came.
    physics.step()
    return o
  }
  loose(6,vec(.16,.19,.14),.02)
  loose(3,vec(.48,.45,.5),.16)
  const slab=loose(.41,vec(4,3,.18),1.6)
  assert.ok(!physics.ray(start,FORWARD,10))
  const fire=()=>{
    r.launch(source,start,FORWARD,112,0)
    for(let i=0;i<8;i++)r.advanceShots(dt)
    assert.ok(!r.shots.length)
  }
  for(const held of [false,true]){
    physics.hold(slab,held)
    assert.ok(physics.responseRay(start,FORWARD,10)?.obj===slab)
    fire()
    assert.ok(r.hp===100&&by('spark').at(-1).p.z>.48)
  }
  slab.body.setTranslation(vec(5,1.62,.41),true)
  physics.step()
  assert.ok(!physics.responseRay(start,FORWARD,10))
  fire()
  assert.ok(r.hp<100&&r.hp>99&&by('armor').length===1&&player.eye.y===2)
})

test('G008 a near miss on the far side of a slab cannot reach through its thickness',t=>{
  const {r,physics}=scene(t,true)
  r.level=4
  const slab={kind:'rubble',rubble:true,p:vec(.34,1.62,0),q:rot(),s:vec(.16,3,5),mass:2}
  physics.attach(slab)
  physics.step()
  const start=vec(.69,1.62,5)
  assert.ok(!physics.responseRay(start,FORWARD,10))
  r.launch({kind:'apc'},start,FORWARD,112,0)
  for(let i=0;i<8;i++)r.advanceShots(dt)
  assert.ok(r.hp===100)
})

test('G009 the stabilizer visibly settles before a shot and new cover cancels the launch',t=>{
  const {r,player,arena,physics,by}=scene(t)
  r.level=5
  const u=Object.assign(buildUnit('tank'),{p:vec(0,1.36,0),q:rot(),hp:150,cooldown:0,fired:0})
  player.eye.set(58,2,0)
  r.remember()
  const step=()=>{arena.time+=dt;r.aim(u,dt)}
  for(let n=0;n<180&&!u.settleAt;n++)step()
  assert.ok(u.settleAt>arena.time+.6&&by('turretSettle').length===1&&!r.shots.length)
  const initial=u.elevation
  for(let n=0;n<19;n++)step()
  assert.ok(u.elevation>initial+.014&&u.sightGlass.mat===MAT.GLOW&&!u.fired)
  physics.ray=()=>({obj:{kind:'tower'}})
  for(let n=0;n<30;n++)step()
  assert.ok(!r.shots.length&&!u.settleAt&&!by('cannon').length&&u.sightGlass.mat===MAT.GLASS)
  physics.ray=()=>null
  for(let n=0;n<120&&!r.shots.length;n++)step()
  assert.ok(r.shots.length===1&&u.fired===1&&by('turretSettle').length===2)
  assert.ok(by('cannon')[0].at-by('turretSettle')[1].at>=.63)
  const shot=r.shots[0],axis=FORWARD.clone().applyQuaternion(u.gun.q)
  assert.ok(shot.v.clone().normalize().dot(axis)>.9999)
  assert.ok(shot.p.distanceTo(u.hardpoint.p.clone().applyQuaternion(u.gun.q).add(u.gun.p).add(u.p))<1e-5)
})

function hud(){
  const strokes=[],noop=()=>{}
  const ctx={globalAlpha:1,stroke(){strokes.push({alpha:this.globalAlpha,color:this.strokeStyle})},
    measureText:()=>({width:45}),save:noop,restore:noop,translate:noop,rotate:noop,scale:noop,
    moveTo:noop,lineTo:noop,closePath:noop,fill:noop,fillText:noop,beginPath:noop,arc:noop,
    setTransform:noop,clearRect:noop,fillRect:noop}
  const targets=new Targets({width:1024,height:720,getContext:()=>ctx})
  return {targets,strokes,view:player=>({eye:player.eye,q:rot(),fov:67})}
}

test('G010 bystanders dim an exposed officer before X is pressed and never become the lock',t=>{
  const {r,player,arena}=scene(t)
  const {targets,strokes,view}=hud()
  r.level=1
  const car={kind:'patrol',p:vec(330,1,0),hp:54}
  r.units.push(car)
  const officer={unit:car,p:vec(0,.02,-11),role:'patrol'}
  const civilian={role:'civilian',p:vec(0,0,-5)}
  let front=civilian
  arena.crowd={armed:new Set([officer]),personRay:()=>({person:front})}
  targets.draw(arena,view(player),player)
  assert.ok(targets.visible.length===1&&targets.visible[0].obstructed&&strokes.some(s=>s.alpha<.5))
  assert.ok(!targets.focus(arena,player)&&targets.lock===null)
  front=officer
  strokes.length=0
  targets.visible[0].nextCheck=0
  targets.draw(arena,view(player),player)
  assert.ok(!targets.visible[0].obstructed&&strokes.every(s=>s.alpha===1))
  assert.ok(targets.focus(arena,player)&&targets.lock===officer)
})

test('G016 reacquisition uses a different report and a reaction delay, with no free star',t=>{
  const {r,player,advance,by}=scene(t)
  r.report(245)
  advance(15)
  assert.ok(r.level===1&&by('alert').length===1)
  const car={kind:'patrol',p:vec(2,1,-10),hp:70}
  r.units.push(car)
  player.vanished=true
  advance(16)
  advance(74)
  player.vanished=false
  advance(75)
  advance(77.5)
  assert.ok(!by('reacquire').length&&r.searching&&r.level===1)
  advance(77.7)
  assert.ok(by('reacquire').length===1&&by('alert').length===1&&r.level===1)
  assert.ok(!r.canEngage('patrol',car.p))
  advance(78.2)
  assert.ok(r.canEngage('patrol',car.p))
  advance(r.advance)
  assert.ok(by('alert').length===2&&r.level===2&&by('reacquire').length===1)
})

test('G018 the firing officer pulses without stealing X from the tank that it is on',t=>{
  const {r,player,arena}=scene(t)
  const {targets,strokes,view}=hud()
  r.level=5
  const car={kind:'patrol',hp:61,p:vec(-12,1,-25)}
  const tank={kind:'tank',hp:215,p:vec(8,1,-36)}
  const other={kind:'tank',hp:152,p:vec(0,1,-28)}
  const officer={unit:car,role:'patrol',p:vec(-5,0,-11)}
  arena.crowd={armed:new Set([officer])}
  r.units.push(car,tank,other)
  targets.focus(arena,player)
  assert.ok(targets.lock===other)
  r.rifle(car,officer.p,player.eye.clone().sub(officer.p).normalize(),officer)
  targets.focus(arena,player)
  targets.draw(arena,view(player),player)
  assert.ok(targets.lock===other&&strokes.some(s=>s.color==='#fff2c2'))
  assert.ok(targets.visible.find(m=>m.obj===officer)?.pulse>.95)
  assert.ok(!targets.visible.some(m=>m.obj!==officer&&m.pulse>0))
  arena.time+=.69
  other.hp=9
  targets.focus(arena,player)
  assert.ok(targets.lock===other&&targets.candidates.every(m=>!m.pulse))
  other.hp=0
  targets.focus(arena,player)
  assert.ok(targets.lock===tank)
})

test('G025 dispatch gets three quiet countdown beats and hiding drops any unplayed beats',t=>{
  const {r,player,advance,by}=scene(t)
  r.event('shoot',player.eye,1)
  for(const time of [1,11.99,12,12.12,12.8])advance(time)
  assert.ok(by('dispatchWarning').length===1&&r.level===0)
  player.vanished=true
  for(const time of [12.9,13,14,15,28])advance(time)
  assert.ok(by('dispatchWarning').length===1&&r.level===0)
  player.vanished=false
  // The first star was due long ago. It leaves just the time for the three beats.
  advance(29)
  assert.ok(r.advance===32)
  for(const time of [29.01,30,30.4,31,31.99])advance(time)
  assert.ok(r.level===0&&by('dispatchWarning').map(e=>e.size).join(',')==='1,1,2,3')
  advance(32)
  assert.ok(by('alert').length===1&&r.level===1)
})

test('G025 breaking sight suspends the rest of an escalation warning',t=>{
  const {r,advance,by,physics}=scene(t)
  r.level=1
  r.report(247)
  r.units.push({kind:'patrol',p:vec(2,1,-10),hp:70})
  physics.ray=()=>({dist:4})
  const end=r.advance
  advance(end-4.25)
  advance(end-2.95)
  assert.ok(by('dispatchWarning').length===1&&!r.searching)
  advance(end-1.6)
  advance(end-.7)
  advance(end)
  assert.ok(r.level===1&&r.searching&&by('dispatchWarning').length===1&&!by('alert').length)
})
