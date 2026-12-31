import { test } from 'node:test'
import assert from 'node:assert/strict'
import { FORWARD,ID,MAT,PITCH,rot,vec } from '../src/game/common.js'
import { buildUnit,updateUnit } from '../src/game/fleet.js'
import { approach,driveUnit } from '../src/game/dispatch.js'

const dt=1/60
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
const lane=p=>Math.min(...[p.x,p.z].map(v=>Math.abs(v-Math.round(v/PITCH)*PITCH)))
const make=kind=>({...buildUnit(kind),military:true,hp:100})
const tick=(arena,u)=>{arena.time+=dt;driveUnit(arena,u,dt)}

test('emergency and armored vehicles approach from the road, turn smoothly and brake at the site',()=>{
  let bends=0
  for(const [kind,target,sequence] of [
    ['patrol',vec(3,66,96),1],
    ['engine',vec(28,27,28),3],
    ['apc',vec(0,0,0),6],
    ['tank',vec(-235,2,235),4]
  ]) {
    const arena={objects:[],time:0}
    const u=make(kind)
    assert.ok(approach(arena,u,target,sequence))
    assert.ok(distance(u.p,target)>=65 && distance(u.p,target)<=115)
    assert.ok(lane(u.p)<5)
    arena.objects.push(u)
    const start=u.q.clone()
    const previous=u.p.clone(), heading=u.q.clone()
    for(let i=0;i<1200 && !u.stopped;i++){
      tick(arena,u)
      assert.ok(u.p.distanceTo(previous)<.36)
      assert.ok(heading.angleTo(u.q)<.048)
      assert.ok(lane(u.p)<5.5)
      assert.equal(u.p.y,u.s.y*.5+.035)
      assert.equal(u.speed,u.v.length())
      if(u.speed>.1)assert.ok(FORWARD.clone().applyQuaternion(u.q).dot(u.v.clone().normalize())>.99)
      previous.copy(u.p)
      heading.copy(u.q)
    }
    assert.ok(u.stopped)
    assert.equal(u.v.lengthSq(),0)
    assert.equal(u.speed,0)
    assert.ok(distance(u.p,target)>9 && distance(u.p,target)<24.1)
    if(u.q.angleTo(start)>1)bends++
  }
  assert.ok(bends>0)
})

test('a late obstruction demands a controlled stop until a lane is available',()=>{
  const arena={objects:[],time:0}
  const u=make('engine')
  const target=vec(3,0,96)
  assert.ok(approach(arena,u,target,1))
  const forward=FORWARD.clone().applyQuaternion(u.q)
  const p=u.p.clone().addScaledVector(forward,27)
  const blocked={kind:'tanker',vehicle:true,p,s:vec(15,3,7),q:u.q.clone(),speed:0}
  arena.objects.push(u,blocked)
  for(let i=0;i<270;i++)tick(arena,u)
  assert.equal(u.speed,0)
  assert.ok(!u.stopped)
  assert.ok(distance(u.p,p)>(u.s.z+blocked.s.z)*.5)
  arena.objects.pop()
  for(let i=0;i<1080 && !u.stopped;i++)tick(arena,u)
  assert.ok(u.stopped)
  assert.ok(distance(u.p,target)<24)
})

test('a blocked site defers dispatch, while overhead wreckage leaves the road available',()=>{
  const target=vec(3,60,96)
  const wreck={active:true,p:vec(3,1,96),s:vec(110,2,110),q:rot()}
  const arena={objects:[wreck],time:0}
  const u=make('tank')
  assert.equal(approach(arena,u,target,2),false)
  assert.equal(u.route,undefined)
  wreck.p.y=19
  arena.time+=dt
  assert.ok(approach(arena,u,target,2))
  const original=target.clone()
  target.set(170,50,12)
  for(let i=0;i<1200 && !u.stopped;i++)tick(arena,u)
  assert.ok(u.stopped)
  assert.ok(distance(u.p,original)<24)
})

test('a new lane obstruction can be passed without entering the sidewalk',()=>{
  const arena={objects:[],time:0}
  const u=make('patrol'), target=vec(3,0,96)
  assert.ok(approach(arena,u,target,1))
  const p=u.p.clone().addScaledVector(FORWARD.clone().applyQuaternion(u.q),29)
  const car={kind:'cab',vehicle:true,p,s:vec(2,1.6,4.6),q:u.q.clone(),speed:0}
  arena.objects.push(u,car)
  let changed=false
  for(let i=0;i<900 && !u.stopped;i++){
    tick(arena,u)
    if(u.route.bypass)changed=true
    assert.ok(distance(u.p,p)>2.24)
    assert.ok(lane(u.p)<5.1)
  }
  assert.ok(changed && u.stopped)
})

