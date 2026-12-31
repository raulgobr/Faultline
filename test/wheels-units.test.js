import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Physics} from '../src/game/physics.js'
import {alight,board,drive,nearest} from '../src/game/pilot.js'
import {rot,vec} from '../src/game/common.js'
import {resolveContact} from '../src/game/outcomes.js'
import {Care} from '../src/game/medic-duty.js'
import {harborRun,inland} from './helpers/harbor-run.js'
import {stand,town,upright} from './helpers/wheels.js'

await Physics.ready()
// Vehicles of the city that somebody else moves or looks after: landing craft, squads
// and paramedics. Whoever takes one has it for himself.

const dt=1/60,crewOut=()=>[{dead:true},{dead:true}]
const listed=(response,u)=>response.units.includes(u)||response.parked.includes(u)
const inReach=(arena,player,u)=>{
  stand(player,u)
  player.eye.y=u.p.y+.4
  arena.time+=1
  return nearest(arena,player)?.obj===u
}

// Taken in the moment when it leaves the deck, and in the middle of the ramp.
for(const [kind,at] of [['patrol',99],['truck',5]])test(`a ${kind} is out of reach on the deck of a landing craft, and on its ramp it belongs to whoever takes it`,t=>{
  const {arena,player,response,run,call}=harborRun(t)
  // The gunner of the craft fires at thieves. That is not what this is about.
  Object.assign(player,{orient(){},q:null,arrival:99})
  const u=call(kind),[craft]=arena.landings,{hp}=craft
  run(6)
  u.crew=crewOut()
  assert.ok(u.aboard===craft&&!inReach(arena,player,u)&&!board(arena,player),'not while the craft moves it')
  assert.ok(craft.cargo.includes(u)&&response.units.includes(u))
  u.crew=undefined
  assert.ok(run(60,()=>craft.rolling.includes(u)&&inland(u,craft.slip)>-at),'it has left the deck')
  assert.ok(!inReach(arena,player,u),'its crew is inside')
  u.crew=crewOut()
  assert.ok(inReach(arena,player,u)&&board(arena,player)&&player.craft.obj===u)
  assert.ok(!craft.rolling.includes(u)&&!listed(response,u)&&!u.route&&!u.aboard)
  // He stops there, and nobody lifts the ramp or drives the vehicle for him.
  const keys=new Set(['Space']),input={held:k=>keys.has(k),consumeFire:()=>false,stickX:0,stickY:0}
  const go=(seconds,each)=>{
    for(let i=0;i<seconds/dt;i++){
      arena.step(dt,drive(arena,player,input,dt))
      each?.()
    }
  }
  const mine=player.craft
  let straight=1
  const watch=()=>{straight=Math.min(straight,upright(u))}
  go(2,watch)
  const from=u.p.clone(),deep=inland(u,craft.slip)
  go(4,watch)
  assert.ok(craft.ramp===1&&u.p.distanceTo(from)<.5&&deep<u.s.z*.5,`ramp ${craft.ramp}, ${deep} m inland, moved ${u.p.distanceTo(from)} m`)
  keys.clear()
  keys.add('KeyW')
  go(4,watch)
  assert.ok(player.craft===mine&&mine.hp===mine.maxHp&&straight>.9,`${mine.hp} of ${mine.maxHp}, upright ${straight}`)
  assert.ok(inland(u,craft.slip)>12,`${inland(u,craft.slip)} m inland`)
  assert.ok(craft.ramp<1&&craft.hp===hp,'the craft goes home')
})

// Brought to a free stretch of road, where it halts.
function halt(world,kind,{x=3,z=150}={}){
  const u=world.arena.response.deploy(kind,vec(x,1.7,z))
  assert.ok(u,kind)
  Object.assign(u,{stopped:true,speed:0})
  u.v.set(0,0,0)
  Object.assign(u.p,{x,y:u.s.y*.5+.03,z})
  u.q.copy(rot(0,0))
  if(u.route)u.route.staged=1e9
  u.body.setTranslation(u.p,true)
  u.body.setRotation(u.q,true)
  return u
}
const stars=(response,level)=>Object.assign(response,{level,points:1200,coolAt:1e9,advance:1e9,dispatch:1e9,nextFire:1e9})

test('an army truck is free once the last soldier has jumped off, and the squad stays behind',t=>{
  const world=town(t,{crowd:true,response:true}),{arena,player}=world,{response,crowd}=arena
  stars(response,5)
  const u=halt(world,'truck')
  player.eye.set(3,1.7,60)
  world.run(8,'',()=>u.squad?.aboard!==4)
  assert.equal(u.squad.aboard,4)
  assert.ok(!inReach(arena,player,u)&&!board(arena,player),'not while they are getting off')
  world.run(8,'',()=>!crowd.deployed.has(u))
  assert.ok(crowd.deployed.has(u)&&inReach(arena,player,u)&&board(arena,player)&&player.craft.obj===u)
  const men=u.squad.men.filter(a=>!a.dead),places=men.map(a=>a.p.clone())
  assert.ok(men.length>=7&&!listed(response,u))
  world.run(4,'KeyW')
  assert.ok(player.craft.speed>8&&u.p.z<135,`${player.craft.speed} m/s at ${u.p.z}`)
  assert.ok(u.gate.swing<.2,'the tailgate is up')
  assert.ok(men.every((a,i)=>a.dead||a.soldier&&a.p.distanceTo(places[i])<40),'nobody is dragged along')
  assert.equal(crowd.army.orphans,1)
})

