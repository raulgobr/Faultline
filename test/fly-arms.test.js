import test from 'node:test'
import assert from 'node:assert/strict'
import {flightRun} from './helpers/flight.js'
import {vec,rot} from '../src/game/common.js'
import {buildUnit} from '../src/game/fleet.js'
import {launchMissile} from '../src/game/missiles.js'
import {bearing} from '../src/game/pilot.js'

const spot={kind:'jet',x:0,z:215,yaw:0}
// One of the city's vehicles somewhere, without a will of its own.
function foe(run,kind,p,hp=100){
  const u=buildUnit(kind)
  Object.assign(u,{military:true,hp,maxHp:hp,p,q:rot(),v:vec(),speed:0,age:0,fired:0,settle:0,settleAt:0,stopped:true,order:9,orbit:0,radius:0,turn:0,band:0})
  run.arena.objects.push(u)
  run.arena.physics.attach(u,true)
  run.response.units.push(u)
  run.response.step=()=>{}
  run.arena.physics.sync()
  return u
}
// The crosshair on a point, as X does it.
const towards=(run,p)=>{const {yaw,pitch}=bearing(run.player,p);run.face(yaw,pitch)}

test('rockets leave in pairs, follow the crosshair and run out for a while',t=>{
  const run=flightRun(t),u=run.find('helicopter',[28,100.6]),craft=run.launch(u,vec(0,60,190),0)
  const [rockets]=craft.weapons
  assert.equal(rockets.left,8)
  run.face(0,-.35)
  run.step(.3)
  run.hold('Fire')
  run.step(.05)
  assert.equal(run.hangar.shots.length,2)
  assert.equal(rockets.left,6)
  run.step(1.6)
  assert.ok(rockets.left<=2&&run.seen('rocketFire').length>=6)
  run.hold()
  run.step(3)
  assert.equal(run.hangar.shots.length,0)
  assert.ok(run.seen('blast').length>=3,'they blow up where they hit')
  run.step(9)
  assert.equal(rockets.left,8,'the rack is full again')
})

test('a rocket hits a tank that X points at, though the helicopter looks elsewhere at first',t=>{
  const run=flightRun(t),u=run.find('helicopter',[28,100.6]),tank=foe(run,'tank',vec(0,1.36,60),240)
  const craft=run.launch(u,vec(0,45,190),0)
  run.step(1.2,()=>{towards(run,tank.p);craft.mark=tank.p.clone()})
  assert.ok(craft.lock?.obj===tank&&craft.lock.ready>=1,'locked')
  run.hold('Fire')
  run.step(.1,()=>{craft.mark=tank.p.clone()})
  run.hold()
  run.face(1.2)
  run.step(2.5)
  assert.ok(tank.hp<180,`${tank.hp} of 240 left`)
})

test('the gun under the nose follows the crosshair on the second trigger and gets hot',t=>{
  const run=flightRun(t),u=run.find('helicopter',[28,100.6]),target=foe(run,'patrol',vec(4,.9,120),75)
  const craft=run.launch(u,vec(0,40,190),0)
  run.step(1,()=>towards(run,target.p))
  run.hold('KeyE')
  run.step(1.4,()=>towards(run,target.p))
  assert.ok(target.hp<=0,`${target.hp} left`)
  let hot=false
  run.step(4,()=>{hot||=craft.weapons[1].hot&&craft.weapons[1].ready<1})
  assert.ok(hot,'it has to cool down')
})

test('a missile of the jet locks what X marks and brings a helicopter down',t=>{
  const run=flightRun(t,{parked:[spot]}),u=run.find('jet'),other=foe(run,'helicopter',vec(60,150,-300),125)
  const craft=run.launch(u,vec(0,180,200),0,150)
  run.step(.8,()=>{towards(run,other.p);craft.mark=other.p.clone()})
  assert.ok(craft.lock?.obj===other&&craft.lock.ready>=1)
  run.hold('Fire')
  run.step(.4,()=>{craft.mark=other.p.clone()})
  const [,,missiles]=craft.weapons
  assert.equal(missiles.left,3,'one for each target')
  assert.equal(u.stores,3,'and it is gone from the wing')
  run.hold()
  run.step(4)
  assert.ok(other.hp<=0||other.failing,`${other.hp} left`)
})

test('bombs fall with the way of the jet and leave a crater',t=>{
  const run=flightRun(t,{parked:[spot]}),u=run.find('jet'),craft=run.launch(u,vec(0,110,226),0,120)
  run.hold('KeyE')
  run.step(.1)
  run.hold()
  assert.equal(craft.weapons[1].left,3)
  const bomb=run.hangar.shots.find(s=>s.kind==='bomb')
  assert.ok(bomb&&bomb.v.z<-100)
  run.step(6,()=>run.hangar.shots.length>0)
  const hit=run.seen('blast').at(-1)
  assert.ok(hit.size>=10&&hit.p.z<-20,`${hit.p.z}`)
})

