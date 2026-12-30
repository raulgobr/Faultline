import {test} from 'node:test'
import assert from 'node:assert/strict'
import {vec,ID,rot,seeded,MAT} from '../src/game/common.js'
import {makeTower,district} from '../src/game/district.js'
import {Crowd} from '../src/game/crowd.js'
import {Sightlines} from '../src/game/occlusion.js'
import {breakTile} from '../src/game/structure.js'
import {GroundLight} from '../src/game/ground-light.js'
import {vehicleShapes} from '../src/game/automotive.js'
import {traffic,updateCar,updateSignals} from '../src/game/traffic.js'
import {inscriptions,lettering} from '../src/game/labels.js'

function towerCrowd(){
  const b=makeTower(28,28,5,5,9,0,seeded(916),6)
  const arena={city:{towers:[b]},ruins:[],response:{units:[]},objects:[],cars:[]}
  const crowd=new Crowd(arena)
  const view={eye:vec(28,13.71,49),q:ID,quality:'high',fov:66,aspect:16/9}
  return {b,crowd,view,occupants:crowd.occupants}
}

test('occupied floors have unique glazing stamps, limited visible rigs and reusable transforms',()=>{
  const city=district(),crowd=new Crowd({city})
  const residents=crowd.occupants,keys=new Set()
  assert.equal(residents.addresses.length,city.towers.length)
  assert.ok(residents.count>24000)
  for(const entry of residents.addresses){
    assert.equal(entry.levels.length,entry.b.rows.length)
    for(const level of entry.levels){
      const ids=new Set(level.map(bay=>bay.key))
      assert.equal(ids.size,4)
      assert.ok(level.reduce((n,bay)=>n+bay.people.length,0)>5)
      for(const key of ids){
        assert.ok(!keys.has(key)&&key>1&&key<15000)
        keys.add(key)
      }
    }
  }
  const view={eye:vec(3,53,92),q:rot(0,-.335),fov:72,aspect:16/9,quality:'high'}
  crowd.build(view)
  assert.ok(residents.visible.length>40&&residents.visible.length<=390)
  const first=residents.rig.parts[0]
  crowd.time=.75
  crowd.build(view)
  assert.ok(first===residents.rig.parts[0])
  for(const a of residents.rig.parts)assert.ok(a.p.toArray().every(Number.isFinite)&&Math.abs(a.q.length()-1)<.001)
  crowd.build({...view,quality:'low',software:true})
  assert.ok(residents.visible.length<=106)
})
test('resident styles follow escape jobs, reaction waves clear windows and collapsed storeys stay empty',()=>{
  const {b,crowd,view,occupants}=towerCrowd()
  const block=occupants.walls.get(b)
  crowd.build(view)
  const before=occupants.visible.length
  assert.ok(before>5)
  crowd.event('blast',vec(28,5,42),9)
  const first=crowd.queue[0]
  assert.ok(first&&block.levels[0].some(bays=>bays.people.some(a=>!a.away&&a.trip===first&&a.style===first.style)))
  const n=crowd.people.length
  while(crowd.time<first.at+.1)crowd.step(1/60,view.eye)
  assert.ok(first.resident.away&&!first.resident.trip)
  assert.ok(crowd.people.slice(n).some(person=>person.style===first.style))
  crowd.time=11
  crowd.build(view)
  assert.ok(occupants.visible.every(entry=>entry.station))
  block.alarm=Infinity
  b.rows.length=2
  crowd.build(view)
  assert.ok(occupants.visible.every(entry=>entry.bay.p.y<8.22))
})
test('breached residents become interactive once and fall if the supporting slab breaks',()=>{
  const {b,crowd,view,occupants}=towerCrowd()
  const row=b.rows[3]
  const bay=occupants.walls.get(b).levels[3].find(a=>a.side===0&&a.people.length&&a.tile.i===2)
  assert.ok(bay)
  breakTile(row,bay.tile)
  crowd.uncover(b,[bay.tile])
  const active=crowd.people.filter(a=>a.indoor)
  assert.ok(active.length>=1&&active.length<=5)
  assert.ok(active.some(a=>a.style===bay.people[0].style))
  crowd.uncover(b,[bay.tile])
  assert.equal(crowd.indoors,active.length)
  const person=active[0], from=person.p.clone().add(vec(0,1.05,1))
  assert.ok(crowd.personRay(from,vec(0,0,-1),1.1))
  crowd.build(view)
  assert.ok(occupants.visible.every(a=>a.bay.tile.alive))
  const old=person.p.y
  for(const t of b.rows[2].tiles)breakTile(b.rows[2],t)
  for(let k=0;k<19;k++)crowd.step(1/60,view.eye)
  assert.ok(person.airborne&&person.p.y<old-.3)
  for(let k=0;k<56;k++)crowd.step(1/60,view.eye)
  assert.ok(!person.airborne&&Math.abs(person.p.y-8.22)<.015)
})
test('occlusion preserves visible edges and sightlines through breached walls',()=>{
  const {b,view}=towerCrowd()
  const mask=new Sightlines()
  mask.update([b],view.eye)
  assert.ok(mask.hidden(0,0,-41,1))
  assert.ok(!mask.hidden(0,0,-5,1))
  assert.ok(!mask.hidden(0,1,-41,4,91,5))
  assert.ok(!mask.hidden(79,0,-41,1))
  b.rows[3].scar=1
  mask.update([b],view.eye)
  assert.ok(!mask.hidden(0,0,-41,.35))
})
test('traffic lamps, plates and lightweight cabin meshes retain their level-of-detail contracts',()=>{
  const tex=lettering()
  assert.equal(tex.height,inscriptions.length*32)
  assert.ok(inscriptions.length>=48)
  assert.equal(inscriptions[47],'LGZ-4783')
  for(const array of Object.values(vehicleShapes())){
    assert.equal(array.length%24,0)
    assert.ok(array.every(Number.isFinite))
  }
  const car=traffic().find(a=>a.kind==='cab'&&a.speed>0)
  updateCar(car,car.p,.02)
  assert.ok(car.parts.some(a=>a.shape==='saloonBonnet'))
  assert.ok(car.parts.some(a=>a.shape==='tyre'))
  assert.ok(car.cabin.some(a=>a.shape==='face'))
  const glass=car.parts.find(a=>a.shape==='saloonGlass')
  assert.ok(car.cabin.every(a=>a.cabin===glass.cabin))
  const pools=new GroundLight()
  pools.begin(2)
  pools.prop(car,2)
  assert.ok(pools.shade.shapes.get('billboard').count===5)
  assert.ok(pools.spill.shapes.get('billboard').count===4)
  pools.begin(2)
  car.p.y=19
  pools.prop(car,2)
  assert.ok(!pools.shade.shapes.get('billboard').count)
  updateCar(car,vec(0,100,0),0)
  assert.ok(!car.parts.some(a=>a.shape==='tyre'||a.shape==='saloonBonnet'))
  const lamps=district().props.filter(a=>a.kind==='lamp')
  updateSignals(lamps,0)
  assert.ok(lamps.every(a=>a.parts.some(p=>p.signal&&p.mat===MAT.GLOW)))
  lamps[0].active=true
  updateSignals(lamps,1)
  assert.ok(!lamps[0].parts.some(p=>p.signal&&p.mat===MAT.GLOW))
})

