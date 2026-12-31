import test from 'node:test'
import assert from 'node:assert/strict'
import {stepSize as dt} from '../src/game/physics.js'
import {WATER,onLand} from '../src/game/world.js'
import {STREET,flat,town} from './helpers/flood-town.js'

test('a boat sails up a street while it is flooded, houses stop it, and it strands',t=>{
  const {arena,flood,comeTo,drain,run}=town(t,{eye:[STREET,40,150]})
  run(dt)
  const boat=arena.boats.find(b=>b.craft==='motorboat')
  assert.ok(boat,'there is a motor boat in the harbour')
  comeTo(STREET,150,-1)
  run(9)
  assert.ok(flood.levelAt(STREET,150)>.9)
  // Taken from its berth to the middle of the street, bow to the north.
  if(!boat.free)flood.boats.breaksLoose=()=>true
  run(dt*3)
  assert.ok(boat.free,'its ropes are broken')
  Object.assign(boat,{yaw:Math.PI/2,inland:true})
  boat.p.x=STREET
  boat.p.z=150
  boat.v.set(0,0,-9)
  run(2.5)
  assert.ok(boat.p.z<140,`it has moved up the street to ${boat.p.z.toFixed(0)}`)
  assert.ok(onLand(boat.p.x,boat.p.z),'it is over land')
  assert.ok(boat.p.y>.4,`it lies on the flood at ${boat.p.y.toFixed(2)} m`)
  assert.ok(arena.city.towers.every(b=>!b.rows.length||Math.abs(boat.p.x-b.x)>b.w*.5-.2||Math.abs(boat.p.z-b.z)>b.d*.5-.2),'not in a house')
  drain()
  assert.ok(!flood.active&&boat.aground,'the water has gone and left it')
  const place=boat.p.clone()
  boat.v.set(6,0,0)
  run(.5)
  assert.ok(flat(place,boat.p)<.4,'it does not drive on dry land')
  assert.ok(boat.p.y>0&&boat.p.y<1.6,`its keel is on the street, ${boat.p.y.toFixed(2)} m`)
})

test('boats that stay in the harbour rise with the sea and come down again',t=>{
  const {arena,flood,comeTo,drain,run}=town(t)
  run(dt)
  const ferry=arena.boats[0],level=ferry.p.y
  comeTo(STREET,30,6)
  run(4)
  assert.ok(ferry.p.y>level+2,`${(ferry.p.y-level).toFixed(1)} m higher`)
  flood.stop()
  run(dt*2)
  assert.ok(Math.abs(ferry.p.y-WATER)<.4,'back on its old level')
})

test('the player on foot is carried along at the surface and not hurt',t=>{
  const {arena,player,flood,comeTo,drain,run}=town(t)
  const from=player.eye.clone(),input={held:()=>false,consumeFire:()=>false,stickX:0,stickY:0},hp=player.hp
  comeTo(STREET,30,-.2)
  let deep=0
  for(let i=0;i<5/dt;i++){
    player.move(dt,input,arena)
    arena.step(dt,{origin:player.eye,dir:player.dir})
    if(flood.time-flood.field.arrival(player.eye.x,player.eye.z)>1.2)deep=Math.max(deep,flood.levelAt(player.eye.x,player.eye.z)-player.eye.y)
  }
  assert.ok(from.z-player.eye.z>12,`carried ${(from.z-player.eye.z).toFixed(1)} m up the street`)
  assert.ok(deep<.35,`the eye stays above the surface, at most ${deep.toFixed(2)} m below`)
  assert.equal(player.hp,hp)
})

test('people swim, climb into the houses, and nobody drowns',t=>{
  const {arena,flood,comeTo,drain,run}=town(t,{people:true})
  run(1)
  const {crowd}=arena,near=crowd.people.filter(a=>flat(a.p,arena.viewer)<80&&!a.indoor)
  assert.ok(near.length>8,`${near.length} people around`)
  // A car that the wave throws at a wall may blow up beside them. Whoever dies of
  // that has not drowned.
  const {blast}=arena,blown=new Set()
  arena.blast=(...rest)=>{
    const living=near.filter(a=>!a.dead)
    blast.apply(arena,rest)
    for(const a of living)if(a.dead)blown.add(a)
  }
  const drowned=()=>near.filter(a=>a.dead&&!blown.has(a)).length
  comeTo(STREET,60,-.5)
  let most=0,high=0
  const swimmers=flood.parts.find(p=>p.list)
  run(16,()=>{
    most=Math.max(most,swimmers.list.length)
    for(const {a,up} of swimmers.list)if(!up)high=Math.max(high,a.p.y)
  })
  assert.ok(most>4,`${most} swam at the same time`)
  assert.ok(high>1.5,'on top of the water')
  assert.equal(drowned(),0)
  assert.ok(near.some(a=>!crowd.people.includes(a)),'some are inside by now')
  drain()
  assert.equal(swimmers.list.length,0)
  assert.equal(drowned(),0,'and nobody dies when they land')
})
