import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Arena } from '../src/game/arena.js'
import { Physics, gravity, stepSize } from '../src/game/physics.js'
import { ID, MAT, UP, part, rot, seeded, toVec, vec } from '../src/game/common.js'
import { makeTower } from '../src/game/district.js'
import { drive, roadHazards, traffic, TrafficGrid } from '../src/game/traffic.js'
import { breakTile } from '../src/game/structure.js'

await Physics.ready()

function fixture(t) {
  const events=[]
  const arena=new Arena('free',(type,p,size,dir,owner)=>events.push({type,p,size,dir,owner}))
  t.after(()=>arena.dispose())
  return {arena,events}
}
function move(obj,p,v=vec()){
  obj.p.copy(p)
  obj.body.setTranslation(p,true)
  obj.body.setLinvel(v,true)
}

test('even a grazing ray hits narrow vertical ribs, exposed columns, narrow braces and roof masts',t=>{
  const physics=new Physics()
  t.after(()=>physics.dispose())
  const b=makeTower(0,0,5,5,20,5,seeded(10),1)
  b.kind='tower'
  const row=b.rows[7]
  const tile=row.tiles.find(t=>t.p.z>10 && Math.abs(t.p.x)<.1)
  const rib=tile.parts.find(a=>a.pillar)
  const brace=part(1,tile.p.y+.6,b.d*.5+1,.085,1.3,.085,0x555555,MAT.METAL,rot(0,0,.4))
  brace.detail=true
  tile.parts.push(brace)
  tile.parts.push({...part(.4,tile.p.y,b.d*.5+1,.23,1,.22,0x222222),cosmetic:true})
  physics.rebuild(b)
  const origin=vec(-1,tile.p.y,b.d*.5+.32), dir=vec(1,0,0)
  const hit=physics.ray(origin,dir,2)
  assert.ok(hit && hit.tile===tile && hit.part===rib && hit.row===row)
  assert.ok(physics.ray(brace.p.clone().add(vec(0,0,1)),vec(0,0,-1),2).part===brace)
  const mast=b.crown.find(a=>a.s.x<.3&&a.s.y>7)
  const aim=mast.p.clone().add(vec(0,-2,2))
  assert.ok(physics.ray(aim,vec(0,0,-1),3).part===mast)
  breakTile(row,tile)
  physics.rebuild(b)
  assert.equal(physics.ray(origin,dir,2),null)
  assert.ok(physics.ray(origin.clone().addScaledVector(UP,4),dir,2).row===b.rows[8])
  const interior=row.tiles.find(t=>!t.wall && t.parts.some(a=>a.pillar))
  const column=interior.parts.find(a=>a.pillar)
  assert.ok(physics.ray(column.p.clone().add(vec(1,0,0)),vec(-1,0,0),2).part===column)
  assert.equal(physics.targets.size+1,physics.scene.colliders.len())
})

test('merged floors support debris and resolve holes and neighbouring panels on the correct storey',t=>{
  const ph=new Physics()
  t.after(()=>ph.dispose())
  const b=makeTower(0,0,5,5,24,1,seeded(10),1)
  b.kind='tower'
  const row=b.rows[12], tile=row.tiles[12], neighbour=row.tiles[13]
  const origin=tile.slab.p.clone().addScaledVector(UP,2)
  const down=vec(0,-1,0)
  ph.rebuild(b)
  assert.ok(b.colliders.length<=3)
  assert.ok(ph.ray(origin,down,8).part===tile.slab)
  const block={kind:'rubble',rubble:true,active:true,p:origin.clone(),q:ID,s:vec(.6,.6,.6)}
  ph.attach(block)
  for(let i=0;i<200;i++)ph.step()
  ph.read(block)
  assert.ok(Math.abs(block.p.y-tile.slab.p.y-.435)<.03)
  breakTile(row,tile)
  ph.rebuild(b)
  assert.ok(b.colliders.length<=3)
  assert.ok(ph.ray(origin,down,8).part===b.rows[11].tiles[12].slab)
  assert.ok(ph.ray(neighbour.slab.p.clone().addScaledVector(UP,2),down,8).tile===neighbour)
  for(let i=0;i<200;i++)ph.step()
  ph.read(block)
  assert.ok(Math.abs(block.p.y-b.rows[11].slab.p.y-.435)<.03)
})

