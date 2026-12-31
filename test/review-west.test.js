import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Arena} from '../src/game/arena.js'
import {Physics} from '../src/game/physics.js'
import {district} from '../src/game/district.js'
import {entrances} from '../src/game/floor-plan.js'
import {createFlights} from '../src/game/areas/airport-flights.js'
import {giveWay} from '../src/game/steelwork-fall.js'
import {createSystems} from '../src/game/systems.js'
import {tearOpen} from '../src/game/areas/refinery-burst.js'
import {MAT,quat,rot,vec} from '../src/game/common.js'

// Faults that a review of the western and southern districts has found.
await Physics.ready()

// Turned boxes of the things in a district, with whom they belong to.
const boxOf=(what,owner,p,q,s)=>({what,owner,p,s,axes:[vec(1),vec(0,1),vec(0,0,1)].map(n=>n.applyQuaternion(q)),r:s.length()/2})
const reach=(b,n)=>Math.abs(b.axes[0].dot(n))*b.s.x/2+Math.abs(b.axes[1].dot(n))*b.s.y/2+Math.abs(b.axes[2].dot(n))*b.s.z/2
// Metres that two boxes stand in each other.
function overlap(a,b){
  const d=b.p.clone().sub(a.p)
  if(d.length()>a.r+b.r)return 0
  let least=Infinity
  for(const n of [...a.axes,...b.axes])least=Math.min(least,reach(a,n)+reach(b,n)-Math.abs(d.dot(n)))
  return Math.max(0,least)
}
const propBoxes=city=>city.props.flatMap(o=>(o.hulls??[{p:vec(),s:o.s,q:quat()}]).map(h=>
  boxOf(o.kind,o,h.p.clone().applyQuaternion(o.q).add(o.p),o.q.clone().multiply(h.q??quat()),h.s)))
const steelBoxes=(city,area)=>city.structures.filter(s=>s.area===area).flatMap(s=>s.members.flatMap(m=>(m.hulls??[]).map(h=>{
  const q=rot(0,s.yaw??0)
  return boxOf(s.name+'/'+m.id,s,h.p.clone().applyQuaternion(q).add(vec(s.x,s.y??0,s.z)),q.clone().multiply(h.q??quat()),h.s)
})))
function clashes(list,others,slack){
  const bad=[]
  for(const a of list)for(const b of others)if(a.owner!==b.owner&&overlap(a,b)>slack)bad.push(`${a.what} in ${b.what} at ${a.p.x.toFixed(0)}, ${a.p.z.toFixed(0)}`)
  return bad
}

test('a container does not hang in the air when its wagon goes after a blast has opened the column',t=>{
  const arena=new Arena('free',()=>{},false,{areas:['docks']})
  t.after(()=>arena.dispose())
  const wagon=arena.objects.find(o=>o.kind==='wagon'&&o.above),column=wagon.above,{x,z}=column.p
  // A blast so far away that it moves nothing, but every column in its reach comes apart.
  arena.shock(wagon.p.clone().add(vec(0,1,9)),14,.05)
  const load=arena.objects.find(o=>o.kind==='container'&&Math.hypot(o.p.x-x,o.p.z-z)<.1)
  assert.ok(!column.collider&&load&&!load.active&&!wagon.active,'the column is open and stands')
  arena.activate(wagon)
  assert.ok(load.active,'its container falls with the wagon')
})

test('every porch of the docks is a way in, and no door opens onto a wall',()=>{
  const city=district({areas:['docks']}),towers=city.towers.filter(b=>b.area==='docks')
  const solid=towers.map(b=>boxOf(b.name,b,vec(b.x,(b.base+b.top)/2,b.z),quat(),vec(b.w,b.top-b.base,b.d))),bad=[]
  for(const b of towers){
    const doors=entrances(b),glass=b.rows[0].tiles.flatMap(t=>t.parts).filter(a=>a.mat===MAT.GLASS&&a.param===3)
    for(const a of glass)if(!doors.some(d=>Math.hypot(d.p.x-a.p.x,d.p.z-a.p.z)<.4))bad.push(`${b.name} has a porch without a door`)
    for(const d of doors){
      if(!glass.some(a=>Math.hypot(d.p.x-a.p.x,d.p.z-a.p.z)<.4))bad.push(`a door of ${b.name} is behind something else`)
      const step=boxOf('the step',b,d.p.clone().addScaledVector(d.dir,.8).setY(d.p.y+1.3),quat(),vec(1,2,1))
      bad.push(...clashes([step],solid,.05).map(text=>`${text}, a door of ${b.name}`))
    }
  }
  assert.deepEqual(bad,[])
})

test('nothing loose stands in a tank, a pipe rack or something else at Cinder Point',()=>{
  const city=district({areas:['refinery']}),loose=propBoxes(city).filter(b=>b.p.x<-440&&b.what!=='tree')
  assert.deepEqual([...clashes(loose,steelBoxes(city,'refinery'),.12),...clashes(loose,loose,.12)],[])
})

test('the luggage carts stand beside the belt loaders of the airport',()=>{
  const loose=propBoxes(district({areas:['airport']})),of=kind=>loose.filter(b=>b.what===kind)
  assert.ok(of('loader').length>=3)
  assert.deepEqual(clashes(of('loader'),of('cart'),.05),[])
})

test('a tank wagon that lay on its side before it went up is drawn black',t=>{
  const arena=new Arena('free',()=>{},false,{areas:['refinery']})
  t.after(()=>arena.dispose())
  createSystems(arena,{eye:vec(-500,30,400),dir:vec(0,0,-1)})
  const v=arena.refinery.vessels.find(a=>a.kind==='wagon'),{m}=v
  giveWay(arena.structures,v.s,{p:m.p.clone(),dir:vec(1)},m)
  const {wreck}=m,drawn=wreck.parts,light=list=>list.reduce((sum,a)=>sum+(a.color>>16)+(a.color>>8&255)+(a.color&255),0)
  const before=light(drawn)
  tearOpen(arena,v)
  assert.ok(m.wreck===wreck&&light(wreck.parts)<before*.7,'it keeps its paint')
  assert.ok(wreck.parts!==drawn,'the renderer goes on with the shape that it has')
})

test('nobody lands at the airport while it is under water',t=>{
  const arena=new Arena('free',()=>{},false,{areas:['airport']})
  t.after(()=>arena.dispose())
  const flights=createFlights(arena),{x,z}=arena.city.flights
  arena.viewer=vec(x,60,z-90)
  arena.flood={active:true}
  let low=Infinity
  for(let i=0;i<60*60;i++){
    flights.step(1/60)
    const {plane}=flights
    if(plane&&Math.abs(plane.p.x-x)<240)low=Math.min(low,plane.p.y)
  }
  arena.flood=null
  assert.ok(low>12&&low<Infinity,'it comes down to '+low.toFixed(1)+' m')
})
