import test from 'node:test'
import assert from 'node:assert/strict'
import {rot,vec} from '../src/game/common.js'
import {Physics,stepSize as dt} from '../src/game/physics.js'
import {buildAircraft} from '../src/game/airframe.js'
import {flyRotor,rotorState} from '../src/game/pilot-air-rotor.js'
import {board} from '../src/game/pilot.js'
import {createStructures} from '../src/game/steelwork.js'
import {arrival,vehicles} from '../src/map-places.js'
import {flightRun} from './helpers/flight.js'

await Physics.ready()

test('the first helicopter on the map can back away from its Fort Calder pad while lifting off',t=>{
  const run=flightRun(t,{areas:['fort']}),{arena,player}=run
  arena.structures=createStructures(arena)
  arena.systems.push(arena.structures)
  run.step(.8)
  const selected=vehicles(arena).find(p=>p.ride.obj?.kind==='helicopter')
  assert.ok(selected)
  const {x,z}=selected,at=arrival({arena,x,z,mode:'street',selected})
  assert.ok(at)
  player.eye.copy(at.p)
  player.flying=false
  run.face(at.yaw)
  assert.ok(board(arena,player)&&player.craft.obj===selected.ride.obj)
  const {craft}=player
  // This used to send the tail into a tower in the first few seconds.
  run.hold('Space','KeyS')
  run.step(6)
  assert.ok(player.craft===craft&&craft.obj.p.y>35)
  assert.ok(Math.hypot(craft.obj.p.x-x,craft.obj.p.z-z)>35)
  assert.equal(craft.hp,craft.maxHp)
  assert.equal(craft.flight.blades,4)
})

// An isolated pad with the real airframe, flight controls and contact solver.
function pad(t){
  const physics=new Physics(),arena={physics,time:0,emit(){}}
  t.after(()=>physics.dispose())
  const obj=Object.assign(buildAircraft('helicopter'),{p:vec(0,1.87,0),q:rot(0,0),military:true})
  physics.attach(obj)
  obj.body.setLinearDamping(.01)
  const hits=[],craft={obj,throttle:0,flight:rotorState(),strike:cost=>hits.push(cost)},player={yaw:0,craft}
  const controls={rise:1,forward:0,side:0,boost:false}
  return {arena,physics,obj,controls,hits,flight:craft.flight,step(seconds){
    for(let i=Math.round(seconds/dt);i>0;i--){
      flyRotor(arena,player,craft,controls,dt)
      physics.step()
      physics.read(obj)
      arena.time+=dt
    }
  }}
}

test('a blade that brushes a wall on liftoff kicks the helicopter away and costs one hit',t=>{
  const {physics,obj,flight,hits,step}=pad(t)
  physics.solid(vec(6.7,5,0),vec(1,10,3),{kind:'tower'})
  step(4)
  assert.ok(obj.p.x< -3&&obj.p.y>15,'it bounces away and climbs')
  assert.equal(flight.blades,4)
  assert.equal(hits.length,1,'the recoil is not another hull impact')
  assert.ok(hits[0]>0)
})

test('backing the tail into a wall during takeoff still damages the airframe',t=>{
  const {arena,physics,controls,flight,hits,step}=pad(t)
  physics.solid(vec(0,30,25),vec(20,60,1),{kind:'tower'})
  controls.forward=-1
  step(4.75)
  assert.ok(arena.time<flight.mercy)
  assert.ok(hits.some(cost=>cost>50),'a hard impact registered on the body')
})
