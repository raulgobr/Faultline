import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Physics} from '../src/game/physics.js'
import {fireShell} from '../src/game/shotgun.js'
import {vehicleShapes} from '../src/game/automotive.js'
import {MAT,rot,seeded,vec} from '../src/game/common.js'
import {harborRun} from './helpers/harbor-run.js'
import {armyScene} from './helpers/army-scene.js'
import {rescueScene} from './helpers/rescue-scene.js'
import {approach,paidShots} from './helpers/shotgun.js'

await Physics.ready()
vehicleShapes()

// The whole city with a player on an empty street. Units come when they are
// called, and stand where the test puts them.
function city(t){
  const s=harborRun(t),{arena,response,cues}=s
  return {...s,shoot:paidShots(arena),of:kind=>cues.filter(c=>c.kind===kind),
    stand(kind,p,turn=0){
      const u=response.deploy(kind,s.player.eye)
      assert.ok(u,'no way in for '+kind)
      Object.assign(u,{stopped:true,speed:0,inbound:false})
      u.v.set(0,0,0)
      u.p.copy(p)
      if(!u.turn&&kind!=='fighter')u.p.y=u.s.y*.5+.02
      u.q.copy(rot(0,turn))
      u.body.setTranslation(u.p,true)
      u.body.setRotation(u.q,true)
      u.body.setNextKinematicTranslation(u.p)
      u.body.setNextKinematicRotation(u.q)
      arena.physics.step()
      return u
    }}
}
const holes=u=>u.full.filter(a=>a.mat===MAT.WOUND).length
const street=vec(1.9,0,128)

test('a patrol car is holed, loses half of its strength and counts once when it is gone',t=>{
  const s=city(t),{arena,shoot}=s,u=s.stand('patrol',street),{origin,dir}=approach(arena,u,4)
  assert.equal(shoot(origin,dir).length,1)
  assert.ok(u.hp<=75-28&&u.hp>=75-50,`${u.hp} left`)
  assert.ok(holes(u)>3&&s.of('pierce').length&&s.of('spark').length)
  for(let i=0;i<8;i++)shoot(origin,dir)
  assert.ok(u.wrecked&&!u.military)
  assert.equal(arena.score.counts.patrol,1)
})

test('an armoured carrier is scratched and takes a whole magazine',t=>{
  const s=city(t),{arena,shoot}=s,u=s.stand('apc',street),{origin,dir}=approach(arena,u,4)
  assert.equal(shoot(origin,dir).length,1)
  assert.ok(u.hp<160&&u.hp>=140,`${u.hp} left`)
  assert.ok(s.of('spark').length&&s.of('pierce').length)
  let shots=1
  while(u.hp>0&&shots<60){shoot(origin,dir);shots++}
  assert.ok(shots>8&&shots<40,`gone after ${shots} shots`)
  assert.equal(arena.score.counts.apc,1)
})

test('a tank hardly notices, but sparks fly and the player gets something for it',t=>{
  const s=city(t),{arena,shoot}=s,u=s.stand('tank',street),{origin,dir}=approach(arena,u,4)
  assert.equal(shoot(origin,dir).length,1)
  assert.ok(u.hp<240&&u.hp>236,`${u.hp} left`)
  assert.ok(s.of('spark').length===1)
  assert.equal(arena.score.counts.tank,0)
})

test('a helicopter shrugs off a stray pellet and comes down after two close blasts, once',t=>{
  const s=city(t),{arena,shoot,run}=s,u=s.stand('helicopter',vec(0,22,128))
  const far=approach(arena,u,60),near=approach(arena,u,12)
  assert.equal(shoot(far.origin,far.dir).length,1)
  assert.ok(!u.failing&&u.hp===125)
  assert.ok(s.of('spark').length,'sparks fly where it was hit')
  for(let i=0;i<2;i++)assert.equal(shoot(near.origin,near.dir).length,1)
  assert.ok(u.failing&&u.hp<125)
  assert.ok(run(18,()=>u.wrecked),'it comes down')
  run(1)
  assert.equal(arena.score.counts.helicopter,1)
})

test('a jet that passes close by is hit and burns after a few blasts',t=>{
  const s=city(t),{arena,shoot}=s,u=s.stand('fighter',vec(0,34,110)),{origin,dir}=approach(arena,u,16)
  const before=u.hp
  assert.equal(shoot(origin,dir).length,1)
  assert.ok(u.hp<before&&s.of('spark').length===1)
  for(let i=0;i<12&&!u.failing;i++)shoot(origin,dir)
  assert.ok(u.failing&&!u.unpaid,'whoever shot it down answers for the crash')
})

