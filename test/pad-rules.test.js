import {test} from 'node:test'
import assert from 'node:assert/strict'
import R from '@dimforge/rapier3d-simd-compat'
import {Physics,stepSize} from '../src/game/physics.js'
import {Arena} from '../src/game/arena.js'
import {Crowd} from '../src/game/crowd.js'
import {Player} from '../src/game/player.js'
import {Response} from '../src/game/response.js'
import {gravity,weight} from '../src/game/gravity.js'
import {Choices,createRules,ordinary,readRules,rulesKey} from '../src/game/rules.js'
import {vec} from '../src/game/common.js'
import {breakTile,shear,weakestJoint} from '../src/game/structure.js'
import {launch} from '../src/game/collapse.js'
import {hurt} from '../src/game/response-fire.js'
import {strikeCraft} from '../src/game/pilot.js'

await Physics.ready()
const memory=(text=null)=>({text,getItem(){return this.text},setItem(key,value){assert.equal(key,rulesKey);this.text=value}})
// A city with the systems that a switch reaches.
function city(t,{crowd=false,police=false}={}){
  const events=[],arena=new Arena('free',(kind,p,size)=>events.push([kind,size])),player=new Player()
  t.after(()=>{rules.dispose();arena.dispose()})
  if(crowd)arena.crowd=new Crowd(arena)
  if(police)arena.response=new Response(arena,player)
  const store=memory(),choices=new Choices(store),rules=arena.rules=createRules(arena,player,choices)
  arena.systems=[rules]
  const run=(seconds,input={})=>{
    for(let i=0;i<Math.round(seconds*60);i++){
      arena.step(stepSize,{origin:player.eye,dir:player.dir,weapon:player.weapon,fire:false,...input})
      if(crowd)arena.crowd.step(stepSize,player.eye,player)
    }
  }
  return {arena,player,rules,choices,store,events,run}
}

test('Switches survive a reload, and a damaged record is the ordinary game',()=>{
  const store=memory(),first=new Choices(store)
  assert.ok(first.set('gravity',1/6)&&first.set('stars',5)&&!first.set('stars',5))
  assert.ok(!first.set('stars',9)&&!first.set('gravity','0')&&!first.set('shake',true))
  assert.deepEqual(new Choices(store).values,{...ordinary,gravity:1/6,stars:5})
  first.reset()
  assert.ok(!first.changed)
  assert.deepEqual(new Choices(store).values,ordinary)
  for(const bad of [null,7,'x',[],{stars:12,traffic:'many',gravity:NaN,endless:1,other:true}])assert.deepEqual(readRules(bad),ordinary)
  for(const text of ['{broken','null'])assert.deepEqual(new Choices(memory(text)).values,ordinary)
  const locked={getItem(){throw new Error('denied')},setItem(){throw new Error('denied')}}
  assert.ok(new Choices(locked).set('people',0),'a private window forgets, but plays')
})

test('A city that was made before the switch was turned follows it from its first step',t=>{
  const {arena,rules,choices}=city(t)
  choices.set('gravity',2)
  assert.equal(rules.gravity,1)
  rules.step()
  assert.ok(rules.gravity===2&&weight===2&&arena.physics.scene.gravity.y===-gravity)
})

test('Gravity: what falls takes longer on the moon and less time when it is heavy, and back again',t=>{
  const {arena,rules,run,player}=city(t)
  // Tools, limbs, masonry and shards all read one number. A stone is enough here.
  const fall=share=>{
    rules.set('gravity',share)
    run(1/60)
    const body=arena.physics.scene.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(0,160,0))
    arena.physics.scene.createCollider(R.ColliderDesc.ball(.3),body)
    run(1)
    const y=160-body.translation().y
    arena.physics.scene.removeRigidBody(body)
    return y
  }
  const usual=fall(1),moon=fall(1/6),heavy=fall(2)
  assert.ok(Math.abs(usual-4.9)<.25,'metres in a second: '+usual)
  assert.ok(Math.abs(moon/usual-1/6)<.02&&Math.abs(heavy/usual-2)<.05)
  // The player as well.
  player.flying=false
  const drop=share=>{
    rules.set('gravity',share)
    run(1/60)
    player.eye.set(0,40,0);player.velocity.set(0,0,0)
    for(let i=0;i<30;i++)player.move(stepSize,{stickX:0,stickY:0,held:()=>false},arena)
    return 40-player.eye.y
  }
  const own=drop(1)
  assert.ok(drop(1/6)<own*.2&&drop(2)>own*1.8)
  rules.reset()
  run(1/60)
  assert.ok(Math.abs(fall(1)-usual)<1e-6&&weight===1)
})

test('A tower comes down on the moon and under heavy gravity, in its own time and without a jolt',t=>{
  const seconds=share=>{
    const {arena,rules,run}=city(t),b=arena.city.towers.find(b=>b.rows.length>=12&&!b.landmark),{base}=b
    rules.set('gravity',share)
    run(1/60)
    for(const tile of b.rows[1].tiles)breakTile(b.rows[1],tile)
    const begun=arena.time,high=b.top
    const block=shear(b,weakestJoint(b),vec(60,30,0))
    launch(arena,block)
    const from=block.p.y
    let fastest=0
    while(arena.time-begun<30&&from-block.p.y<6&&arena.falling.includes(block)){
      run(1/60)
      fastest=Math.max(fastest,block.velocity.length())
    }
    const took=arena.time-begun
    assert.ok(from-block.p.y>=6,`${share}: only ${(from-block.p.y).toFixed(1)} of ${(high-base).toFixed()} metres in ${took.toFixed(1)} s`)
    assert.ok(fastest<Math.sqrt(2*gravity*8)*1.3,'nothing is thrown: '+fastest)
    rules.dispose()
    return took
  }
  const usual=seconds(1),moon=seconds(1/6),heavy=seconds(2)
  assert.ok(moon>usual*1.8&&moon<usual*3.4,`${usual} s, on the moon ${moon} s`)
  assert.ok(heavy<usual*.85&&heavy>usual*.5,`${usual} s, heavy ${heavy} s`)
})

