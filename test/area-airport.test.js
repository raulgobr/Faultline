import assert from 'node:assert/strict'
import test from 'node:test'
import {rot,vec} from '../src/game/common.js'
import {district} from '../src/game/district.js'
import {traffic} from '../src/game/traffic.js'
import {AREAS} from '../src/game/world.js'
import {APRON,LINKS,RUNWAY,TAXIWAY} from '../src/game/areas/airport-ground.js'
import {GATES,JETS,PADS,STANDS} from '../src/game/areas/airport.js'

// Breakwater Field as it is built: what stands where, and what stays free.
const before=district({})
const start=performance.now()
const city=district({areas:['airport']})
const took=performance.now()-start
const props=city.props.filter(o=>!before.props.some(a=>a.p.x===o.p.x&&a.p.z===o.p.z&&a.kind===o.kind))
const towers=city.towers.filter(b=>b.area==='airport')

// Every solid box as a rectangle seen from above, with its lowest and highest point.
function footprint(p,s,q){
  const x=vec(1).applyQuaternion(q),y=vec(0,1).applyQuaternion(q),z=vec(0,0,1).applyQuaternion(q)
  const r=k=>(Math.abs(x[k])*s.x+Math.abs(y[k])*s.y+Math.abs(z[k])*s.z)*.5
  return {x0:p.x-r('x'),x1:p.x+r('x'),z0:p.z-r('z'),z1:p.z+r('z'),low:p.y-r('y'),high:p.y+r('y')}
}
const solids=[]
for(const o of props)solids.push({name:o.kind,...footprint(o.p,o.s,o.q)})
for(const b of towers)solids.push({name:b.name,x0:b.x-b.w/2,x1:b.x+b.w/2,z0:b.z-b.d/2,z1:b.z+b.d/2,low:0,high:b.top})
for(const s of city.structures){
  const q=rot(0,s.yaw??0),at=vec(s.x,s.y??0,s.z)
  for(const m of s.members)for(const h of m.hulls)
    solids.push({name:s.name+' '+m.id,owner:s,...footprint(h.p.clone().applyQuaternion(q).add(at),h.s,q.clone().multiply(h.q))})
}
const within=({x0,x1,z0,z1},skip=()=>false)=>solids.filter(a=>a.x1>x0&&a.x0<x1&&a.z1>z0&&a.z0<z1&&!skip(a)).map(a=>a.name)

test('the airport stays within the budget of a district and is built quickly',()=>{
  const members=city.structures.reduce((n,s)=>n+s.members.length,0)
  const bays=towers.reduce((n,b)=>n+b.nx*b.nz*b.levels,0)
  assert.ok(towers.length>=4&&towers.length<=16&&bays<=900,`${towers.length} towers, ${bays} bays`)
  assert.ok(props.length>100&&props.length<=350,`${props.length} props`)
  assert.ok(city.structures.length>=30&&city.structures.length<=40&&members<=500,`${city.structures.length} structures, ${members} members`)
  assert.ok(city.fixed.length-before.fixed.length<=6000,`${city.fixed.length-before.fixed.length} ground parts`)
  assert.ok(took<6000,`${took.toFixed(0)} ms for the whole city with the airport`)
})

test('every member of a structure rests on something that leads down to the ground',()=>{
  for(const s of city.structures){
    const ids=new Map(s.members.map(m=>[m.id,m]))
    assert.equal(ids.size,s.members.length,s.name+' uses a name twice')
    const grounded=new Set(s.members.filter(m=>!m.on.length).map(m=>m.id))
    for(let i=0;i<s.members.length;i++)for(const m of s.members)
      if(m.on.filter(id=>grounded.has(id)).length>=(m.needs??1))grounded.add(m.id)
    assert.deepEqual(s.members.filter(m=>!grounded.has(m.id)).map(m=>m.id),[],s.name)
    for(const m of s.members)for(const a of [...m.parts,...m.hulls])
      assert.ok([a.p.x,a.p.y,a.p.z,a.q.w,a.s.x,a.s.y,a.s.z].every(Number.isFinite)&&Math.min(a.s.x,a.s.y,a.s.z)>0,s.name+' '+m.id)
  }
})

