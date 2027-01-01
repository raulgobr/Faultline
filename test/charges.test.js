import {test} from 'node:test'
import assert from 'node:assert/strict'
import {TOOLS,quat,vec} from '../src/game/common.js'
import {Player} from '../src/game/player.js'
import {LIMIT,SLOT} from '../src/game/charges.js'
import {normalOf} from '../src/game/charges-hold.js'
import {breakTile} from '../src/game/structure.js'
import {demolition,dt,inner,lay} from './helpers/charges.js'

const flat=(c,n)=>normalOf(c,vec()).dot(n)>.999
const blows=heard=>heard.filter(a=>a.kind==='chargeBlow')

test('the charges are the tenth tool, on key 0',()=>{
  const run=demolition(),player=new Player()
  assert.equal(TOOLS.length,10)
  assert.equal(TOOLS[SLOT].name,'Demolition charges')
  player.action('Digit0',run.arena,{},{play(){}})
  assert.equal(player.weapon,SLOT)
  assert.equal(run.charges.limit,LIMIT)
  run.arena.dispose()
})

test('a charge sits flat on a column inside a building and on one outside',()=>{
  const run=demolition(),b=run.arena.city.towers[0]
  const [a]=lay(run,b,[[1,1]])
  assert.ok(a.hold.house===b&&a.hold.tile===b.rows[0].tiles[b.nz+1])
  assert.ok(Math.abs(normalOf(a,vec()).y)<.01)
  assert.ok(a.p.distanceTo(a.hold.tile.p)<2)
  const [c]=lay(run,b,[[0,0]])
  assert.ok(c.hold.house===b&&c.hold.tile===b.rows[0].tiles[0])
  assert.equal(run.heard.filter(a=>a.kind==='chargeSet').length,2)
  run.arena.dispose()
})

test('it holds on to the street, a car, a ship and a bridge',()=>{
  const run=demolition(),{arena,click,charges,live}=run,street=vec(0,0,30)
  const g=click(vec(0,1.67,33),street)
  assert.ok(g.hold.obj.kind==='ground'&&flat(g,vec(0,1,0)))
  assert.ok(Math.abs(g.p.y-(arena.streetHeight(g.p)))<.35)
  const deck=arena.bridges[0].units.find(u=>u.role==='deck'),on=deck.p.clone().setY(deck.p.y+.7)
  const d=click(on.clone().add(vec(0,1.9,0)),on)
  assert.equal(d.hold.obj.kind,'bridge')
  const boat=arena.boats.find(b=>b.make.size[0]>20),top=boat.p.clone().setY(boat.p.y+30)
  const from=arena.physics.ray(top,vec(0,-1,0),60).p
  const s=click(from.clone().add(vec(0,1.8,.1)),from)
  assert.ok(s.hold.obj===boat)
  const car=arena.cars.find(a=>a.speed>3&&!a.active),roof=car.p.clone()
  const c=click(roof.clone().add(vec(0,2.6,0)),roof)
  assert.ok(c.hold.obj===car)
  // All of them go where the thing goes.
  const local=x=>x.p.clone().sub(x.hold.obj.p).applyQuaternion(x.hold.obj.q.clone().invert())
  const was=local(c),start=car.p.clone()
  live(90)
  assert.ok(charges.list.includes(c)&&car.p.distanceTo(start)>.5,'the car has driven on')
  assert.ok(local(c).distanceTo(was)<1e-3)
  assert.ok(charges.list.length===4)
  run.arena.dispose()
})

test('out of reach it is thrown, sticks within 25 metres, and is lost in the river',()=>{
  const run=demolition(),{arena,player,charges,live}=run
  player.eye.set(0,1.67,33)
  player.dir.set(1,.12,0).normalize()
  live(1,null,true)
  const c=charges.list[0]
  assert.ok(!c.hold,'it flies')
  live(150)
  assert.ok(c.hold)
  const far=Math.hypot(c.p.x,c.p.z-33)
  assert.ok(far>9&&far<26,`${far.toFixed(1)} m`)
  assert.ok(charges.placedAt<charges.thrownAt,'the hand presses nothing on when it lands')
  // From the edge of the quay out over the water.
  player.eye.set(0,1.67,292)
  while(arena.physics.ray(player.eye,vec(0,-1,0),3))player.eye.z+=1
  player.eye.z+=2
  player.dir.set(0,.1,1).normalize()
  live(1,null,true)
  assert.equal(charges.list.length,2)
  live(240)
  assert.equal(charges.list.length,1)
  run.arena.dispose()
})