test('conversation gestures react to the visible partner without changing evacuation data',()=>{
  const {b,occupants}=towerCrowd()
  const bay=occupants.walls.get(b).levels.flat().find(v=>v.people.some(a=>a.talking)&&v.people.length>1)
  assert.ok(bay)
  const speaker=bay.people.find(a=>a.talking)
  const stored=[speaker.along,speaker.depth,speaker.facing,speaker.away]
  const pose=occupants.locate(speaker,bay,1,Infinity,0)
  const initial=pose.p.clone()
  occupants.expression(pose,speaker,bay,1,0,-1)
  assert.ok(pose.talking&&Number.isFinite(pose.nod+pose.bodyYaw+pose.speech+pose.gaze))
  assert.ok(pose.p.equals(initial))
  assert.deepEqual([speaker.along,speaker.depth,speaker.facing,speaker.away],stored)
  pose.panic=1
  occupants.expression(pose,speaker,bay,2,0,1)
  assert.equal(pose.speech,0)
  assert.equal(pose.gaze,0)
})

test('civilian cars keep their visible geometry when oscillating near the model switch',()=>{
  const car=traffic().find(a=>a.kind==='cab'&&a.speed>0)
  for(const [d,close] of [[5,true],[41,true],[43,false],[41,false],[39,false],[37,true],[40,true]]){
    const eye=car.p.clone().add(vec(d,0,0))
    updateCar(car,eye,1/60)
    assert.equal(car.detailed,close)
    assert.ok(car.parts===(close?car.full:car.bodyParts))
  }
})