test('shoot, cut and grab remove the projecting support that the ray actually touched',t=>{
  const {arena:a,events}=fixture(t)
  for(const [index,tool] of ['shoot','cut','grab'].entries()){
    const b=a.city.towers[index]
    const tile=b.rows[1].tiles.find(t=>t.p.z>b.z+b.d*.5-b.dz && Math.abs(t.p.x-b.x)<=b.dx*.55)
    const col=tile.parts.find(p=>p.pillar && p.p.z>b.z+b.d*.5)
    assert.ok(col)
    const origin=col.p.clone().add(vec(-1.28,0,.17)), dir=vec(1,0,0)
    const hit=a.physics.ray(origin,dir,2,null,true)
    assert.ok(hit?.tile===tile && hit?.part===col)
    if(tool==='shoot') {
      a.trigger(origin,dir,0,true)
      a.advanceShots(stepSize)
    }else if(tool==='cut'){
      a.cut(hit,dir)
      a.rebuild()
    }else{
      assert.ok(a.grab(origin,dir))
      assert.ok(a.held.parts[0].pillar)
    }
    assert.equal(tile.alive,false)
    assert.ok(!a.physics.ray(origin,dir,1.4)?.tile?.parts.includes(col))
  }
  assert.ok(events.filter(e=>e.type==='hit').length>=3)
})

test('lamps can be pulled by their projecting arms and all hulls follow the released body',t=>{
  const {arena:a}=fixture(t)
  const lamp=a.lamps[0]
  const arm=lamp.parts.find(d=>d.p.x< -1.5 && d.s.x>1)
  const origin=arm.p.clone().applyQuaternion(lamp.q).add(lamp.p).addScaledVector(UP,2)
  const dir=vec(0,-1,0)
  assert.ok(a.physics.ray(origin,dir,3)?.obj===lamp)
  assert.ok(a.grab(origin,dir))
  assert.ok(a.held===lamp && lamp.body.isDynamic())
  assert.ok(lamp.colliders.length>2)
  assert.ok(lamp.colliders.every(c=>a.physics.targets.get(c.handle)===lamp))
  assert.ok(lamp.parts.every(p=>p.mat!==MAT.GLOW))
  a.remove(lamp)
  assert.ok(![...a.physics.targets.values()].includes(lamp))
  assert.equal(a.physics.targets.size+1,a.physics.scene.colliders.len())
})

test('car detonation transfers momentum to separate panels and preserves the airborne trajectory',t=>{
  const {arena:a,events}=fixture(t)
  const car=a.cars.find(c=>c.kind==='car' && c.speed)
  assert.equal(car.colliders.length,1)
  assert.ok(a.physics.ray(car.p.clone().addScaledVector(UP,3),vec(0,-1,0),4)?.obj===car)
  a.activate(car)
  assert.equal(car.colliders.length,car.hulls.length)
  assert.ok(car.colliders.every(c=>a.physics.targets.get(c.handle)===car))
  assert.ok(Math.abs(toVec(car.body.linvel()).length()-car.speed)<.001)
  move(car,vec(0,204,0),vec(18,-5,2))
  car.body.setAngvel(vec(.3,.4,.1),true)
  const mass=car.mass, before=toVec(car.body.linvel()).multiplyScalar(mass)
  const length=car.hulls[0].s.z
  const front=vec(0,0,-1).applyQuaternion(car.q)
  a.damageVehicle(car,car.p.clone().addScaledVector(front,2),front,.4)
  assert.ok(car.hulls[0].s.z<length)
  assert.ok(Math.abs(car.collider.halfExtents().z*2-car.hulls[0].s.z)<.001)
  assert.equal(car.fuse,undefined)
  a.wreck(car)
  const panels=[...a.rubble].filter(o=>o.kind==='panel')
  assert.ok(panels.length>=2)
  const after=vec()
  let combined=0
  for(const o of [car,...panels]){
    combined+=o.body.mass()
    after.addScaledVector(o.body.linvel(),o.body.mass())
  }
  assert.ok(Math.abs(combined-mass)<.0001)
  assert.ok(before.distanceTo(after)<.0001)
  assert.ok(car.body.linvel().y<0)
  assert.ok(events.some(e=>e.type==='crumple'&&e.owner===car))
  assert.ok(events.some(e=>e.type==='fire'&&e.owner===car))
  a.wreck(car)
  assert.equal(a.score.vehicles,1)
})