test('a boat gets one hole per blast and is paid once',t=>{
  const s=city(t),{arena,shoot}=s,boat=arena.boats[0],line=approach(arena,boat,14,1)
  assert.ok(line,'no clear line')
  const {hp,marks}=boat
  assert.equal(shoot(line.origin,line.dir).length,1)
  assert.ok(boat.hp<hp&&boat.marks>marks)
  assert.ok(s.of('pierce').length)
})

test('a landing craft counts one blast once, also where hull and ramp meet',t=>{
  const s=city(t),{arena,shoot}=s
  s.call('apc')
  s.run(6)
  const [craft]=arena.landings,at=(x,y,z)=>vec(x,y,z).applyQuaternion(craft.q).add(craft.p)
  let both=0
  for(let x=6;x<20;x+=.25){
    // It must not sink under so many of them, which pays as well.
    craft.hp=craft.maxHp
    const target=at(x,2.6,0),origin=at(x+2,4,16),{hp}=craft
    const paid=shoot(origin,target.sub(origin).normalize())
    if(craft.hp===hp)continue
    assert.equal(paid.length,1,`${paid.length} awards at ${x} m`)
    both++
  }
  assert.ok(both>10&&craft.marks+craft.gate.marks>10)
})

test('a bridge deck is chipped and paid once, also where two decks meet',t=>{
  const s=city(t),{arena,shoot}=s,[a,b]=arena.bridges[0].deck.slice(8,10),along=b.p.clone().sub(a.p).normalize()
  const aim=p=>{
    const origin=p.clone().add(vec(1.2,5,.2))
    return [origin,p.clone().add(vec(1.2,0,0)).sub(origin).normalize()]
  }
  const before=a.condition
  assert.equal(shoot(...aim(a.p)).length,1)
  assert.ok(a.condition<before&&a.cells.some(c=>c.marks.length),'the deck is damaged and shows it')
  const joint=a.p.clone().lerp(b.p,.5)
  for(let k=-6;k<=6;k++){
    const paid=shoot(...aim(joint.clone().addScaledVector(along,k*.06)))
    assert.ok(paid.length<=1,`${paid.length} awards ${k*6} cm from the joint`)
  }
  assert.ok(s.of('pierce').length)
})

test('a vest saves a soldier from a far blast, not from a close one',t=>{
  const s=armyScene(t,{eye:vec(0,1.67,0)}),{arena,run}=s
  Object.assign(arena,{cooldowns:Array(9).fill(0),random:seeded(4),strikes:[],held:null})
  s.truck(1.9,-46)
  run(9)
  const men=s.army.men.filter(a=>!a.airborne&&!a.dead),[first,second]=men
  assert.ok(first&&second)
  // They kneel behind things. Aim at the lowest part of the trunk that shows,
  // well away from the face.
  const line=(a,metres)=>{
    for(let height=.5;height<1.3;height+=.1)for(let k=0;k<32;k++){
      const chest=a.p.clone().add(vec(0,height,0)),angle=k*Math.PI/16
      const origin=chest.clone().add(vec(Math.cos(angle)*metres,.2,Math.sin(angle)*metres))
      const dir=chest.clone().sub(origin).normalize(),wall=arena.physics.ray(origin,dir,metres-.7,null,true)
      const contact=!wall&&s.c.personRay(origin,dir,metres+2)
      if(contact?.person===a&&contact.bodyPart==='torso')return [origin,dir]
    }
    assert.fail('nobody in sight')
  }
  fireShell(arena,...line(first,16))
  assert.ok(!first.dead,'a few pellets stay in the vest')
  assert.ok(first.injury&&first.recover>0,'they knock him about')
  const close=line(second,3)
  fireShell(arena,...close)
  assert.ok(second.dead)
  fireShell(arena,...close)
  // Another man may have stood behind him.
  assert.equal(arena.score.fatalities.trooper,s.army.men.filter(a=>a.dead).length)
})

test('a paramedic falls like anybody else and is mourned once',()=>{
  const s=rescueScene(),{arena}=s
  Object.assign(arena,{cooldowns:Array(9).fill(0),random:Math.random,range:(a,b)=>a+(b-a)*Math.random(),strikes:[]})
  const victim=s.walker(8,66)
  s.run(.2)
  s.wound(victim,true)
  assert.ok(s.run(40,()=>s.paramedics.length===2)<Infinity)
  const [medic]=s.paramedics,chest=medic.p.clone().add(vec(0,1.2,0)),origin=chest.clone().addScaledVector(medic.face,3)
  fireShell(arena,origin,chest.sub(origin).normalize())
  assert.ok(medic.dead&&s.events.includes('contact')&&s.events.includes('blood'))
  assert.equal(arena.score.fatalities.medic,1)
  fireShell(arena,origin,medic.p.clone().sub(origin).normalize())
  assert.equal(arena.score.fatalities.medic,1)
})
