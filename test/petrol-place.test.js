import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Arena} from '../src/game/arena.js'
import {Crowd} from '../src/game/crowd.js'
import {DustFeed} from '../src/game/dust-feed.js'
import {Effects} from '../src/game/effects.js'
import {inscriptions} from '../src/game/labels.js'
import {Physics,stepSize as dt} from '../src/game/physics.js'
import {MAT,vec} from '../src/game/common.js'
import {onNorthbank} from '../src/game/world.js'

await Physics.ready()
const flat=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
const over=(o,p,margin=0)=>{
  const c=1-2*o.q.y*o.q.y,s=2*o.q.w*o.q.y,dx=p.x-o.p.x,dz=p.z-o.p.z
  return Math.abs(dx*c-dz*s)<o.s.x*.5+margin&&Math.abs(dx*s+dz*c)<o.s.z*.5+margin
}

test('stations stand near the start, on the waterfront and on Northbank, clear of everything else',t=>{
  const a=new Arena('free',()=>{},true)
  t.after(()=>a.dispose())
  const {city,petrol,cars}=a,start=vec(3,66,96)
  assert.equal(petrol.length,3)
  assert.equal(new Set(petrol.map(s=>s.name)).size,3)
  assert.ok(petrol.some(s=>s.p.distanceTo(start)<160))
  assert.ok(petrol.some(s=>onNorthbank(s.p.x,s.p.z)))
  for(const s of petrol){
    const guests=cars.filter(c=>flat(c.p,s.p)<16&&!c.speed)
    assert.ok(guests.length>=1&&guests.length<=3,`${s.name}: ${guests.length} cars`)
    assert.equal(guests.filter(c=>c.kind==='tanker').length,s===petrol[0]?1:0)
    // Pumps, shop and board: nothing of the city stands in them.
    const solid=s.pieces.filter(o=>o.role!=='canopy')
    for(const o of [...city.props,...cars])if(flat(o.p,s.p)<45){
      assert.ok(!solid.some(piece=>over(piece,o.p,.2)),`${o.kind} stands in ${s.name}`)
    }
    for(const b of city.towers)assert.ok(Math.abs(b.x-s.tank.x)>b.w*.5+9||Math.abs(b.z-s.tank.z)>b.d*.5+9,'a tower stands over the tanks')
    // Traffic keeps to its lanes, which never cross a lot.
    for(const c of cars)if(c.speed)assert.ok(!solid.some(piece=>over(piece,c.p,2)),'a lane leads through the station')
    // Every sign on it has its text, and glazing, light and price board exist.
    const parts=s.pieces.flatMap(o=>[...o.parts,...o.streetDetail])
    assert.ok(parts.filter(p=>p.mat===MAT.SIGN).every(p=>inscriptions[p.param]),'a sign without a text')
    assert.ok(parts.filter(p=>p.mat===MAT.GLOW).length>12)
  }
})

test('drivers wait beside their cars, walkers go around the shop, and everybody runs from a burning pump',t=>{
  const a=new Arena('free',(kind,p,s,dir,obj)=>a.crowd?.event(kind,p,s,dir,obj))
  t.after(()=>a.dispose())
  const crowd=a.crowd=new Crowd(a),s=a.petrol[0],eye=vec(-60,3,150)
  const own=crowd.people.filter(p=>s.drivers.some(d=>flat(d.p,p.p)<.2))
  assert.equal(own.length,s.drivers.length)
  for(const p of own){
    const car=a.cars.filter(c=>!c.speed).sort((x,y)=>flat(x.p,p.p)-flat(y.p,p.p))[0]
    assert.ok(!over(car,p.p,.15)&&flat(car.p,p.p)<7,'a driver stands in the car')
    assert.ok(!s.pieces.some(o=>o.role!=='canopy'&&over(o,p.p,.2)),'a driver stands in the station')
  }
  const at=own.map(p=>p.p.clone())
  const step=n=>{for(let i=0;i<n;i++){a.step(dt,{origin:eye,dir:vec(0,0,1)});crowd.step(dt,eye)}}
  step(90)
  assert.ok(own.every((p,i)=>flat(p.p,at[i])<.3),'a driver walks away from the pump')
  assert.ok(crowd.occupied(s.shop,.3)&&crowd.occupied(s.pieces.find(o=>o.role==='pump').p,.3))
  a.activate(s.pieces.filter(o=>o.role==='pump')[0])
  s.due=a.time+30
  step(150)
  assert.ok(own.filter(p=>p.dead||p.panic>0&&flat(p.p,s.p)>4).length>=own.length-1,'the drivers stay at the fire')
})

test('petrol burns in black smoke for a minute, and its blast raises little pale dust',t=>{
  const a=new Arena('free',()=>{},true),fx=new Effects(),feed=new DustFeed(),eye=vec(-60,3,150)
  t.after(()=>a.dispose())
  assert.equal(fx.torches.length,0)
  const s=a.petrol[0],p=s.tank.clone().setY(1.3),jet={p:s.pieces[0].p.clone().setY(.4),dir:vec(0,1,0),station:s,out:false}
  fx.emit('petrolBurn',jet.p,6,eye,jet.dir,jet)
  for(let i=0;i<60;i++)fx.step(dt,a)
  assert.equal(fx.torches.length,1)
  assert.ok(fx.sprites.length>20)
  jet.out=true
  fx.step(dt,a)
  assert.equal(fx.torches.length,0)
  fx.emit('petrolBlast',p,22,eye,null,s)
  fx.emit('blast',p,13,eye)
  const dark=c=>(c>>16&255)<80
  assert.ok(fx.sprites.filter(o=>o.burn).length>60&&fx.sprites.filter(o=>o.burn).every(o=>dark(o.color)))
  assert.ok(fx.fires.filter(f=>f.oil).length>=3)
  const pool=fx.fires.reduce((m,f)=>f.r>m.r?f:m)
  assert.ok(pool.fuel>50&&pool.r>=1.3,'no fire that people see from afar')
  // The dust of an ordinary blast, then the same blast over burning tanks.
  const raised=fuel=>{
    const f=new DustFeed()
    if(fuel)f.event('petrolBlast',p,22)
    f.event('blast',p,13);f.event('excavate',p,8.6)
    let pale=0,heat=0
    for(let i=0;i<60;i++)f.step(dt,{})
    for(const e of f.queue){pale+=(1-(e.dark??0))*e.density*e.size[0]*e.size[1]*e.size[2];heat+=e.heat??0}
    return {pale,heat}
  }
  const plain=raised(false),petrol=raised(true)
  assert.ok(petrol.pale<plain.pale*.5&&petrol.heat<plain.heat*.5,`${petrol.pale} ${plain.pale}`)
  assert.equal(feed.petrol,null)
})
