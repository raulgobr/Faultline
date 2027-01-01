import test from 'node:test'
import assert from 'node:assert/strict'
import {Arena} from '../src/game/arena.js'
import {Physics} from '../src/game/physics.js'
import {createAirTraffic} from '../src/game/airtraffic.js'
import {createRamp} from '../src/game/ramp.js'
import {Bridge} from '../src/game/ramp-bridge.js'
import {Solid} from '../src/game/ramp-bridge-solid.js'
import {createStructures} from '../src/game/steelwork.js'
import {vec} from '../src/game/common.js'

await Physics.ready()
const DT=1/60
function field(x,z){
  const arena=new Arena('free',()=>{},false,{areas:['airfield','airport','concourse']}),player={eye:vec(x,3,z),dir:vec(0,0,-1)}
  arena.viewer=player.eye
  const traffic=arena.airtraffic=createAirTraffic(arena,player),ramp=arena.ramp=createRamp(arena,player)
  return {arena,player,traffic,ramp,run(seconds){for(let i=0;i<seconds*60;i++){arena.time+=DT;ramp.step(DT)}}}
}

test('the crews go with the player: whoever walks around the pier finds the stands there at work',()=>{
  const {arena,player,ramp,run}=field(610,690)
  run(5)
  const way=[[610,690],[610,900],[905,900],[905,800]]
  for(let i=1;i<way.length;i++)for(let k=1;k<=10;k++){
    const [a,b]=[way[i-1],way[i]]
    player.eye.set(a[0]+(b[0]-a[0])*k/10,3,a[1]+(b[1]-a[1])*k/10)
    run(1)
  }
  run(5)
  const here=[...arena.airtraffic.stands.values()].map(s=>({id:s.stand.id,d:Math.hypot(s.stand.x-player.eye.x,s.stand.z-player.eye.z)})).sort((a,b)=>a.d-b.d)
  for(const {id,d} of here.slice(0,3))assert.ok(ramp.turns.has(id),`nobody works at ${id}, ${d.toFixed(0)} m away`)
  assert.ok(ramp.turns.size<=6)
  ramp.dispose()
  arena.dispose()
})

test('another type of plane brings its own vehicles, and the old ones leave the world',()=>{
  const {arena,player,ramp,traffic,run}=field(446,800)
  run(3)
  const turn=[...ramp.turns.values()].find(t=>t.stand.pier&&t.tug&&t.train)
  assert.ok(turn,'no stand with a tug and a train')
  const before=[turn.tug,turn.train.lead,...turn.train.carts].map(u=>u.car)
  turn.equip(turn.type==='wide'?'narrow':'wide')
  run(1)
  for(const car of before)assert.ok(!car.body&&!arena.cars.includes(car),`an old ${car.kind} stands inside the new one`)
  assert.equal(ramp.fleet.units.filter(u=>u.kind==='pushback'&&u.stand===turn.stand).length,1)
  // While somebody is on the way nobody is exchanged.
  turn.tug.state='coming'
  assert.ok(!turn.parked)
  ramp.dispose()
  arena.dispose()
})

test('a bridge has a body, stops what hits it, and comes down with its pier or after a hard blow',()=>{
  const {arena,ramp,run}=field(470,800)
  arena.structures=createStructures(arena)
  run(2)
  const docked=[...ramp.bridges.values()].filter(b=>b.solid.body&&b.reach===1)
  assert.ok(docked.length>=2,docked.length+' bridges with a body at a plane')
  const [a,b]=docked,root=a.solid.body.p
  // From the side at the height of a passenger: the wall of the tunnel.
  const mid=vec(a.tip.x,root.y+1.2,a.tip.z).add(root).multiplyScalar(.5).setY(root.y+.9),side=vec(a.tip.z-root.z,0,root.x-a.tip.x).normalize()
  const hit=arena.physics.ray(mid.clone().addScaledVector(side,9),side.clone().negate(),9)
  assert.ok(hit&&hit.obj===a.solid.body,'a shot goes through the tunnel')
  // Whoever stands in it keeps his floor, and a charge can be stuck on it.
  const own=new Bridge(a.stand),inside=vec((root.x+a.tip.x)/2,root.y+.9,(root.z+a.tip.z)/2)
  own.solid=new Solid(own,arena)
  own.jump(1)
  const wait=(seconds,eye)=>{for(let i=0;i<seconds*60;i++){if(i%30===0)own.solid.watch(eye);own.step(DT)}}
  wait(1,inside)
  assert.equal(own.solid.body.rail.rakes.length,0)
  own.withdraw()
  wait(2,inside)
  assert.ok(own.solid.body&&own.reach===1,'the floor goes away under the feet of the player')
  wait(2,inside.clone().setY(2))
  assert.ok(!own.solid.body&&own.reach<1,'it waits for nobody')
  const rubble=()=>arena.objects.filter(o=>o.kind==='rubble'&&o.ride).length,none=rubble()
  // A car that drives into the bogie does not do it, and one rocket not either.
  arena.kick(a.solid.body,vec(0,0,1.5*16),root)
  ramp.event('blast',mid.clone().addScaledVector(side,1),9.65)
  run(.6)
  assert.ok(!a.broken&&a.solid.health<80,'one rocket: '+a.solid.health.toFixed(0))
  // Nobody hears of a blast at the far end of the pier.
  const other=b.solid.health
  ramp.event('blast',mid.clone().addScaledVector(side,1),9.65)
  assert.ok(b.solid.health===other||Math.hypot(b.tip.x-a.tip.x,b.tip.z-a.tip.z)<30)
  run(.1)
  assert.ok(a.broken&&!a.solid.body&&![...ramp.bridges.values()].includes(a),'it hangs in the air after a hard blow')
  assert.equal(rubble()-none,5)
  assert.ok(b.solid.deck?.standing,'it does not know its pier')
  b.solid.deck.standing=false
  run(.6)
  assert.ok(b.broken,'it hangs at a pier that is gone')
  assert.ok([...ramp.turns.values()].every(t=>t.bridge!==a&&t.bridge!==b))
  run(3)
  ramp.dispose()
  arena.dispose()
})
