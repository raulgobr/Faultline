import test from 'node:test'
import assert from 'node:assert/strict'
import {Arena} from '../src/game/arena.js'
import {Physics} from '../src/game/physics.js'
import {part,seeded,vec} from '../src/game/common.js'

const dt=1/60
const quiet={origin:vec(0,300,0),dir:vec(0,1,0)}
const pointIn=(car,rng,k)=>vec((rng()-.5)*car.s.x*k,(rng()-.5)*car.s.y*k,(rng()-.5)*car.s.z*k)
  .applyQuaternion(car.q).add(car.p)

test('A ray meets a car without a solver body at the same point as its collision mesh',async()=>{
  await Physics.ready()
  const a=new Arena('free',()=>{}),guides=a.physics.guides,rng=seeded(5151)
  for(let i=0;i<90;i++)a.step(dt,quiet)
  const some=a.cars.filter((c,i)=>i%9===0||c.kind==='tanker'&&i%3===0||c.turn||c.deck).slice(0,150)
  assert.ok(some.length>90&&some.every(c=>c.parked&&!c.body.isEnabled()))
  for(const car of some)guides.touch(car)
  a.physics.dirty=true
  a.physics.sync()
  let struck=0,worst=0,turned=0
  for(const car of some)for(let n=0;n<24;n++){
    // Include skewed rays past the body and rays that begin inside a hull.
    const from=n%6?pointIn(car,rng,1).add(vec(rng()-.5,rng()-.3,rng()-.5).multiplyScalar(26)):pointIn(car,rng,.8)
    const dir=pointIn(car,rng,1.25).sub(from).normalize()
    const mesh=car.collider.castRayAndGetNormal({origin:from,dir},40,false)
    const hit=guides.strike(car,from,dir,40)
    if(!mesh||!hit){
      // Both must agree on a miss, except for a graze along a sharp edge.
      if(!!mesh!==!!hit)turned++
      continue
    }
    struck++
    worst=Math.max(worst,Math.abs(mesh.timeOfImpact-hit.dist))
    if(vec(mesh.normal.x,mesh.normal.y,mesh.normal.z).dot(hit.normal)<.99)turned++
  }
  assert.ok(struck>1500,`${struck} hits`)
  assert.ok(worst<.004,`distance differs by ${worst}`)
  assert.ok(turned<=struck*.004,`${turned} of ${struck} faces differ`)
  a.physics.dispose()
})

test('World rays find parked and moving cars through the lane index',async()=>{
  await Physics.ready()
  const a=new Arena('free',()=>{}),rng=seeded(77)
  const down=vec(0,-1,0)
  for(let i=0;i<40;i++){
    a.step(dt,quiet)
    for(let n=0;n<12;n++){
      const car=a.cars[Math.floor(rng()*a.cars.length)]
      const top=a.physics.ray(car.p.clone().setY(car.p.y+car.s.y),down,car.s.y*2)
      assert.ok(top?.obj===car)
      assert.ok(top.normal.y>.9&&top.p.y>car.p.y)
      assert.ok(a.physics.ray(car.p.clone().setY(car.p.y+car.s.y),down,car.s.y*2,car)?.obj!==car)
    }
  }
  assert.ok(a.cars.every(c=>c.parked))
  a.physics.dispose()
})

test('A car gets its body back before a falling block arrives and parks again later',async()=>{
  await Physics.ready()
  const a=new Arena('free',()=>{}),{physics}=a
  const still=a.cars.filter(c=>!c.speed&&c.kind==='car'&&Math.abs(c.p.x)<120&&Math.abs(c.p.z)<120)
  // The second block falls beside its car. Kerbside objects it knocked over would keep the car awake.
  const bare=c=>a.city.props.every(o=>Math.hypot(o.p.x-c.p.x-2.7,o.p.z-c.p.z)>4)
  const car=still[0],passed=still.find(c=>c!==car&&bare(c)),far=still.find(c=>c.p.distanceTo(car.p)>90&&c.p.distanceTo(passed.p)>90)
  const drop=at=>{
    const box={kind:'crate',p:at.clone().add(vec(0,30,0)),q:far.q.clone(),s:vec(1.2,1.2,1.2),density:1.4,parts:[]}
    physics.attach(box)
    box.active=true
    box.beforeV=vec(0,-30,0)
    box.body.setLinvel(vec(0,-30,0),true)
    a.active.add(box)
    return box
  }
  const box=drop(car.p)
  let ahead
  for(let i=0;i<90&&!car.active;i++){
    a.step(dt,quiet)
    if(!car.parked)ahead??=box.p.y-box.s.y*.5-car.p.y-car.s.y*.5
  }
  assert.ok(ahead>.5&&ahead<9,`body switched on ${ahead} m early`)
  assert.ok(car.active,'the falling block has to strike the car')
  assert.ok(far.parked&&!far.body.isEnabled())
  // A block that passes close by wakes the car only while it is near.
  const miss=drop(passed.p.clone().add(vec(2.7,0,0)))
  let woke=false
  for(let i=0;i<70;i++){a.step(dt,quiet);woke||=!passed.parked}
  assert.ok(woke&&!passed.active)
  a.active.delete(miss)
  physics.remove(miss)
  for(let i=0;i<40;i++)a.step(dt,quiet)
  assert.ok(passed.parked&&!passed.body.isEnabled())
  physics.dispose()
})

test('A walking player pushes against cars that had no body until then',async()=>{
  await Physics.ready()
  const a=new Arena('free',()=>{}),{physics}=a
  const car=a.cars.find(c=>!c.speed&&c.kind==='car'&&Math.abs(c.p.x)<120&&Math.abs(c.p.z)<120)
  assert.ok(car.parked)
  const side=vec(1,0,0).applyQuaternion(car.q)
  const eye=car.p.clone().addScaledVector(side,3.4).setY(1.72)
  for(let i=0;i<60;i++)physics.move(eye,side.clone().multiplyScalar(-.08))
  const gap=eye.clone().sub(car.p).dot(side)
  assert.ok(!car.parked)
  assert.ok(gap>car.s.x*.5+.2,`the player stopped ${gap} m from the centre line`)
  physics.dispose()
})
