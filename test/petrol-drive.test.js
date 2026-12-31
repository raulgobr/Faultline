import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Physics} from '../src/game/physics.js'
import {TrafficGrid} from '../src/game/traffic.js'
import {DriverAlarm} from '../src/game/driver-alarm.js'
import {board} from '../src/game/pilot.js'
import {SIDE,rot,vec} from '../src/game/common.js'
import {atTheWheel,stand,town} from './helpers/wheels.js'
import {tankRun} from './helpers/tank.js'

await Physics.ready()

const customers=(arena,station)=>arena.cars.filter(c=>c.station===station&&c.refuel)
const pumps=station=>station.pieces.filter(o=>o.role==='pump')
// Metres that a car has been moved towards the pump it uses.
const towards=({p,refuel:r})=>(p.x-r.x)*r.nx+(p.z-r.z)*r.nz
// The pump in front of the street side that no customer hides, and the way to it.
function open(arena,station){
  const out=vec(0,0,1).applyQuaternion(station.pieces.find(o=>o.role==='board').q)
  const taken=customers(arena,station).map(c=>c.refuel.pump)
  const pump=pumps(station).filter(o=>!taken.includes(o)).sort((a,b)=>b.p.dot(out)-a.p.dot(out))[0]
  return {pump,out,yaw:Math.atan2(out.x,out.z)}
}
function clear(arena,p,keep){
  for(const car of arena.cars.filter(c=>c!==keep&&!c.station&&Math.hypot(c.p.x-p.x,c.p.z-p.z)<9))arena.remove(car)
}

test('the player drives a car through a pump, and has seconds to get away',t=>{
  const world=town(t),{arena,player}=world,station=arena.petrol[2],{pump,out,yaw}=open(arena,station)
  const start=pump.p.clone().addScaledVector(out,10)
  clear(arena,start)
  const car=atTheWheel(world,'car',{x:start.x,z:start.z,yaw,speed:8}),{hp}=player.craft
  world.run(3,'KeyW',()=>!pump.active)
  assert.ok(pump.active&&station.jets.length===1,'the pump stands')
  assert.ok(player.craft.obj===car&&player.craft.hp>hp*.6&&player.craft.speed>3,'the car takes it badly')
  assert.ok(station.alive&&station.due-arena.time>2.5)
  world.run(9,'KeyW',()=>station.alive)
  assert.ok(!station.alive&&arena.score.counts.petrol===1,'it is not the player who did it')
})

test('a car that rams a customer shoves it at its pump',t=>{
  const world=town(t),{arena}=world,[station]=arena.petrol
  const [guest]=customers(arena,station),{pump,nx,nz}=guest.refuel
  const from=guest.p.clone().add(vec(-nx*8,0,-nz*8))
  clear(arena,from,guest)
  assert.ok(Math.abs(pump.p.x-guest.p.x)<1&&pump.p.distanceTo(guest.p)<3.2)
  atTheWheel(world,'car',{x:from.x,z:from.z,yaw:Math.atan2(-nx,-nz),speed:9})
  world.run(3,'KeyW',()=>!pump.active)
  assert.ok(pump.active&&station.jets.length===1&&towards(guest)>.5,'the pump stands')
  assert.ok(station.unpaid===false,'it is not the player who did it')
})

test('a customer that is driven off leaves the pump alone, and the station costs nothing again',t=>{
  const world=town(t),{arena,player}=world,[station]=arena.petrol
  const guest=customers(arena,station)[1]
  clear(arena,guest.p,guest)
  stand(player,guest)
  assert.ok(board(arena,player)&&player.craft.obj===guest)
  assert.ok(arena.leaks.has(station),'nobody watches the car')
  const from=guest.p.clone()
  world.run(4,'KeyW',()=>guest.p.distanceTo(from)<6)
  assert.ok(guest.p.distanceTo(from)>=6,'the car is stuck')
  world.run(.1)
  assert.ok(!station.jets.length&&station.alive&&!pumps(station).some(o=>o.active))
  assert.equal(arena.leaks.size,0)
})

test('a tank goes over the pumps without slowing down much, and lives through the explosion',t=>{
  const run=tankRun(t),{arena,tank,player}=run,[station]=arena.petrol,{pump,out,yaw}=open(arena,station)
  const start=pump.p.clone().addScaledVector(out,13)
  clear(arena,start)
  tank.p.set(start.x,tank.s.y*.5+.35,start.z)
  tank.q.copy(rot(0,yaw))
  tank.body.setTranslation(tank.p,true)
  tank.body.setRotation(tank.q,true)
  arena.physics.sync()
  run.beside()
  run.face(yaw)
  assert.ok(board(arena,player))
  run.keys.add('KeyW')
  let slowest=Infinity
  run.step(4,()=>{if(station.jets.length)slowest=Math.min(slowest,player.craft.speed)})
  assert.ok(pump.active,'the pump stands')
  assert.ok(slowest>4,`down to ${slowest.toFixed(1)} m/s`)
  run.step(6)
  assert.ok(!station.alive&&player.craft?.obj===tank&&player.craft.hp>player.craft.maxHp*.5)
})

test('nobody gives up a car beside another empty one, so that sirens can weave past',()=>{
  const sedan=(z,sign,extra)=>({p:vec(-1.82*sign,.845,z),q:rot(0,sign>0?Math.PI:0),s:vec(2,1.62,4.56),axis:0,sign,street:SIDE,
    serial:1,speed:10,velocity:0,accel:0,impactStopUntil:0,obstacle:Infinity,kind:'car',vehicle:true,bodyParts:[],...extra})
  const tries=(gap,sign,units=[])=>{
    const car=sedan(28,1),empty=sedan(28+gap,sign,{abandoned:true}),grid=new TrafficGrid()
    grid.update([],null,[],[],[car,empty],null)
    let asked=0
    // `crowd` is only looked at by a driver who has made up the mind to go.
    const arena={time:100,cars:[car,empty],trafficGrid:grid,response:{units},emit(){},get crowd(){asked++}}
    const alarm=arena.alarm=new DriverAlarm(arena)
    assert.equal(alarm.leave(car,alarm.unsettle(car,0,60)),false)
    return asked
  }
  assert.equal(tries(5,-1),0,'both lanes are shut')
  assert.ok(tries(40,-1)>0&&tries(8,1)>0,'nobody leaves at all')
  const engine=(x,stopped)=>[{p:vec(x,1.6,34),stopped}]
  assert.equal(tries(40,-1,engine(0,true)),0,'a crew at work holds the middle of the street')
  assert.ok(tries(40,-1,engine(0,false))>0&&tries(40,-1,engine(56,true))>0,'it drives on, or works in the next street')
})