test('Fixed stars hold without a report and without fading, and let go again',t=>{
  const {arena,rules,run,events}=city(t,{police:true}),{response}=arena
  rules.set('stars',4)
  run(.2)
  assert.equal(response.level,4)
  assert.deepEqual(events.filter(([kind])=>kind==='alert'),[['alert',4]],'one alarm')
  response.report(4000)
  run(30)
  assert.equal(response.level,4)
  assert.equal(rules.print,'Always 4 stars')
  rules.set('stars',7)
  run(.2)
  assert.ok(response.level>=6)
  rules.set('stars',0)
  run(.2)
  response.report(4000)
  run(3)
  assert.ok(response.level===0&&response.points===0)
  rules.set('stars',-1)
  response.report(300)
  run(12)
  assert.ok(response.level>0,'the ordinary game')
})

test('Invulnerable: neither armor nor vehicle loses anything, until it is switched off',t=>{
  const {arena,rules,run,player}=city(t,{police:true}),{response}=arena
  const shot={v:vec(0,0,-9),p:vec(),power:30}
  run(1)
  response.hp=40
  rules.set('invulnerable',true)
  assert.equal(response.hp,100)
  hurt(response,shot)
  assert.equal(response.hp,100)
  const obj={hp:80},craft=player.craft={obj,hp:80,handler:{}}
  strikeCraft(arena,player,50,vec())
  assert.equal(craft.hp,80)
  rules.set('invulnerable',false)
  strikeCraft(arena,player,50,vec())
  assert.equal(craft.hp,30)
  player.craft=null
  hurt(response,shot)
  assert.equal(response.hp,70)
})

test('No cooldown: a held trigger fires without a pause and without heat, but not with every step',t=>{
  const {arena,rules,run,events,player}=city(t)
  player.eye.set(0,90,0);player.dir.set(0,1,0)
  const shots=(weapon,seconds)=>{
    events.length=0
    run(seconds,{weapon,fire:true})
    return events.filter(([kind])=>kind==='shoot'||kind==='auto').length
  }
  const usual=shots(0,2.7)
  assert.ok(usual<=6)
  rules.set('endless',true)
  run(.1)
  const quick=shots(0,2.7)
  assert.ok(quick>=14&&quick<=22,quick+' instead of '+usual)
  shots(4,6)
  assert.ok(arena.heat===0&&!arena.overheat)
  rules.set('endless',false)
  run(1)
  assert.ok(shots(0,2.7)<=6)
  shots(4,6)
  assert.ok(arena.heat>0||arena.overheat>0)
})

test('Traffic: none, dense and back, in the running city',t=>{
  const {arena,rules,run}=city(t),driving=()=>arena.cars.filter(car=>car.speed&&!car.active&&car.body&&!car.quay).length
  run(.1)
  const usual=driving()
  assert.ok(usual>100)
  rules.set('traffic',0)
  run(1/60)
  assert.equal(arena.cars.filter(car=>car.speed&&!car.active&&car.body).length,0)
  run(5)
  assert.equal(driving(),0,'and nobody comes through the tunnels')
  rules.set('traffic',1)
  run(3)
  const again=driving()
  assert.ok(again>usual*.85&&again<=usual*1.02,again+' of '+usual)
  rules.set('traffic',1.4)
  run(3)
  const dense=driving()
  assert.ok(dense>usual*1.25&&dense<=usual*1.45,dense+' of '+usual)
  rules.reset()
  run(.1)
  assert.ok(driving()<=usual*1.02&&driving()>usual*.85)
  // They drive, and nobody was put into anybody else.
  run(4)
  const moving=arena.cars.filter(car=>car.speed&&!car.active&&car.velocity>1).length
  assert.ok(moving>usual*.3,moving+' move')
  assert.ok(arena.cars.filter(car=>car.active).length<4,'without an accident')
})

test('People: none, many and back, and nobody comes out of the houses of an empty city',t=>{
  const {arena,rules,run}=city(t,{crowd:true}),{crowd}=arena
  const walking=()=>crowd.people.filter(a=>a.role==='civilian'&&!a.dead&&!a.indoor).length
  run(.1)
  const usual=walking(),most=crowd.maxPeople
  assert.ok(usual>300)
  rules.set('people',0)
  run(1/60)
  assert.equal(walking(),0)
  const tower=arena.city.towers.find(b=>b.rows.length>8)
  crowd.event('collapse',vec(tower.x,2,tower.z),12)
  run(4)
  assert.ok(walking()<4)
  rules.set('people',1)
  run(1.5)
  assert.ok(walking()>usual*.9&&walking()<=usual*1.02,walking()+' of '+usual)
  rules.set('people',1.5)
  run(1.5)
  assert.ok(walking()>usual*1.35&&walking()<=usual*1.52,walking()+' of '+usual)
  assert.ok(crowd.maxPeople>most)
  rules.reset()
  run(.1)
  assert.ok(walking()<=usual*1.02)
  assert.equal(crowd.maxPeople,most)
})