// An ambulance on the scene, with somebody close to it who cannot walk, or can.
function rescue(t,power=3.4){
  const world=town(t,{crowd:true,response:true}),{arena,player}=world,{response,crowd}=arena,{medics}=response
  const a=crowd.add(vec(7.5,.16,158)),u=halt(world,'ambulance')
  // Tough enough to lie there wounded, see severity() in wounded.js.
  a.trait=.6
  // Too far away to see it: those close by have a body of joints.
  player.eye.set(3,1.7,60)
  const site={p:a.p.clone(),calls:1,since:0,last:0,due:1e9,hurt:1,dead:0,sheets:0,crews:1,tries:0,served:false}
  medics.sites.push(site)
  const care=u.care=new Care(medics,u,site)
  medics.crews.push(care)
  world.run(.1)
  resolveContact(crowd,{person:a,p:a.p.clone(),bodyPart:'leg'},vec(1,0,0),power,'auto')
  const until=(seconds,done,what)=>{
    world.run(seconds,'',()=>!done())
    assert.ok(done(),what)
  }
  const take=()=>{
    assert.ok(inReach(arena,player,u)&&board(arena,player)&&player.craft.obj===u,'in the ambulance')
    world.run(.1)
    assert.ok(care.done&&!medics.crews.includes(care)&&!listed(response,u),'nobody looks after it any more')
    assert.ok(!care.bags.length&&care.lead.unit!==u&&care.mate.unit!==u)
  }
  return {...world,crowd,medics,u,a,care,until,take}
}
test('an ambulance can be taken while its crew treats somebody',t=>{
  const {arena,player,run,u,a,care,until,take}=rescue(t)
  assert.ok(!inReach(arena,player,u),'they are still inside')
  until(20,()=>care.job===care.tend&&care.lead.partner===a,'on their knees beside the patient')
  take()
  assert.ok(!care.lead.partner&&!a.dead&&!care.lead.dead)
  const from=u.p.clone(),lead=care.lead.p.clone()
  run(4,'KeyW')
  assert.ok(player.craft.speed>9&&u.p.distanceTo(from)>18&&upright(u)>.99)
  assert.ok(care.lead.p.distanceTo(lead)<25&&care.lead.p.distanceTo(u.p)>8,'they are not tied to it')
  alight(arena,player)
  run(1)
  assert.ok(inReach(arena,player,u)&&board(arena,player),'and it can be taken again')
})
test('a stretcher half way through the doors stays behind on the street',t=>{
  const {run,medics,u,care,until,take}=rescue(t)
  until(60,()=>care.job===care.load&&care.slide>.5,'they push it in')
  const {litter,rider}=care
  assert.ok(!litter.legs.shown&&care.angle>1.8,'its legs are folded, the doors open')
  take()
  assert.ok(medics.strays.length===1&&medics.strays[0].litter===litter&&medics.strays[0].rider===rider)
  const behind=vec().subVectors(litter.p,u.p).applyQuaternion(u.q.clone().invert())
  assert.ok(behind.z>u.s.z*.5&&Math.abs(behind.x)<.3,`${behind.z} m behind the middle`)
  assert.ok(litter.legs.shown&&litter.deck.p.y-litter.p.y<1,'on its own legs')
  const at=litter.p.clone()
  run(3,'KeyW')
  assert.ok(litter.p.distanceTo(at)<.05&&u.p.distanceTo(at)>10)
  assert.ok(!rider.dead&&Math.hypot(rider.p.x-at.x,rider.p.z-at.z)<.6,'and whoever lies on it stays there')
  assert.ok(u.rear.every(door=>Math.abs(door.rotation.y)<.05),'the doors have fallen shut')
  assert.ok(medics.gear.length===2,'only the stretcher is left in the street')
})
test('somebody who is led to the ambulance is let go when it drives off',t=>{
  const {crowd,a,care,until,take}=rescue(t,1.4)
  a.panic=0
  until(60,()=>care.job===care.walk&&a.escort===care.lead,'arm in arm')
  take()
  assert.ok(!a.escort&&!care.lead.escort&&!care.guest&&a.role==='civilian'&&crowd.people.includes(a))
})
test('paramedics who are back in their cab keep their ambulance',t=>{
  const {arena,player,u,care,until}=rescue(t)
  until(12,()=>care.phase===care.working&&care.empty,'both are out')
  assert.ok(inReach(arena,player,u))
  care.goHome(arena.time)
  until(20,()=>!care.empty,'the first one gets in')
  assert.ok(!inReach(arena,player,u)&&!board(arena,player))
  until(20,()=>u.leaving||care.over,'and off they go')
  assert.ok(u.offDuty||!inReach(arena,player,u))
})
