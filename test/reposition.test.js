import {test} from 'node:test'
import assert from 'node:assert/strict'
import {FORWARD,TAU,rot,vec} from '../src/game/common.js'
import {Physics,stepSize as dt} from '../src/game/physics.js'
import {approach,driveUnit} from '../src/game/dispatch.js'
import {buildUnit,updateUnit} from '../src/game/fleet.js'
import {Response} from '../src/game/response.js'

await Physics.ready()

function site(){
  const arena={objects:[],ruins:[],city:{towers:[]},ruinRevision:0,time:0,score:{},
    emit(){},physics:{ray:()=>null,attach:u=>{u.body={}}}}
  const player={eye:vec(0,2,0),yaw:0,velocity:vec()}
  const r=arena.response=new Response(arena,player)
  return {arena,r}
}

function stage(width,curb=false){
  const {arena}=site()
  const u=Object.assign(buildUnit('patrol'),{hp:75,military:true})
  assert.ok(approach(arena,u,vec(3,0,96),1))
  const forward=FORWARD.clone().applyQuaternion(u.q),right=vec(-forward.z,0,forward.x)
  if(curb){
    const r=u.route
    assert.ok(!r.curb&&!r.merge&&!r.exit)
    for(const p of [u.p,r.start,r.end,r.goal]){
      p.x+=right.x*3.08
      p.z+=right.z*3.08
    }
    r.curb=true
  }
  const center=u.p.clone().addScaledVector(forward,29).setY(0)
  const ridge={kind:'ruin',p:center,s:u.route.first.x?vec(12,2,width):vec(width,2,12)}
  arena.ruins.push(ridge)
  const car={vehicle:true,active:true,wrecked:true,q:u.q.clone(),s:vec(curb?5.8:2.2,1.8,5),
    p:center.clone().addScaledVector(right,-3.72).setY(.9)}
  arena.objects.push(u,car)
  const tick=()=>{arena.time+=dt;driveUnit(arena,u,dt)}
  for(let i=0;i<720&&!u.stopped;i++)tick()
  assert.ok(u.stopped&&u.route.travel<23&&u.route.staged>arena.time)
  return {arena,u,forward,right,car,ridge,tick}
}

test('G012 an open side lane lets a staged unit reverse and pass only after the crew clears',()=>{
  const {arena,u,forward,right,car,ridge,tick}=stage(4)
  const start=u.p.clone()
  const officer={unit:u,role:'patrol',p:start.clone().addScaledVector(forward,-6).setY(.02)}
  arena.crowd={people:[officer]}
  car.p.addScaledVector(right,-14)
  for(let i=0;i<130;i++)tick()
  assert.ok(u.stopped&&start.equals(u.p))
  officer.p.addScaledVector(right,9)
  arena.crowd.disembarking=new Map([[u,{}]])
  for(let i=0;i<105;i++)tick()
  assert.ok(u.stopped&&start.equals(u.p))
  arena.crowd.disembarking.clear()
  let lateral=0,back=0
  for(let i=0;i<1250&&u.route.travel<u.route.length-.04;i++){
    const previous=u.p.clone(),travel=u.travel
    tick()
    updateUnit(u,dt,arena.time,FORWARD)
    if(u.reversing)assert.ok(u.travel<=travel&&u.v.dot(forward)<0)
    const delta=u.p.clone().sub(start)
    back=Math.min(back,delta.dot(forward))
    lateral=Math.max(lateral,Math.abs(delta.dot(right)))
    assert.ok(previous.distanceTo(u.p)<.34)
    assert.ok(u.p.distanceTo(officer.p)>1.65)
    assert.ok(Math.abs(u.p.x-ridge.p.x)>ridge.s.x*.5+1||Math.abs(u.p.z-ridge.p.z)>ridge.s.z*.5+1)
  }
  assert.ok(back< -10&&lateral>3.5&&u.stopped&&u.route.travel>50)
  const end=u.p.clone()
  for(let i=0;i<180;i++)tick()
  assert.ok(u.p.equals(end)&&!u.route.staged)
})

test('G012 an impassable ridge holds its approach until the road itself reopens',()=>{
  const {arena,u,tick}=stage(16)
  const start=u.p.clone()
  for(let i=0;i<210;i++)tick()
  assert.ok(u.stopped&&start.equals(u.p))
  arena.ruins.length=0
  arena.ruinRevision++
  for(let i=0;i<610&&u.route.travel<u.route.length-.04;i++)tick()
  assert.ok(u.stopped&&u.route.travel>50)
})

test('G012 a curbside approach re-enters the road instead of steering farther onto the sidewalk',()=>{
  const {arena,u,right,car,tick}=stage(4,true)
  const start=u.p.clone()
  for(let i=0;i<80;i++)tick()
  assert.ok(u.stopped&&start.equals(u.p))
  arena.objects.splice(arena.objects.indexOf(car),1)
  let inward=0
  for(let i=0;i<1400&&u.route.travel<u.route.length-.04;i++){
    tick()
    const lateral=u.p.clone().sub(start).dot(right)
    assert.ok(lateral<.05)
    inward=Math.min(inward,lateral)
  }
  assert.ok(inward< -3&&u.stopped&&u.route.travel>50)
})

