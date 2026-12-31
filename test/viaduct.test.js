import {test} from 'node:test'
import assert from 'node:assert/strict'
import {vec,quat} from '../src/game/common.js'
import {district} from '../src/game/district.js'
import {traffic} from '../src/game/traffic.js'
import {members,clearWay,BLOCK} from '../src/game/viaduct.js'
import {LENGTH,LOOP,PORTALS,SPANS,STATIONS,RAIL,UNDERSIDE,along,ahead,onLoop} from '../src/game/viaduct-route.js'

const {city,open}=(()=>{
  const open=district({areas:[]}),city=district({areas:['rail']})
  return {city,open}
})()
const steel=members()
// Heights of the units that the city sends, see fleet.js.
const fleetSizes={engine:3.54,tank:2.72,truck:3.4}
// The eight corners of a box.
const corners=h=>[-1,1].flatMap(x=>[-1,1].flatMap(y=>[-1,1].map(z=>
  vec(h.s.x*x/2,h.s.y*y/2,h.s.z*z/2).applyQuaternion(h.q).add(h.p))))

test('the line is a closed loop without a kink',()=>{
  const a={},b={}
  for(let s=0;s<LENGTH;s+=.5){
    along(s,a);along(s+.5,b)
    const step=Math.hypot(b.x-a.x,b.z-a.z)
    assert.ok(Math.abs(step-.5)<.004,`a step of ${step} m at ${s}`)
    assert.ok(a.dx*b.dx+a.dz*b.dz>.999,`a kink at ${s}`)
  }
  along(0,a);along(LENGTH-1e-6,b)
  assert.ok(Math.hypot(a.x-b.x,a.z-b.z)<.001)
  assert.ok(Math.abs(ahead(LENGTH-5,3)-8)<1e-9&&Math.abs(onLoop(-2)-LENGTH+2)<1e-9)
  assert.ok(Math.abs(SPANS.reduce((sum,a)=>sum+a.length,0)-LENGTH)<1e-6)
})

const HALF_ROAD=7.55,PITCHED=56
test('columns and stairs stand beside the roads, never on one',()=>{
  // Distance to the nearest street of the lattice, along one axis.
  const off=v=>Math.abs(v-Math.round(v/PITCHED)*PITCHED)
  let low=0
  for(const m of steel)for(const h of m.hulls)for(const c of corners(h)){
    if(c.y>UNDERSIDE-.45)continue
    low++
    assert.ok(off(c.x)>HALF_ROAD&&off(c.z)>HALF_ROAD,`${m.id} stands on a road at ${c.x.toFixed(1)}, ${c.z.toFixed(1)}`)
  }
  assert.ok(low>900)
})

test('the steel is high enough for the tallest vehicle that drives below it',()=>{
  const cars=traffic(open),tallest=Math.max(...cars.map(c=>c.p.y+c.s.y*.5),...Object.values(fleetSizes))
  assert.ok(tallest>3,`${tallest} m`)
  // Everything above a road: nothing hangs lower than the girders.
  const off=v=>Math.abs(v-Math.round(v/PITCHED)*PITCHED)
  let lowest=Infinity
  for(const m of steel)for(const a of m.parts){
    const reach=.5*a.s.length()
    if(off(a.p.x)-reach>HALF_ROAD&&off(a.p.z)-reach>HALF_ROAD)continue
    if(m.role==='column'||m.role==='stairs')continue
    for(const c of corners(a))if(off(c.x)<HALF_ROAD||off(c.z)<HALF_ROAD)lowest=Math.min(lowest,c.y)
  }
  assert.ok(lowest>tallest+.6,`${lowest.toFixed(2)} m of room for ${tallest.toFixed(2)} m`)
})

test('line, platforms and stairs keep clear of houses, stations and the plaza',()=>{
  const {towers}=city
  assert.ok(towers.length>20)
  for(const m of steel)for(const h of m.hulls)for(const c of corners(h))for(const b of towers){
    const inside=Math.abs(c.x-b.x)<b.w/2+.3&&Math.abs(c.z-b.z)<b.d/2+.3
    assert.ok(!inside,`${m.id} runs into ${b.name??'a house'} at ${c.x.toFixed(1)}, ${c.y.toFixed(1)}, ${c.z.toFixed(1)}`)
  }
  for(const s of city.petrol??[])for(const m of steel)for(const h of m.hulls)
    assert.ok(Math.hypot(h.p.x-s.p.x,h.p.z-s.p.z)>14,`${m.id} stands in a petrol station`)
})

test('nothing on the kerb reaches into the steel or into the way of a train',()=>{
  assert.ok(city.rail.cleared>20,'nothing had to make room')
  assert.equal(open.props.length-city.props.length,city.rail.cleared)
  const place={},left=clearWay({props:city.props.slice()},steel)
  assert.equal(left.length,0)
  // Trees and lamps elsewhere stay.
  const far=o=>o.p.x<LOOP.left-30||o.p.x>LOOP.right+30||o.p.z<LOOP.top-30||o.p.z>LOOP.bottom+30
  assert.equal(city.props.filter(far).length,open.props.filter(far).length)
  along(0,place)
  assert.ok(city.props.every(o=>Math.hypot(o.p.x-place.x,o.p.z-place.z)>1.4||o.p.y>RAIL+4.2||o.p.y<3))
})

test('four stations lie on straight track, each with a platform beside both ends of a train',()=>{
  assert.equal(STATIONS.length,4)
  assert.equal(new Set(STATIONS.map(s=>s.name)).size,4)
  const place={}
  STATIONS.forEach((station,n)=>{
    for(let d=-24;d<=24;d+=4)assert.ok(!along(onLoop(station.s+d),place).curve)
    const own=steel.filter(m=>m.role==='platform'&&m.id.startsWith('p'+n))
    assert.equal(own.length,3)
    for(const d of [-20,0,20]){
      along(onLoop(station.s+d),place)
      // Two metres to the right of the rails stands the edge of a platform.
      const edge=vec(place.x-place.dz*2.4,RAIL+.75,place.z+place.dx*2.4)
      assert.ok(own.some(m=>m.hulls.some(h=>{
        const at=edge.clone().sub(h.p).applyQuaternion(quat().copy(h.q).invert())
        return Math.abs(at.x)<h.s.x/2+.1&&Math.abs(at.y)<h.s.y/2+.3&&Math.abs(at.z)<h.s.z/2+.1
      })),`no platform at ${station.name} ${d}`)
    }
  })
})

test('every member rests on others of its own structure, and the whole line is there',()=>{
  const lines=city.structures.filter(s=>s.name==='viaduct')
  assert.equal(lines.length,SPANS.length/BLOCK)
  let spans=0
  for(const {members:list} of lines){
    const ids=new Set(list.map(m=>m.id))
    assert.equal(ids.size,list.length)
    for(const m of list){
      assert.ok(m.on.every(id=>ids.has(id)),`${m.id} rests on something that is not there`)
      assert.ok(m.needs<=m.on.length&&m.mass>0&&m.hp>0)
    }
    spans+=list.filter(m=>m.role==='span').length
  }
  assert.equal(spans,PORTALS.length)
  assert.equal(open.structures.some(s=>s.name==='viaduct'),false)
})