test('a pressure front adds to incoming velocity, applies torque and moves heavy vehicles less',t=>{
  const {arena:a}=fixture(t)
  const car=a.cars.find(c=>c.kind==='car'), tanker=a.cars.find(c=>c.kind==='tanker')
  for(const c of [car,tanker])a.activate(c)
  move(car,vec(-8,200,0),vec(0,0,7))
  move(tanker,vec(8,200,0),vec(0,0,7))
  a.shock(vec(0,200,0),24,.55)
  assert.ok(car.body.linvel().x< -tanker.body.linvel().x && tanker.body.linvel().x>0)
  assert.ok(Math.abs(car.body.linvel().z-7)<.001)
  assert.ok(toVec(car.body.angvel()).length()>.1)
  assert.ok(car.damage>0 && tanker.damage>0)
})

test('a fast scrape does not count as a head-on impact, heavy normal impacts deform a car',t=>{
  const {arena:a}=fixture(t)
  const car=a.cars.find(c=>c.kind==='car')
  a.activate(car)
  const contact={point:car.p.clone(),normal:UP.clone()}
  car.beforeW=vec()
  car.beforeV=vec(45,-.5,0)
  a.resolve(car,{kind:'ground'},contact)
  assert.equal(car.damage,0)
  car.beforeV=vec(0,-9,0)
  a.resolve(car,{kind:'ground'},contact)
  assert.ok(car.damage>.1)
  assert.equal(car.fuse,undefined)
  a.time+=.1
  car.beforeV=vec(0,-28,0)
  a.resolve(car,{kind:'ground'},contact)
  assert.ok(Number.isFinite(car.fuse))
})

test('rubble stacks settle on each other and remain hittable by projectile queries',t=>{
  const ph=new Physics()
  t.after(()=>ph.dispose())
  const blocks=[.52,3.8].map(y=>{
    const obj={kind:'rubble',rubble:true,active:true,p:vec(0,y,0),q:ID,s:vec(1,1,1)}
    ph.attach(obj)
    return obj
  })
  for(let i=0;i<30;i++)ph.step()
  assert.ok(Math.abs(blocks[1].body.linvel().y+gravity*.5)<.2)
  for(let i=0;i<220;i++)ph.step()
  blocks.forEach(obj=>ph.read(obj))
  assert.ok(Math.abs(blocks[0].p.y-.5)<.025)
  assert.ok(Math.abs(blocks[1].p.y-1.5)<.025)
  assert.ok(ph.ray(vec(0,5,0),vec(0,-1,0),8,null,true).obj===blocks[1])
})

test('traffic indexes both lanes, crossings and response units, updating a wreck when it wakes',()=>{
  const grid=new TrafficGrid(), cars=traffic()
  const wreck={body:{},mass:1.55,s:vec(2,1.6,4.6),q:rot(0,Math.PI/2),p:vec(0,.84,21),resting:true}
  const unit={body:{},mass:3,s:vec(2,2,4),q:ID,p:vec(0,1,0)}
  grid.update([wreck],null,[unit])
  for(const car of cars)if(car.speed){
    const lane=car.axis?car.p.z:car.p.x
    const hazards=grid.streets[car.street]
    assert.equal(hazards.includes(wreck.footprint),!car.axis && Math.abs(lane)<2)
    assert.equal(hazards.includes(unit.footprint),Math.abs(lane)<2)
  }
  grid.update([wreck],null)
  assert.equal(grid.streets.flat().length,1)
  wreck.resting=false
  wreck.p.z=0
  grid.update([wreck],null)
  assert.equal(grid.streets.flat().length,2)
  grid.update([wreck],wreck)
  assert.equal(grid.streets.flat().length,0)
  wreck.p.y=9
  grid.update([wreck],null)
  assert.equal(grid.streets.flat().length,0)
})

