import {test} from 'node:test'
import assert from 'node:assert/strict'
import {tankRun} from './helpers/tank.js'
import {vec} from '../src/game/common.js'

const alive=b=>b.rows.reduce((n,row)=>n+row.tiles.filter(tile=>tile.alive).length,0)

test('the turret comes round first, then the shell strikes what the crosshair pointed at',t=>{
  const run=tankRun(t,{x:0,z:100}),{arena,player,keys,events}=run
  const craft=run.start()
  run.step(.6)
  const b=arena.city.towers.filter(b=>b.rows.length>6&&b.x<-20&&b.x>-40&&Math.abs(b.z-84)<4)[0],whole=alive(b)
  run.aimAt(vec(b.x+b.w*.5,14,b.z-4))
  keys.add('Fire')
  run.step(1/60)
  keys.delete('Fire')
  assert.equal(run.seen('tankShot').length,0,'the barrel still points along the hull')
  assert.ok(craft.gun.off>.5)
  run.step(2.6,()=>{if(!run.seen('tankShot').length)run.point=craft.aim.p.clone()})
  assert.equal(run.seen('tankShot').length,1,'one click, one shell')
  assert.ok(craft.aim.obj?.kind==='tower'||alive(b)<whole)
  const burst=events.find(e=>e.name==='explosion'||e.name==='blast')
  assert.ok(burst,'it went off: '+[...new Set(events.map(e=>e.name))])
  assert.ok(burst.p.distanceTo(run.point)<.8,'off by '+burst.p.distanceTo(run.point).toFixed(2))
  assert.ok(whole-alive(b)>=3,'bays broken: '+(whole-alive(b)))
  assert.ok(player.craft.hp===960)
})

test('the main gun needs 2.8 seconds, the machine gun beside it fires in between',t=>{
  const run=tankRun(t,{x:0,z:100}),{keys}=run
  run.start()
  run.face(0,.02)
  run.step(1)
  keys.add('Fire')
  run.step(2.5)
  assert.equal(run.seen('tankShot').length,1)
  run.step(.6)
  assert.equal(run.seen('tankShot').length,2)
  keys.delete('Fire')
  assert.equal(run.seen('rifle').length,0)
  keys.add('Second')
  run.step(1)
  const rounds=run.seen('rifle').length
  assert.ok(rounds>8&&rounds<16,'rounds '+rounds)
  assert.equal(run.seen('tankShot').length,2)
})

test('a shell destroys what it hits: a patrol car at once, a tank after two',t=>{
  const run=tankRun(t,{x:0,z:100}),{response,keys,put}=run
  run.start()
  const patrol=put('patrol',0,60,Math.PI/2)
  response.parked.push(patrol)
  patrol.reviewAt=Infinity
  run.aimAt(patrol.p)
  keys.add('Fire')
  run.step(1.2)
  keys.delete('Fire')
  assert.ok(patrol.wrecked)
  const tank=put('tank',.5,40,Math.PI/2)
  response.parked.push(tank)
  tank.reviewAt=Infinity
  run.step(2)
  run.aimAt(tank.p)
  keys.add('Fire')
  run.step(.8)
  assert.ok(tank.hp<240&&!tank.wrecked,'left '+tank.hp)
  run.step(3)
  assert.ok(tank.wrecked)
})