test('staging positions are reserved across a wave and avoid stationary responders',()=>{
  const a={objects:[],time:0},target=vec(3,66,96)
  for(const kind of ['patrol','engine','apc','tank']){
    const u=make(kind)
    assert.ok(approach(a,u,target,a.objects.length+1))
    for(const o of a.objects){
      assert.ok(distance(o.p,u.p)>3)
      assert.ok(distance(o.route.goal,u.route.goal)>3)
    }
    a.objects.push(u)
  }
  for(let i=0;i<1200;i++){
    a.time+=dt
    for(const u of a.objects)driveUnit(a,u,dt)
  }
  assert.ok(a.objects.every(u=>u.stopped))
})

test('rotor, turret and ladder joints remain local and recoil follows the barrel direction',()=>{
  const aim=vec(.52,.3,-.89).normalize()
  for(const kind of ['patrol','engine','apc','tank','helicopter']){
    const u=make(kind)
    const muzzle=updateUnit(u,dt,0,aim)
    assert.ok(Number.isFinite(muzzle.length()))
    if(u.turret) {
      u.fired=1
      const recoil=muzzle.clone().sub(updateUnit(u,dt,dt,aim))
      assert.ok(Math.abs(recoil.dot(aim)-u.recoil)<1e-6)
      assert.ok(FORWARD.clone().applyQuaternion(u.gun.q).dot(aim)>.999)
    }
    if(u.rotor){
      const start=u.rotor.q.clone()
      updateUnit(u,dt,dt*2,aim)
      assert.ok(start.angleTo(u.rotor.q)>.1)
    }
    if(u.ladder){
      for(let i=0;i<60;i++)updateUnit(u,dt,i*dt,aim)
      assert.ok(u.ladderPitch>.1)
    }
    if(u.strobes.length) {
      updateUnit(u,dt,0,aim)
      assert.ok(u.strobes.some(s=>s.a.mat===MAT.GLOW))
    }
    u.viewDistance=100
    updateUnit(u,dt,1,aim)
    assert.ok(u.parts===u.distant&&u.parts!==u.full)
    assert.ok(u.full.every(a=>Number.isFinite(a.p.length()+a.q.length()+a.s.length())))
    assert.ok(ID.equals(rot()),'a mounted part modified the shared identity transform')
  }
})

test('steering, differential tread travel and detail bands follow the chassis turn',()=>{
  for(const kind of ['patrol','engine','apc','tank']){
    const unit=make(kind)
    unit.q=rot()
    unit.speed=9
    unit.viewDistance=50
    updateUnit(unit,dt,0)
    for(let i=1;i<=180;i++){
      unit.q=rot(0,i*Math.PI/360)
      updateUnit(unit,dt,dt*i)
    }
    assert.ok(Math.abs(unit.turnAngle-Math.PI/2)<.00001)
    if(kind==='tank'){
      // Links are alike: a belt is posed within one of them, see tank-belt.js.
      const left=unit.belts.find(belt=>belt.a.p.x<0)
      const right=unit.belts.find(belt=>belt.a.p.x>0&&belt.stretch===left.stretch)
      assert.ok(left&&right)
      const apart=Math.abs(left.a.p.z-right.a.p.z)+Math.abs(left.a.p.y-right.a.p.y)+left.a.q.angleTo(right.a.q)
      assert.ok(apart>.001,'both belts moved alike: '+apart)
    }else{
      const steered=unit.wheels.filter(w=>w.wheelbase)
      assert.equal(steered.length,kind==='apc'?4:2)
      const left=steered.find(w=>w.origin.x<0)
      const right=steered.find(w=>w.origin.x>0&&Math.abs(w.wheelbase-left.wheelbase)<.02)
      assert.ok(left&&right)
      assert.ok(left.steer>right.steer&&right.steer>.01)
      assert.ok(right.travel>left.travel)
    }
    for(const [distance,detailed] of [[66,false],[64,false],[60,false],[58,true],[61,true],[66,false]]){
      unit.viewDistance=distance
      updateUnit(unit,dt,4)
      assert.ok(unit.parts===(detailed?unit.full:unit.distant))
    }
    assert.ok(unit.full.every(p=>Number.isFinite(p.p.length()+p.q.length())))
  }
})

