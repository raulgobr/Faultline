import assert from 'node:assert/strict'
import {test} from 'node:test'
import {rot,vec} from '../src/game/common.js'
import {district} from '../src/game/district.js'
import {LANES,RUNWAYS,STANDS,SIZES} from '../src/game/airfield-plan.js'
import {CAB} from '../src/game/areas/cargo-tower.js'
import {TOWER} from '../src/game/areas/cargo-plan.js'

// Cargo City as it is built, without physics: its size, the lanes it has to leave free,
// and whether the tower sees what it controls.
const city=district({areas:['cargo']})
const own=list=>list.filter(o=>o.area==='cargo'),structures=own(city.structures),towers=own(city.towers)
// Every solid box as a rectangle seen from above, with its highest point.
function footprint(name,p,s,q){
  const x=vec(1).applyQuaternion(q),y=vec(0,1).applyQuaternion(q),z=vec(0,0,1).applyQuaternion(q)
  const r=k=>(Math.abs(x[k])*s.x+Math.abs(y[k])*s.y+Math.abs(z[k])*s.z)*.5
  return {name,x:p.x,z:p.z,w:r('x'),d:r('z'),top:p.y+r('y')}
}
const boxes=towers.map(b=>({name:b.name??'house',x:b.x,z:b.z,w:b.w*.5,d:b.d*.5,top:b.top}))
for(const s of structures){
  const q=rot(0,s.yaw??0),at=vec(s.x,s.y??0,s.z)
  for(const m of s.members)for(const h of m.hulls)boxes.push(footprint(s.name+'/'+m.id,h.p.clone().applyQuaternion(q).add(at),h.s,q.clone().multiply(h.q)))
}

test('Cargo City keeps to the size of a district, and every part of it stands on something',()=>{
  const members=structures.reduce((n,s)=>n+s.members.length,0)
  assert.ok(structures.length>25&&structures.length<=40,structures.length+' structures')
  assert.ok(members<=500,members+' members')
  assert.ok(towers.length<=14&&towers.reduce((n,b)=>n+b.nx*b.nz*b.levels,0)<=700)
  assert.ok(own(city.parked).length<=10)
  const props=city.props.filter(o=>o.p.x<-300&&o.p.z>546&&o.p.z<930&&!['lamp','tree'].includes(o.kind))
  // With the equipment that the airfield keeps beside the freight stands.
  assert.ok(props.length>120&&props.length<=340,props.length+' props')
  for(const s of structures){
    const ids=new Set(s.members.map(m=>m.id))
    assert.equal(ids.size,s.members.length,s.name+' has a name twice')
    for(const m of s.members){
      assert.ok(m.hulls.length,s.name+'/'+m.id+' can be walked through')
      for(const id of m.on??[])assert.ok(ids.has(id),`${s.name}/${m.id} stands on ${id}, which does not exist`)
      const low=Math.min(...m.hulls.map(h=>h.p.y-h.s.y*.5))
      assert.ok(m.on?.length||low<1.2,`${s.name}/${m.id} hangs ${low.toFixed(1)} m above the ground`)
    }
  }
})

test('no wing of a rolling airliner touches anything of Cargo City',()=>{
  const lanes=LANES.filter(l=>['F','F1','F2','H1','H2'].includes(l.id))
  assert.equal(lanes.length,5)
  // Wheels need the lane itself, the wing of a wide one 30 m to each side above 4.6 m.
  const wide=SIZES.wide[1]*.5
  for(const b of boxes)for(const l of lanes){
    const across=Math.abs((l.axis?b.z:b.x)-l.at)-(l.axis?b.d:b.w),along=l.axis?b.x:b.z,half=l.axis?b.w:b.d
    if(along+half<l.from||along-half>l.to)continue
    assert.ok(across>12,`${b.name} stands on lane ${l.id}`)
    // The gates of the hangars are where a lane ends.
    if(b.top>4.6&&!(l.id[0]==='H'&&b.z<760))assert.ok(across>wide-8,`${b.name}, ${b.top.toFixed(0)} m high, is ${across.toFixed(0)} m from the middle of ${l.id}`)
  }
  // On F3 stands a freighter of Cargo City itself.
  for(const s of STANDS.filter(s=>s.cargo&&s.id!=='F3'))for(const b of boxes){
    const [long,span]=SIZES[s.size]
    assert.ok(Math.abs(b.x-s.x)-b.w>span*.5-9||Math.abs(b.z-s.z)-b.d>long*.5-1,`${b.name} stands where a plane parks at ${s.id}`)
    // Pushed back to z=844 its tail reaches over the south edge of the apron.
    const far=844+long*.5
    assert.ok(b.top<2.5||b.z<800||b.z-b.d>far||Math.abs(b.x-s.x)-b.w>3,`${b.name} is hit by the tail of a plane from ${s.id}`)
  }
})

test('the control tower sees both runways over all roofs',()=>{
  const eye=[TOWER.x,CAB+2,TOWER.z]
  assert.ok(city.flightTower&&city.structures.includes(city.flightTower),'nobody finds the tower')
  assert.ok(CAB>70&&CAB<85)
  for(const r of RUNWAYS)for(const x of [r.x0,-460,0,460,r.x1])for(const b of boxes){
    if(b.name.startsWith('Tower/'))continue
    // Where the line of sight crosses the box, seen from above.
    const dx=x-eye[0],dz=r.z-eye[2]
    for(const t of [(b.z-b.d-eye[2])/dz,(b.z-eye[2])/dz,(b.z+b.d-eye[2])/dz]){
      if(t<=0||t>=1||Math.abs(eye[0]+dx*t-b.x)>b.w)continue
      assert.ok(eye[1]*(1-t)>b.top,`${b.name} hides the ${r.id} runway at x=${x}`)
    }
  }
})

test('the old airliners are open where they have been cut',()=>{
  const cut=structures.filter(s=>s.name==='Cut airliner'||s.name==='Old airliner in pieces'),hull=new Set(['nose','front','middle','rear','tail'])
  assert.equal(cut.length,2)
  for(const s of cut)for(const m of s.members)if(hull.has(m.id))assert.ok(m.parts.some(a=>a.shape==='airTorn'),s.name+'/'+m.id+' is closed')
})