test('G012 backing brakes for someone who steps into a previously clear path',()=>{
  const {arena,u,forward,right,car,tick}=stage(4)
  car.p.addScaledVector(right,-14)
  for(let i=0;i<210&&u.speed<3;i++)tick()
  assert.ok(u.reversing&&u.speed>=3)
  const person={p:u.p.clone().addScaledVector(forward,-4.9).setY(.02)}
  arena.crowd={nearby(p,r,visit){visit(person)}}
  let braking=false
  for(let i=0;i<120;i++){
    const old=u.speed
    tick()
    if(u.speed>0&&u.speed<old)braking=true
    assert.ok(u.p.clone().sub(person.p).dot(forward)>u.s.z*.5+.71)
  }
  assert.ok(u.stopped&&braking)
  person.p.addScaledVector(right,8)
  for(let i=0;i<1150&&u.route.travel<u.route.length-.04;i++)tick()
  assert.ok(u.stopped&&u.route.travel>50)
})

test('G015 repeated occluded sectors change the flight path while the original roof clearance remains enforced',t=>{
  const {arena,r}=site()
  const ph=arena.physics=new Physics()
  t.after(()=>ph.dispose())
  r.level=4
  const u={hp:125,kind:'helicopter',p:vec(0,22,-42),q:rot(),v:vec(),orbit:0,radius:42,band:0,turn:.214}
  r.units.push(u)
  const wall={kind:'tower',x:0,z:-11,w:32,d:4,top:26,rows:[{}]}
  const tower={kind:'tower',x:41,z:0,w:9,d:9,top:48,rows:[{}]}
  for(const b of [wall,tower]){
    arena.city.towers.push(b)
    ph.solid(vec(b.x,b.top*.5,b.z),vec(b.w,b.top,b.d),b)
  }
  let adjusted=false,overRoof=false
  for(let i=0;i<3100&&u.orbit<3*TAU;i++){
    const old=u.p.clone()
    r.fly(u,1/30)
    assert.ok(u.p.clone().sub(old).addScaledVector(u.v,-1/30).length()<1e-8)
    assert.ok(u.radius>38&&u.radius<46&&u.turn>.18&&u.turn<.25&&u.v.y<=24)
    if(i<110)assert.ok(u.radius===42)
    if(Math.abs(u.radius-42)>2.2&&Math.abs(u.turn-.214)>.013)adjusted=true
    if(Math.abs(u.p.x-41)<13.9&&Math.abs(u.p.z)<13.9){
      overRoof=true
      assert.ok(u.p.y>55.4)
    }
  }
  assert.ok(overRoof&&adjusted&&u.orbit>2.95*TAU)
  assert.ok(r.lastKnown.equals(vec(0,2,0)))
})

test('G015 a free middle altitude band is reused without occupying a surviving flight lane',()=>{
  const {r}=site()
  r.level=6
  const low=r.deploy('helicopter',r.lastKnown)
  const middle=r.deploy('helicopter',r.lastKnown)
  const high=r.deploy('helicopter',r.lastKnown)
  middle.hp=0
  const spare=r.deploy('helicopter',r.lastKnown)
  assert.ok(low.band<spare.band&&spare.band<high.band&&spare.band===middle.band)
  for(let i=0;i<280;i++)r.fly(spare,dt)
  assert.ok(spare.radius===52&&spare.turn===-.235)
  low.p.set(0,26,-42)
  spare.p.set(0,32,-51)
  spare.v.set(0,0,0)
  r.fly(spare,dt)
  assert.ok(spare.v.y>0)
})

test('G028 the same missing units favor armor on an open road and air cover at height or behind rubble',()=>{
  for(const mode of ['clear','elevated','blocked']){
    const {arena,r}=site()
    r.level=4
    if(mode==='elevated')r.lastKnown.y=71
    if(mode==='blocked')arena.ruins.push({kind:'ruin',p:vec(),s:vec(109,3,111)})
    r.reinforcements()
    assert.ok(r.units.length===1&&r.units[0].kind===(mode==='clear'?'tank':'helicopter'))
    assert.ok(r.dispatch===1.04)
    arena.time=1.03
    r.reinforcements()
    assert.ok(r.units.length===1)
    if(mode==='blocked'){
      arena.time=1.04
      r.reinforcements()
      assert.ok(r.units.length===1&&r.dispatch===1.5)
      arena.ruins.length=0
      arena.ruinRevision++
    }
    for(let i=0;i<12;i++){
      arena.time=r.dispatch+.01
      r.reinforcements()
    }
    assert.ok(r.units.map(u=>u.kind).sort().join(',')==='apc,apc,helicopter,patrol,patrol,tank')
  }
})

test('G028 replacement priorities respect destruction cooldowns and cannot enlarge the wave',()=>{
  const {arena,r}=site()
  r.level=3
  r.lastKnown.y=65
  r.reserve.helicopter=18
  for(let i=0;i<10;i++){
    arena.time=1.5*i
    r.reinforcements()
  }
  assert.ok(r.units.length===3&&r.units.every(u=>u.kind!=='helicopter'))
  arena.time=18
  r.reinforcements()
  assert.ok(r.units.length===4&&r.units.at(-1).kind==='helicopter')
  arena.time=20
  r.reinforcements()
  assert.ok(r.units.length===4)
})

test('G028 the lower tier cannot recruit extra patrols while heavier units still occupy its slots',()=>{
  const {r}=site()
  r.level=2
  r.units.push({kind:'tank',hp:210},{kind:'apc',hp:125},{kind:'engine',hp:55})
  r.reinforcements()
  assert.ok(r.units.length===3)
  r.units[0].hp=0
  r.reinforcements()
  assert.ok(r.units.length===4&&r.units.at(-1).kind==='patrol')
})
