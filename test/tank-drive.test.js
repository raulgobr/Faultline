import {test} from 'node:test'
import assert from 'node:assert/strict'
import {place,tankRun} from './helpers/tank.js'
import {vec} from '../src/game/common.js'
import {heap} from '../src/game/ruins.js'
import {floorPlan} from '../src/game/floor-plan.js'
import {intact} from '../src/game/indoor-damage.js'

const pace=u=>Math.hypot(u.v.x,u.v.z)
const heading=q=>Math.atan2(2*q.y*q.w,1-2*q.y*q.y)
const tower=(arena,x,z)=>arena.city.towers.find(b=>b.x===x&&b.z===z)
// Bays of the ground floor along the front that faces +z, from the left.
const front=b=>b.rows[0].tiles.filter(tile=>tile.j===b.nz-1)
const bayX=(b,i)=>b.x+(i-(b.nx-1)/2)*b.dx

test('eleven metres a second on the road, more at full power, and a turn on the spot',t=>{
  const run=tankRun(t,{x:0,z:180}),{tank,keys}=run
  run.start()
  keys.add('KeyW')
  run.step(4)
  const cruise=pace(tank)
  assert.ok(cruise>9.5&&cruise<12,`${cruise} m/s`)
  keys.add('ShiftLeft')
  run.step(3)
  assert.ok(pace(tank)>13&&pace(tank)<16,`${pace(tank)} m/s`)
  keys.clear()
  run.step(3)
  assert.ok(pace(tank)<.3,'the brakes hold: '+pace(tank))
  const from=tank.p.clone(),yaw=heading(tank.q)
  keys.add('KeyA')
  run.step(2)
  const turned=heading(tank.q)-yaw
  assert.ok(turned>.8&&turned<2,`${turned} rad in two seconds`)
  assert.ok(tank.p.distanceTo(from)<.8,'it stays where it is')
})

test('a car goes flat under the tracks and hardly slows the tank',t=>{
  const run=tankRun(t,{x:0,z:120,traffic:true}),{arena,tank,keys}=run
  const car=arena.cars.find(c=>c.kind==='car'&&!c.active)
  for(const c of [...arena.cars])if(c!==car&&c.p.distanceTo(tank.p)<200)arena.remove(c)
  car.p.set(.3,car.s.y*.5+.01,100)
  car.q.set(0,Math.SQRT1_2,0,Math.SQRT1_2)
  car.velocity=car.speed=0
  car.turn=null
  arena.physics.guides.stale=true
  const height=car.s.y
  run.start()
  keys.add('KeyW')
  let slowest=Infinity,highest=0
  run.step(4.3,()=>{if(tank.p.z<108)slowest=Math.min(slowest,pace(tank));highest=Math.max(highest,tank.p.y)})
  assert.ok(tank.p.z<92,'it is past the car')
  assert.ok(car.s.y<height*.45&&car.wrecked,`${car.s.y} of ${height} m`)
  assert.ok(slowest>5.5,`never below ${slowest} m/s`)
  assert.ok(highest<tank.s.y*.5+.75)
  assert.equal(run.seen('blast').length,0,'nothing is left in it to blow up')
})

test('lamps, trees and signs fall, in front of the bow and beside a tank that turns',t=>{
  const run=tankRun(t,{x:0,z:120}),{arena,tank,keys}=run
  const stand=(kind,x,z)=>{
    const o=arena.city.props.find(o=>o.kind===kind&&!o.active&&o.collider&&o.p.distanceTo(tank.p)>60)
    const {y}=o.p
    arena.physics.remove(o)
    o.p.set(x,y,z)
    arena.physics.mount(o)
    return o
  }
  const ahead=['lamp','sign','tree'].map((kind,i)=>stand(kind,(i-1)*1.2,104-i*5))
  run.start()
  keys.add('KeyW')
  run.step(4)
  assert.ok(ahead.every(o=>o.active&&o.hit),ahead.map(o=>o.kind+!!o.hit).join())
  assert.ok(pace(tank)>8,`${pace(tank)} m/s behind them`)
  keys.clear()
  run.step(2)
  const beside=stand('sign',tank.p.x+2.35,tank.p.z-2.6)
  keys.add('KeyD')
  run.step(1.6)
  assert.ok(beside.active&&beside.hit)
})

