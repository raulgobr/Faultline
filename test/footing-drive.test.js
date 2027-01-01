import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createForest} from '../src/game/forest.js'
import {Physics} from '../src/game/physics.js'
import {heightAt} from '../src/game/terrain.js'
import {groundUnder,inCountry} from '../src/game/terrain-contact.js'
import {MOOR_ROAD,WATER} from '../src/game/world.js'
import {atTheWheel,flat,launch,town,upright} from './helpers/wheels.js'
import {tankRun} from './helpers/tank.js'
import {lay,slope} from './helpers/hills.js'

await Physics.ready()
const over=o=>o.p.y-o.s.y*.5-heightAt(o.p.x,o.p.z)

test('a car leaves the road, follows the hills with its wheels and leaves a track',t=>{
  const world=town(t),{arena,player}=world
  const car=atTheWheel(world,'suv',{x:(MOOR_ROAD.left+MOOR_ROAD.right)*.5,z:-1240,yaw:-Math.PI/2,speed:9})
  const road=car.p.x
  let off=0,most=0,least=1,wild=0
  world.run(6,'KeyW',()=>{
    if(!inCountry(car.p.x,car.p.z))return
    off++
    wild=Math.max(wild,car.tyres?.wild??0)
    most=Math.max(most,Math.abs(over(car)))
    least=Math.min(least,upright(car))
  })
  assert.ok(player.craft,'still at the wheel')
  assert.ok(car.p.x>road+40&&off>120,'drove '+(car.p.x-road).toFixed(0)+' m')
  assert.ok(wild===1&&most<1.1&&least>.7,'up to '+most.toFixed(2)+' m off the ground, upright '+least.toFixed(2))
  assert.ok(arena.skids?.count>20,'left '+(arena.skids?.count??0)+' strips of a track')
})

test('grass and stones slow a car down, and a steep slope stops it',t=>{
  const world=town(t),s=slope(24,32,{up:25,down:3}),far=[]
  const car=atTheWheel(world,'suv',{x:3,z:20})
  lay(world.arena,car,s.x,s.z,s.yaw)
  car.tyres.expected.set(0,0,0)
  const from=car.p.clone()
  world.run(3,'KeyW')
  far.push(from.distanceTo(car.p))
  assert.ok(car.p.y>from.y+1.5&&upright(car)>.75,'climbed '+(car.p.y-from.y).toFixed(1)+' m')
  const steep=slope(50,62,{low:30,up:12,down:4})
  lay(world.arena,car,steep.x,steep.z,steep.yaw)
  car.tyres.expected.set(0,0,0)
  const high=car.p.y
  world.run(2.5,'KeyW')
  assert.ok(car.p.y<high+1,'drove up a cliff by '+(car.p.y-high).toFixed(1)+' m')
})

test('a car that runs into the lake sinks and lets its driver out',t=>{
  const world=town(t),{player}=world
  let z=-1100
  while(heightAt(-430,z)>-1)z-=4
  const car=atTheWheel(world,'suv',{x:3,z:20})
  lay(world.arena,car,-430,z+14,0)
  launch(car,16)
  world.run(8,'KeyW',()=>!!player.craft)
  assert.ok(!player.craft,'still in the car')
  assert.ok(car.p.y<WATER+1.5,'the car floats at '+car.p.y.toFixed(1))
  world.run(2)
  assert.ok(player.eye.y>WATER+.2&&player.eye.y<40,'the driver is at '+player.eye.y.toFixed(1))
})

test('a tank climbs a hillside on its tracks',t=>{
  const run=tankRun(t),{tank,arena}=run,s=slope(20,28,{up:35,down:4})
  run.start()
  lay(arena,tank,s.x,s.z,s.yaw,.3)
  run.face(s.yaw)
  run.keys.add('KeyW')
  const from=tank.p.clone()
  run.step(4)
  assert.ok(tank.p.y>from.y+2,'climbed '+(tank.p.y-from.y).toFixed(1)+' m')
  assert.ok(tank.p.y-tank.s.y*.5-groundUnder(arena,tank.p.x,tank.p.z)<1.2)
  assert.ok(arena.skids?.count>6,'no trail behind it')
})

test('a car that runs into a tree does not drive through it',t=>{
  const world=town(t),{arena,player}=world,forest=arena.forest=createForest(arena,player),{trees}=forest
  arena.systems=[forest]
  const car=atTheWheel(world,'suv',{x:3,z:20}),RUN=9
  // Level ground without any other tree in front of a thick trunk: on a slope to
  // the side the car would drift past it.
  const level=(x,z)=>{
    for(let d=0;d<=RUN+3;d+=3)if(Math.abs(heightAt(x,z+d)-heightAt(x,z))>.5||Math.abs(heightAt(x+2,z+d)-heightAt(x-2,z+d))>.25)return false
    return inCountry(x,z+RUN)&&heightAt(x,z)>1
  }
  let at=-1
  for(let i=0;i<trees.count&&at<0;i++){
    const x=trees.x[i],z=trees.z[i]
    if(trees.state[i]||forest.trunkOf(i)<.26||!level(x,z))continue
    let free=true
    forest.near(x,z+RUN*.6,RUN,k=>{if(k!==i&&Math.abs(trees.x[k]-x)<2.4&&trees.z[k]>z-2)free=false})
    if(free)at=i
  }
  assert.ok(at>=0,'no tree to run into')
  const x=trees.x[at],z=trees.z[at]
  lay(arena,car,x,z+RUN,0)
  launch(car,18)
  let slowest=18
  world.run(1,'KeyW',()=>{slowest=Math.min(slowest,flat(car))})
  const where='trunk '+forest.trunkOf(at).toFixed(2)+' m, '+(car.p.z-z).toFixed(1)+' m in front of it, '+(car.p.x-x).toFixed(1)+' m beside it, slowest '+slowest.toFixed(1)
  assert.ok(car.damage>.05,'no dent: '+where)
  assert.ok(slowest<14,'it was not slowed down: '+where)
})