test('runway, taxiway and the links between them are free of obstacles and of civil streets',()=>{
  const {z,half,x0,x1}=RUNWAY
  assert.ok(x1-x0>=550&&half*2>=40)
  assert.deepEqual(within({x0:x0-4,x1:x1+4,z0:z-half,z1:z+half}),[])
  assert.deepEqual(within({x0:TAXIWAY.x0+6,x1:TAXIWAY.x1-6,z0:TAXIWAY.z-TAXIWAY.half,z1:TAXIWAY.z+TAXIWAY.half}),[])
  for(const [x,wide] of LINKS)assert.deepEqual(within({x0:x-wide,x1:x+wide,z0:APRON.z1-2,z1:z-half}),[],'link at '+x)
  const {streets}=AREAS.find(a=>a.id==='airport')
  for(const [axis,line,from,to] of streets)assert.ok((axis?line:Math.max(from,to))*56+7.5<APRON.z0,'a street on the apron')
  assert.ok(streets.some(s=>s[0]===1&&s[1]===9&&s[2]===-5&&s[3]===5),'the ring road is complete')
  assert.ok(streets.some(s=>s[0]===0&&s[1]===1&&s[2]===9),'the road from the bridge goes on')
})

test('two jets and two helicopters stand free, the jets with an open way to the runway',()=>{
  const jets=city.parked.filter(o=>o.kind==='jet'),helicopters=city.parked.filter(o=>o.kind==='helicopter')
  assert.equal(jets.length,2)
  assert.equal(helicopters.length,2)
  assert.deepEqual(jets.map(o=>[o.x,o.z]),JETS)
  assert.deepEqual(helicopters.map(o=>[o.x,o.z]),PADS)
  for(const {x,z,yaw} of jets){
    assert.ok(Math.abs(Math.cos(yaw)+1)<1e-9,'the nose points south')
    assert.deepEqual(within({x0:x-8,x1:x+8,z0:z-9,z1:RUNWAY.z}),[],'jet at '+x)
  }
  // The rotor turns in a circle of 5.6 m, so nothing may stand within nine.
  for(const {x,z} of helicopters)assert.deepEqual(within({x0:x-9,x1:x+9,z0:z-9,z1:z+9}),[],'helicopter at '+x)
})

test('parked aircraft keep clear of each other, and every bridge ends at the door of its aircraft',()=>{
  const craft=city.structures.filter(s=>s.craft)
  assert.ok(craft.filter(s=>s.craft==='airliner').length>=3&&craft.some(s=>s.craft==='freighter')&&craft.filter(s=>s.craft==='kite').length>=3)
  for(const s of craft){
    const own=solids.filter(a=>a.owner===s)
    for(const a of own)for(const b of solids){
      if(b.owner===s||b.name==='cone'||b.name==='cart'||b.name==='loader'||b.name==='stairs')continue
      const over=Math.min(a.x1,b.x1)-Math.max(a.x0,b.x0),deep=Math.min(a.z1,b.z1)-Math.max(a.z0,b.z0),tall=Math.min(a.high,b.high)-Math.max(a.low,b.low)
      assert.ok(over<=.05||deep<=.05||tall<=.05,`${a.name} touches ${b.name}`)
    }
  }
  for(const [n,g] of GATES.entries()){
    const cab=solids.find(a=>a.name===`Jet bridge ${n+1} cab`)
    assert.ok(cab.x1<g.x-1.7&&cab.x1>g.x-3.2&&cab.z0<g.z-10.9&&cab.z1>g.z-10.9,'bridge '+(n+1))
  }
  assert.ok(STANDS.every(s=>s.z+20<TAXIWAY.z-TAXIWAY.half+4))
})

test('taxis wait at the kerb and cars stand in the car park, clear of everything solid',()=>{
  const cars=traffic(city).filter(c=>Math.abs(c.p.x)<290&&c.p.z>510&&c.p.z<576&&!c.speed)
  const kerb=cars.filter(c=>c.p.z>568&&c.p.z<573.4),lot=cars.filter(c=>c.p.x>68&&c.p.x<156&&c.p.z<549)
  assert.ok(kerb.filter(c=>c.kind==='cab').length>=3,kerb.length+' cars at the kerb')
  assert.ok(lot.length>=15,lot.length+' cars in the car park')
  for(const c of [...kerb,...lot])assert.deepEqual(within(footprint(c.p,c.s,c.q)),[],c.kind+' at '+c.p.x.toFixed(0))
})