test('a shop front gives way at once, the corner of a house stops the tank',t=>{
  const run=tankRun(t,{x:0,z:180}),{arena,tank,keys,player}=run
  const b=tower(arena,-28,84),[,,middle]=front(b),corner=front(b)[0]
  run.start()
  place(run,bayX(b,2),b.z+b.d*.5+8,0)
  keys.add('KeyW')
  run.step(2.8)
  assert.ok(!middle.alive)
  assert.ok(tank.p.z<b.z+b.d*.5&&pace(tank)>3,`${pace(tank)} m/s behind the wall`)
  assert.ok(player.craft.hp>940,'glass and a thin pier cost next to nothing')
  // Straight at the pier.
  place(run,b.x-b.w*.5+1,b.z+b.d*.5+9,0)
  const {hp}=player.craft
  run.step(4)
  assert.ok(corner.alive&&tank.p.z>b.z+b.d*.5+2.5,'it stands outside')
  assert.ok(player.craft.hp<hp-5&&player.craft.hp>hp-80,`the blow costs ${hp-player.craft.hp}`)
  assert.ok(run.seen('impact').some(e=>e.obj===tank&&e.size>2),'and is heard')
})

test('partitions and desks are swept aside, and the stairwell holds',t=>{
  const run=tankRun(t,{x:0,z:180}),{arena,tank,keys,player}=run
  const b=tower(arena,84,-84)
  run.start()
  place(run,81.57,b.z+b.d*.5+13,0)
  keys.add('KeyW')
  let least=Infinity,rooms=null,before=0,inside=0
  const front=b.z+b.d*.5,back=b.z-b.d*.5
  run.step(8,()=>{
    if(tank.p.z<back-4)keys.clear()
    else if(player.craft&&tank.p.z<front&&tank.p.z>back){
      least=Math.min(least,pace(tank))
      inside+=1/60
    }
    const s=[...arena.indoors.storeys].find(s=>s.b===b&&s.f===0)
    if(s?.goods&&!rooms){rooms=s;before=s.shell.length+s.goods.length}
  })
  assert.ok(rooms,'the tower opened before the bow was in it')
  assert.ok(tank.p.z<back-4,'straight through, and out on the other side: '+tank.p.z)
  assert.ok(inside>2.4&&inside<3.9,`${inside} s for ${front-back} m of rooms`)
  assert.ok(least>4&&least<9.5,`the slowest was ${least} m/s`)
  assert.ok(rooms.shell.length+rooms.goods.length<before-20,'a trail through the rooms')
  assert.ok(run.seen('impact').filter(e=>e.obj===b).length>2)
  // The stairwell is concrete.
  const c=tower(arena,-28,140),{length}=c.rows
  place(run,c.x,c.z+c.d*.5+9,0)
  keys.add('KeyW')
  run.step(6)
  assert.ok(c.rows.length===length&&c.well,'it still stands')
  assert.ok(tank.p.z-tank.s.z*.5>c.z&&pace(tank)<.5,'the tank does not get past the stairs')
})

test('a tower opens for a tank that heads for its wall, not for one that drives past its door',t=>{
  const run=tankRun(t,{x:0,z:180}),{arena,player,tank,keys}=run,{indoors}=arena
  const b=tower(arena,-28,84),{door}=floorPlan(b),{x,z}=door.dir
  const beside=vec(door.p.x+x*7,1.7,door.p.z+z*7)
  run.start()
  // Along the front, seven metres from the entrance.
  place(run,beside.x-z*24,beside.z-x*24,Math.atan2(-z,-x))
  keys.add('KeyW')
  let most=0,near=99
  run.step(6,()=>{most=Math.max(most,indoors.open.length);near=Math.min(near,player.eye.distanceTo(door.p))})
  assert.ok(near<9,`${near} m to the door`)
  assert.equal(most,0,'nothing was opened')
  // Straight at it, at full speed.
  place(run,door.p.x+x*25,door.p.z+z*25,Math.atan2(x,z))
  tank.body.setLinvel({x:-x*11,y:0,z:-z*11},true)
  let ready=null
  run.step(2.5,()=>{
    if(ready===null&&[...indoors.storeys].some(s=>s.b===b&&s.f===0&&s.goods))ready=tank.p.distanceTo(door.p)-tank.s.z*.5
  })
  assert.ok(ready>10,`furnished when the bow was ${ready} m from the wall`)
})