test('flares fool a missile now and then, never the same one twice',t=>{
  const run=flightRun(t,{parked:[spot]}),u=run.find('jet'),craft=run.launch(u,vec(0,250,200),0,150)
  const from={kind:'fighter',p:vec(0,260,500),q:rot(),v:vec(0,0,-150),top:vec(0,1,0),stores:4}
  const {response}=run
  response.missiles??=[]
  const send=()=>{const m=launchMissile(response,from);m.homing=true;m.p.set(0,250,500);return m}
  response.rng=()=>.1
  const fooled=send()
  run.hold('KeyC')
  run.step(1/60)
  assert.ok(fooled.blind,'it follows the flare')
  assert.ok(run.hangar.flares.length>0)
  assert.ok(craft.flares.ready<1)
  response.missiles.length=0
  craft.flares.wait=0
  response.rng=()=>.9
  const wise=send()
  run.step(1/60)
  assert.ok(!wise.blind&&wise.wise)
  craft.flares.wait=0
  response.rng=()=>.1
  run.step(1/60)
  assert.ok(!wise.blind,'it has seen through it')
})

test('parked ones burn and blow up like anything else, and a new one comes when nobody looks',t=>{
  const run=flightRun(t,{parked:[spot]}),{arena,hangar,player,response}=run
  const u=run.find('helicopter',[28,100.6]),jet=run.find('jet')
  response.damage(u,u.p.clone(),20,vec(0,0,-1))
  response.damage(jet,jet.p.clone(),20,vec(0,0,-1))
  assert.ok(u.hp>0&&!u.failing&&jet.hp>0&&!jet.failing,'a scratch does not make them take off')
  arena.blast(u.p.clone(),9)
  arena.blast(jet.p.clone(),9)
  run.step(1)
  assert.ok(u.hp<=0&&u.wrecked,'burnt out')
  assert.ok(jet.hp<=0&&jet.wrecked)
  assert.ok(!arena.garage.some(a=>a.obj===u||a.obj===jet),'no longer offered')
  for(const o of [u,jet])arena.remove(o)
  player.eye.set(-420,30,-200)
  player.face?.(0)
  hangar.stands.forEach(s=>{if(s.lost!==undefined)s.lost-=60})
  run.step(1.2)
  assert.ok(run.find('helicopter',[28,100.6])&&run.find('jet'),'replaced')
  assert.ok(run.find('jet')!==jet)
})

test('a camera that never sits in a wall and never leans',t=>{
  const run=flightRun(t),u=run.find('helicopter',[28,100.6]),b=run.arena.city.towers.filter(b=>b.top>60&&Math.abs(b.x)<150)[0]
  const craft=run.launch(u,vec(b.x+b.w*.5+9.5,40,b.z),-Math.PI/2)
  run.step(1.5)
  const {eye,q}=run.view(1/60)
  assert.ok(eye.x>b.x+b.w*.5+.2,`${eye.x} is inside the wall`)
  assert.ok(Math.abs(vec(1,0,0).applyQuaternion(q).y)<1e-6,'the horizon is level')
  assert.ok(craft.hp===craft.maxHp)
})

test('their helicopters hurry after a player who flies away',t=>{
  const run=flightRun(t),{response,player}=run,u=foe(run,'helicopter',vec(0,150,-420),125)
  run.launch(run.find('helicopter',[28,100.6]),vec(0,120,200),0)
  response.lastKnown.copy(player.eye)
  const chase=()=>{
    u.p.set(0,150,-420)
    u.v.set(0,0,0)
    for(let i=0;i<360;i++)response.fly(u,1/60)
    return u.p.z+420
  }
  const fast=chase(),{craft}=player
  player.craft=null
  const slow=chase()
  player.craft=craft
  assert.ok(fast>slow*1.5,`${fast} m against ${slow} m`)
})

test('one of their missiles costs the jet armor, and the player nothing',t=>{
  const run=flightRun(t,{parked:[spot]}),{response,player}=run
  const craft=run.launch(run.find('jet'),vec(0,220,120),0,120)
  const m=launchMissile(response,{kind:'fighter',p:vec(0,224,190),q:rot(),v:vec(0,0,-220),top:vec(0,1,0),stores:4})
  response.lastKnown.copy(player.eye)
  const health=response.hp
  run.step(3,()=>response.missiles.includes(m))
  assert.ok(craft.hp<craft.maxHp-20&&craft.hp>craft.maxHp*.4,`${craft.hp} of ${craft.maxHp} left`)
  assert.ok(player.craft===craft)
  assert.ok(response.hp===health)
})