test('traffic brakes before a wreck, resumes when it clears and cannot teleport through a late obstruction',t=>{
  const ph=new Physics()
  t.after(()=>ph.dispose())
  const car=traffic().find(c=>c.axis===0 && c.sign===1 && c.kind==='car' && c.speed)
  car.peers=[car]
  car.p.set(0,.84,0)
  ph.attach(car,true)
  const wreck={body:{},mass:1.55,s:vec(2,1.6,4.6),q:rot(0,Math.PI/2),p:vec(0,.84,21)}
  const obstacles=roadHazards([wreck])
  for(let i=0;i<200;i++){
    const prev=car.velocity
    assert.equal(drive(car,stepSize,i*stepSize,obstacles),false)
    assert.ok((prev-car.velocity)/stepSize<8.81)
  }
  assert.ok(car.p.z>10 && car.p.z<17 && car.velocity<.1)
  for(let i=0;i<120;i++)drive(car,stepSize,4+i*stepSize,[])
  assert.ok(car.velocity>5)
  wreck.p.z=car.p.z+car.s.z*.5+1.15
  assert.equal(drive(car,stepSize,6,roadHazards([wreck])),true)
  wreck.p.y=19
  assert.equal(roadHazards([wreck]).length,0)
})

test('thrown cars and descending tower sections damage responder hulls once per physical impact',t=>{
  const {arena:a}=fixture(t), hits=[]
  a.response={step(){},damage(unit,p,amount,dir){hits.push({unit,p,amount,dir})}}
  const unit={kind:'patrol',military:true,mass:1.9,hp:75,p:vec(0,200,0),s:vec(2,2,4.8),q:ID}
  a.physics.attach(unit,true)
  a.objects.push(unit)
  const car=a.cars.find(c=>c.kind==='car')
  a.activate(car)
  move(car,vec(-9,200,0),vec(68,0,0))
  car.thrown=3
  car.body.enableCcd(true)
  for(let i=0;i<14&&!hits.length;i++)a.step(stepSize,{origin:vec(0,210,0),dir:UP})
  assert.equal(hits.length,1)
  assert.ok(hits[0].unit===unit && hits[0].amount>75 && hits[0].dir.x>.95)
  assert.ok(hits[0].p.distanceTo(unit.p)<4)
  a.remove(car)
  a.time+=.3
  const slab={kind:'falling',p:vec(0,204.3,0),s:vec(6,6,6),q:ID}
  a.physics.attach(slab,true)
  for(let i=0;i<5;i++){
    slab.p.y-=.21
    slab.body.setNextKinematicTranslation(slab.p)
    for(const contact of a.physics.step())a.resolve(...contact)
  }
  assert.equal(hits.length,2)
  assert.ok(hits[1].amount>160 && hits[1].dir.y<-.99)
  // Driving over a stopped wreck, or getting sprayed by small shards, must
  // not trigger cascading destruction of responding vehicles.
  a.time+=.3
  const debris={active:true,body:{},mass:3,p:unit.p,beforeV:vec(),beforeW:vec()}
  const contact={point:unit.p,normal:vec(1,0,0)}
  unit.body.setNextKinematicTranslation(unit.p.clone().add(vec(.5,0,0)))
  a.physics.step()
  a.resolve(debris,unit,contact)
  debris.mass=.012
  debris.beforeV.set(-80,0,0)
  a.resolve(debris,unit,contact)
  assert.equal(hits.length,2)
})