test('a storey is furnished bit by bit, even around a tank that is already in it',t=>{
  const run=tankRun(t,{x:0,z:180}),{arena,tank,keys}=run,{indoors}=arena,b=tower(arena,-28,-84)
  let portions=0,most=0,rooms=null
  const furnish=indoors.furnish.bind(indoors)
  indoors.furnish=s=>{portions++;furnish(s)}
  run.start()
  // Nothing was open when it came in here, at full speed.
  const x=b.x,from=b.z+b.d*.5-4.5
  place(run,x,from,0)
  tank.body.setLinvel({x:0,y:0,z:-11},true)
  keys.add('KeyW')
  run.step(.7,()=>{
    most=Math.max(most,portions)
    portions=0
    rooms??=[...indoors.storeys].find(s=>s.b===b&&s.f===0&&s.goods)
  })
  assert.ok(rooms)
  assert.equal(most,1,'portions of furniture in one step')
  assert.ok(from-tank.p.z>5,`${from-tank.p.z} m: new walls do not stop it dead`)
  // What is built later does not stand where the hull has been.
  const trail=rooms.shell.concat(rooms.goods).filter(a=>intact(rooms,a)).map(a=>a.solid??a.drawn).filter(({p,s})=>p.y>.4&&p.y<2.4&&s.x<2&&s.z<2&&
    Math.abs(p.x-x)<1.2&&p.z<from+3&&p.z>tank.p.z+3.7)
  assert.equal(trail.length,0,'pieces of furniture in its trail')
})

test('a column inside stops a slow tank and breaks under a fast one',t=>{
  const run=tankRun(t,{x:0,z:180}),{arena,tank,keys,player}=run
  const b=tower(arena,84,-84),column=i=>b.rows[0].tiles.find(tile=>tile.i===i&&tile.j===b.nz-2)
  run.start()
  // The front first, and then a run-up of three metres.
  place(run,bayX(b,1),b.z+b.d*.5+5.5,0)
  keys.add('KeyW')
  run.step(1.4)
  place(run,bayX(b,1),column(1).p.z+tank.s.z*.5+3.4,0)
  run.step(3)
  assert.ok(column(1).strength===2&&column(1).alive,'it stands in front of the bow')
  assert.ok(pace(tank)<.5&&tank.p.z>column(1).p.z+tank.s.z*.5)
  place(run,bayX(b,4),b.z+b.d*.5+20,0)
  const {hp}=player.craft
  let before=0
  run.step(4.5,()=>{if(column(4)?.alive)before=pace(tank)})
  assert.ok(!column(4)?.alive,'broken at '+before)
  assert.ok(before>7&&(player.craft?.hp??0)<hp-15,'that costs more than a wall')
})

test('a heap of rubble across the street is climbed, not a wall',t=>{
  const run=tankRun(t,{x:0,z:150}),{arena,tank,keys}=run
  heap(arena,arena.city.towers[0],'road',vec(0,0,120),14,13,150)
  run.start()
  keys.add('KeyW')
  let top=0
  run.step(11,()=>{top=Math.max(top,tank.p.y)})
  assert.ok(top>tank.s.y*.5+1,`${top} m up`)
  assert.ok(tank.p.z<106,'and down on the other side: '+tank.p.z)
})

test('off the quay the tank sinks and the player comes up alive',t=>{
  const run=tankRun(t,{x:0,z:180}),{arena,player,tank,keys,response}=run
  for(const o of [...arena.city.props])if(Math.abs(o.p.x)<8&&o.p.z>200)arena.remove(o)
  run.start()
  place(run,0,222,Math.PI)
  keys.add('KeyW')
  run.step(9)
  assert.ok(player.craft===null&&tank.submerged)
  assert.ok(response.hp>0&&player.eye.y>.5&&player.eye.distanceTo(tank.p)>2)
})
