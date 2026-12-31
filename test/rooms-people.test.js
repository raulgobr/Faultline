import test from 'node:test'
import assert from 'node:assert/strict'
import {Crowd} from '../src/game/crowd.js'
import {Score} from '../src/game/score.js'
import {makeTower} from '../src/game/district.js'
import {floorPlan} from '../src/game/floor-plan.js'
import {furnishStorey} from '../src/game/furnish.js'
import {H,seeded,vec,quat,UP} from '../src/game/common.js'
import {BodyPool,FLOATS,ABOUT,BONE} from '../src/game/crowd-bones.js'
import {CrowdRig} from '../src/game/crowd-model.js'
import {settle,posture} from '../src/game/tenants.js'
import {Library} from '../src/render/people-model.js'
import {smallArena,smallView} from './helpers/scene.js'
import {peopleBody} from './helpers/people-body.js'

const body=peopleBody(),library=new Library(body.json,body.data)
// One office storey that stands open, seen from beside one of its chairs.
function office({smooth=true}={}){
  const f=2,tower=makeTower(28,-28,5,5,6,0,seeded(3),7),arena=smallArena({score:new Score(),cars:[]})
  tower.shapeCache=new Map()
  arena.city.towers=[tower]
  const crowd=arena.crowd=new Crowd(arena),made=furnishStorey(tower,f,floorPlan(tower))
  while(crowd.people.length)crowd.remove(crowd.people.length-1)
  crowd.refreshBins()
  arena.storeys=[{b:tower,f,plan:floorPlan(tower),row:tower.rows[f],made,version:1}]
  arena.inside={tower,floor:f}
  const entry=crowd.occupants.walls.get(tower)
  const look=()=>{
    crowd.time+=1/30
    const view=smallView({eye:office.eye,q:office.q,fov:80,aspect:16/9,alpha:1,people:smooth?library:null})
    crowd.build(view)
    return crowd.bodies
  }
  // From behind all of them, so that everybody is in view.
  const seats=made.seats,z=Math.max(...seats.map(s=>s.p.z))+1.2
  office.eye=vec(tower.x,tower.base+f*H+1.64,z)
  office.q=quat().setFromAxisAngle(UP,0)
  look()
  return {crowd,tower,entry,look,storey:arena.storeys[0]}
}
const row=(bodies,i,bone)=>bodies.rows.subarray(i*FLOATS+bone*8,i*FLOATS+bone*8+4)

test('residents of an open storey are smooth bodies, sitting on their chairs',()=>{
  const {storey,look}=office(),bodies=look(),{tenants}=storey
  assert.ok(tenants.length>3,'residents: '+tenants.length)
  assert.ok(bodies.count>2,'bodies: '+bodies.count)
  let seated=0
  for(let i=0;i<bodies.count;i++){
    const t=tenants.find(t=>t.pose===bodies.people[i])
    assert.ok(t,'a body without a seat')
    const hip=row(bodies,i,BONE.pelvis),head=row(bodies,i,BONE.head),{p,on}=t.seat
    assert.ok(Math.hypot(hip[0]-p.x,hip[2]-p.z)<.35)
    if(!on)continue
    seated++
    assert.ok(hip[1]-p.y>.4&&hip[1]-p.y<.72,'hips at '+(hip[1]-p.y).toFixed(2))
    assert.ok(head[1]-p.y>1&&head[1]-p.y<1.5,'head at '+(head[1]-p.y).toFixed(2))
  }
  assert.ok(seated>1)
})
test('nobody sits with a rucksack on, and idle hands lie in the lap',()=>{
  const seat=busy=>({p:vec(),yaw:0,on:.46,busy}),tower=makeTower(28,-28,5,5,6,0,seeded(3),7),f=2
  const crowd=new Crowd(smallArena({score:new Score(),cars:[]})),style={...crowd.occupants.styles[0],bag:0x334455}
  const people=[0,1,2].map(seed=>({seed,style})),levels=[[],[],[{people}]]
  const seats=[seat(true),seat(false),{...seat(false),on:0}].map((s,i)=>({...s,p:vec(tower.x+i,0,tower.z)}))
  const [desk,sofa,standing]=settle({walls:new Map([[tower,{levels}]])},{b:tower,f,made:{seats}})
    .map(t=>posture(t,vec(0,0,0),1,Infinity,1/60))
  assert.deepEqual([desk,sofa,standing].map(p=>!!p.style.bag),[false,false,true])
  assert.deepEqual([desk,sofa,standing].map(p=>p.lap),[0,1,0])
  const hands=pose=>{
    const pool=new BodyPool(),rig=new CrowdRig()
    rig.begin()
    pool.begin(library,1)
    rig.bodies=pool
    pool.group(0,0)
    rig.draw(pose,0)
    return ['handL','handR'].map(name=>pool.rows[BONE[name]*8+1])
  }
  const typing=hands(desk),resting=hands(sofa)
  assert.ok(typing.every((y,i)=>y-resting[i]>.07),typing+' and '+resting)
  assert.ok(resting.every(y=>y>.5&&y<.75),'hands at '+resting)
})
test('an alarm sends them to the floor in the same bodies',()=>{
  const {crowd,entry,look}=office()
  entry.alarm=crowd.time
  let bodies
  for(let i=0;i<90;i++)bodies=look()
  for(let i=0;i<bodies.count;i++){
    const {p,style}=bodies.people[i],head=(row(bodies,i,BONE.head)[1]-p.y)/style.size,hip=(row(bodies,i,BONE.pelvis)[1]-p.y)/style.size
    assert.ok(head<1.25,'head at '+head.toFixed(2))
    assert.ok(hip>.2)
  }
})
test('a resident who leaves for the street fades with everything he carries',()=>{
  for(const smooth of [true,false]){
    const {crowd,storey,look}=office({smooth})
    look()
    for(const t of storey.tenants)t.resident.away=true
    const seen=new Set()
    for(let i=0;i<12;i++){
      const bodies=look(),{parts}=crowd.rig
      if(smooth)for(let k=0;k<bodies.count;k++)seen.add(bodies.rows[k*FLOATS+ABOUT.COVERAGE*8+3])
      for(const a of parts)assert.ok(a.coverage<1,'a part that does not fade')
      if(!smooth)for(const a of parts)seen.add(a.coverage)
    }
    assert.ok(seen.size>6&&Math.max(...seen)<1&&Math.min(...seen)<.5,[...seen].join())
    for(let i=0;i<12;i++)look()
    assert.equal(smooth?crowd.bodies.count:crowd.rig.parts.length,0)
  }
})
test('a storey that is seen before it is furnished gets its residents afterwards',()=>{
  const {crowd,storey,look}=office(),{made}=storey
  // A player who flies up fast sees the storey one or two steps too early.
  storey.made=null
  storey.tenants=undefined
  assert.equal(look().count,0)
  storey.made=made
  assert.ok(look().count>2,'bodies: '+crowd.bodies.count)
  assert.ok(storey.tenants.length>3)
})
test('looking at the same residents again makes no new rows and no new objects',()=>{
  const {crowd,look}=office()
  look()
  const {rows,past}=crowd.bodies,people=crowd.bodies.people.slice(0,crowd.bodies.count)
  for(let i=0;i<6;i++)look()
  assert.ok([rows,past].includes(crowd.bodies.rows)&&[rows,past].includes(crowd.bodies.past))
  assert.ok(people.every(p=>crowd.bodies.people.includes(p)))
})
