import test from 'node:test'
import assert from 'node:assert/strict'
import {vec} from '../src/game/common.js'
import {stepSize as dt} from '../src/game/physics.js'
import {onLand} from '../src/game/world.js'
import {sidesAt} from '../src/game/pilot-air-tools.js'
import {boatsAt} from '../src/game/boats.js'
import {strikeBoat} from '../src/game/boat-damage.js'
import {CUTTER,FERRY,FREIGHTER,LAUNCH,MOTORBOAT,harbour,moveTo,outline,speedOf} from './helpers/harbour.js'

test('the quay stops a boat, and it pays for the blow',t=>{
  const {arena,run,board,player,cues}=harbour(t),boat=board(MOTORBOAT)
  moveTo(boat,-20,280,Math.PI/2)
  let dry=0
  run(6,'W ShiftLeft',()=>{if(outline(boat).some(([x,z])=>onLand(x,z,-1.4)))dry++})
  assert.equal(dry,0)
  assert.ok(speedOf(boat)<3)
  assert.ok(player.craft.hp<player.craft.maxHp*.85&&player.craft.hp>0,'hp '+player.craft.hp)
  assert.ok(cues.some(c=>c.kind==='crumple'))
})

test('the harbour ends softly and turns a boat back',t=>{
  // The sea goes on beside the airport. The old place has a shore now.
  const {run,board}=harbour(t),boat=board(MOTORBOAT),{left}=sidesAt(vec(-1100,0,700))
  moveTo(boat,left+22,700,Math.PI)
  let least=0
  run(14,'W ShiftLeft',()=>{least=Math.min(least,boat.p.x)})
  assert.ok(least>left-1,'got to '+least)
  assert.ok(Math.cos(boat.yaw)>-.3,'still heading out')
})

test('a freighter at speed brings a bridge down and carries on',t=>{
  const {arena,run,board,player}=harbour(t),ship=board(FREIGHTER)
  const bridge=arena.bridges.find(b=>b.origin.x>200),whole=bridge.units.filter(u=>u.standing).length
  // The east bridge crosses the water at z -56 between its piers.
  moveTo(ship,350,20,Math.PI/2,8)
  run(9,'W ShiftLeft')
  const standing=bridge.units.filter(u=>u.standing).length
  assert.ok(standing<whole-1,`${whole} members, ${standing} left`)
  assert.ok(player.craft?.obj===ship,'the ship survives it')
  assert.ok(player.craft.hp<player.craft.maxHp*.97)
  assert.ok(ship.p.z<0,'and is still moving on, '+ship.p.z)
})

test('a motor boat does not bring a bridge down, the bridge stops it',t=>{
  const {arena,run,board,player}=harbour(t),boat=board(MOTORBOAT)
  const bridge=arena.bridges.find(b=>b.origin.x>200),whole=bridge.units.filter(u=>u.standing).length
  const footing=bridge.units.find(u=>u.role!=='deck'&&u.p.y<0&&u.s.x>8)??bridge.units.find(u=>u.role==='pier')
  moveTo(boat,footing.p.x,footing.p.z+34,Math.PI/2,12)
  run(4,'W ShiftLeft')
  assert.ok(bridge.units.filter(u=>u.standing).length>=whole-1)
  assert.ok(!player.craft||player.craft.hp<player.craft.maxHp)
  assert.ok(boat.p.z>footing.p.z,'went through the footing')
})

test('ramming hurts both, the lighter one more',t=>{
  const {arena,run,board,player}=harbour(t),ship=board(CUTTER),other=arena.boats[LAUNCH]
  const ahead=vec().copy(other.v).normalize(),from=other.p.clone().addScaledVector(vec(-ahead.z,0,ahead.x),46)
  const to=other.p.clone().addScaledVector(other.v,3.4)
  moveTo(ship,from.x,from.z,Math.atan2(-(to.z-from.z),to.x-from.x),13)
  run(6,'W ShiftLeft',()=>other.hp===other.maxHp)
  run(.5)
  const lost=b=>1-Math.max(0,b.hp)/b.maxHp
  assert.ok(lost(other)>.4,'launch lost '+lost(other))
  assert.ok(lost(ship)>.01&&lost(ship)<lost(other)*.6,'cutter lost '+lost(ship))
  assert.ok(player.craft?.obj===ship)
})

test('a boat on its course waits for a ship that lies in its way',t=>{
  const {arena,run,board,player}=harbour(t),ship=board(FREIGHTER),ferry=arena.boats[FERRY]
  const ahead=boatsAt(arena.time+16)
  moveTo(ship,ahead[0],ahead[1],Math.PI/2)
  ship.v.set(0,0,0)
  run(22)
  assert.ok(ferry.way<.1,'way '+ferry.way)
  assert.ok(ferry.hp===ferry.maxHp&&ship.hp===ship.maxHp)
  // It goes on once the way is free.
  moveTo(ship,-380,150,0)
  run(8)
  assert.ok(ferry.way>.5)
  assert.ok(player.craft)
})

test('whoever steers a sinking boat gets out above the water',t=>{
  const {arena,run,board,player}=harbour(t),boat=board(CUTTER)
  moveTo(boat,-60,290,0)
  run(3,'W')
  const points=arena.score.total
  strikeBoat(arena,boat,boat.p.clone().setY(-2),vec(0,0,1),boat.maxHp*2,8,true)
  run(dt)
  assert.ok(!player.craft&&!arena.physics.driven)
  assert.ok(player.flying&&player.eye.y>2,'at '+player.eye.y)
  assert.ok(player.arrival>1,'protected for a moment')
  assert.equal(arena.score.total,points)
  run(30)
  assert.ok(boat.gone&&!boat.fittings)
})

test('fire of the city forces wears the ship down and throws the player out at the end',t=>{
  const {arena,run,board,player}=harbour(t),boat=board(MOTORBOAT)
  moveTo(boat,-60,290,0)
  run(1)
  const {craft}=player
  craft.hp-=craft.maxHp*.5
  assert.ok(Math.abs(boat.hp/boat.maxHp-.5)<.01,'one strength, whoever takes it')
  craft.hp=0
  run(dt)
  assert.ok(!player.craft)
})