test('a click on a charge takes it back and the others move up',()=>{
  const run=demolition(),{charges,click,heard}=run
  const eye=vec(0,1.67,33),spots=[vec(-1.6,0,31),vec(0,0,31),vec(1.6,0,31)]
  const [a,b,c]=spots.map(at=>click(eye,at))
  assert.equal(charges.list.length,3)
  click(eye,b.p)
  assert.ok(charges.list.length===2&&charges.list[0]===a&&charges.list[1]===c)
  assert.match(charges.hud().title,/2\/6/)
  assert.deepEqual(heard.filter(a=>a.kind==='chargeSet').map(a=>a.size),[1,1,1,.5],'missions tell by the size that one is back')
  run.arena.dispose()
})

test('six can be out at once, or as many as the upgrades allow',()=>{
  const run=demolition(),{charges,click}=run,eye=vec(0,1.67,33)
  for(let i=0;i<9;i++)click(eye,vec(-2+.5*i,0,31))
  assert.equal(charges.list.length,6)
  assert.match(charges.hud().text,/All are out/)
  run.arena.perks={charges:8}
  for(let i=0;i<9;i++)click(eye,vec(-2+.5*i,0,30))
  assert.equal(charges.list.length,8)
  run.arena.dispose()
})

test('on one level they go off in the order they were placed, a third of a second apart',()=>{
  const run=demolition(),{arena,charges,click,live,heard}=run,eye=vec(0,1.67,33)
  assert.equal(charges.trigger(),false,'nothing is out yet')
  const order=[vec(1.6,0,31),vec(-1.6,0,31),vec(0,0,30)].map(at=>click(eye,at).p.clone())
  const pressed=arena.time
  assert.equal(charges.trigger(),true)
  live(80)
  const went=blows(heard)
  assert.equal(went.length,3)
  went.forEach((a,i)=>{
    assert.ok(a.p.distanceTo(order[i])<.05,`charge ${i+1}`)
    assert.ok(Math.abs(a.at-pressed-.35*(i+1))<.03,`${i}: ${(a.at-pressed).toFixed(3)}`)
    const beep=heard.filter(b=>b.kind==='chargeBeep')[i]
    assert.ok(beep.at<a.at&&a.at-beep.at<.4&&beep.p.distanceTo(a.p)<.05)
  })
  assert.ok(!charges.run&&!charges.list.length)
  assert.equal(charges.action('KeyT',run.player,{}),false)
  run.arena.dispose()
})

test('whoever holds the button sets off all of them at once',()=>{
  const run=demolition(),{charges,click,live,heard}=run,eye=vec(0,1.67,33)
  for(const x of [1.6,0,-1.6])click(eye,vec(x,0,31))
  charges.trigger()
  live(40,()=>{charges.trigger(true)})
  const went=blows(heard)
  assert.equal(went.length,3)
  assert.ok(went[2].at-went[0].at<.05)
  run.arena.dispose()
})

test('a round or a blast close by sets a charge off, one far away does not',()=>{
  const run=demolition(),{arena,charges,click,live,heard}=run,eye=vec(0,1.67,33)
  const a=click(eye,vec(-1.6,0,31)),b=click(eye,vec(1.6,0,31)),near=a.p.clone().add(vec(.2,.1,0))
  arena.emit('spark',a.p.clone().add(vec(1.2,0,0)),.32)
  live(4)
  assert.equal(blows(heard).length,0)
  arena.emit('spark',near,.32)
  live(4)
  assert.ok(blows(heard).length===1&&charges.list.length===1&&charges.list[0]===b)
  arena.emit('blast',b.p.clone().add(vec(2,0,1)),6)
  live(8)
  assert.equal(blows(heard).length,2)
  run.arena.dispose()
})

test('from a vehicle the tool rests, and the remote still works',()=>{
  const run=demolition(),{player,charges,click,live,heard}=run,eye=vec(0,1.67,33)
  click(eye,vec(0,0,31))
  player.craft={kind:'tank'}
  charges.use(eye,vec(0,-1,-.3).normalize())
  assert.equal(charges.list.length,1)
  charges.action('KeyY',player,{})
  live(30)
  assert.equal(blows(heard).length,1)
  run.arena.dispose()
})

test('a charge blows up the car it sits on',()=>{
  const run=demolition(),{arena,click,charges,live}=run
  const car=arena.cars.find(a=>a.speed>3&&!a.active),roof=car.p.clone()
  click(roof.clone().add(vec(0,2.6,0)),roof)
  charges.fire()
  live(60)
  assert.ok(car.wrecked)
  run.arena.dispose()
})

test('one that drops with its bay and holds again counts as one charge',()=>{
  const run=demolition(),{arena,live,heard}=run,b=arena.city.towers[0],row=b.rows[2]
  const wall=row.tiles.find(t=>t.wall&&t.strength===1),x=wall.p.x-b.x,z=wall.p.z-b.z
  const out=Math.abs(x)/b.w>Math.abs(z)/b.d?vec(Math.sign(x)):vec(0,0,Math.sign(z))
  const hit=arena.physics.ray(wall.p.clone().addScaledVector(out,6),out.clone().negate(),12)
  const c=run.click(hit.p.clone().addScaledVector(out,3),hit.p),y=c.p.y
  assert.ok(c.hold?.tile&&c.hold.row===row)
  breakTile(row,c.hold.tile)
  arena.wound(b,[c.hold.tile],c.p.clone(),'cut')
  live(150)
  assert.ok(c.hold&&c.p.y<y-3,`it lies at ${c.p.y.toFixed(1)} m`)
  assert.equal(heard.filter(a=>a.kind==='chargeSet').length,1)
  run.arena.dispose()
})

test('a charge drops when the bay under it breaks, and goes with a falling block',()=>{
  const run=demolition(),{arena,live}=run,b=arena.city.towers[0],high=11
  const wall=b.rows[high].tiles.find(t=>t.wall&&t.strength===1),side=vec(Math.sign(Math.round(wall.p.x-b.x)),0,0)
  assert.ok(wall)
  const out=Math.abs(wall.p.x-b.x)>b.w/2-3?side:vec(0,0,Math.sign(wall.p.z-b.z))
  const hit=arena.physics.ray(wall.p.clone().addScaledVector(out,6),out.clone().negate(),12)
  const c=run.click(hit.p.clone().addScaledVector(out,3),hit.p)
  assert.ok(c.hold?.house===b&&c.hold.row===b.rows[high])
  const y=c.p.y
  // Cut the ground floor. The block above carries the charge along.
  const {west}=inner(b)
  for(const [i,j] of [...west,[0,0]]){
    const row=b.rows[0],tile=row.tiles[i*b.nz+j]
    arena.cut({obj:b,row,tile,p:tile.p.clone(),normal:vec(1,0,0)},vec(-1,0,0))
  }
  b.rows[0].load=b.rows[0].capacity*.4
  arena.wound(b,[b.rows[0].tiles.find(t=>t.alive&&t.strength<1)],b.rows[0].tiles[0].p.clone(),'cut')
  let rode=0
  live(260,()=>{if(c.hold?.block){
    rode++
    const s=c.hold.block,at=c.hold.p.clone().sub(s.center).applyQuaternion(s.q).add(s.p)
    assert.ok(at.distanceTo(c.p)<1e-6)
  }})
  assert.ok(rode>20,`${rode} steps on the block`)
  assert.ok(c.p.y<y-4)
  run.arena.dispose()
})
