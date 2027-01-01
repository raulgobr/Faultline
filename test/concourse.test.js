import assert from 'node:assert/strict'
import test from 'node:test'
import {rot,vec} from '../src/game/common.js'
import {district} from '../src/game/district.js'
import {PIERS,STANDS} from '../src/game/airfield-plan.js'
import {GATES} from '../src/game/areas/concourse.js'
import {PIER,centre} from '../src/game/areas/concourse-plan.js'
import {PARK,levelAt} from '../src/game/areas/concourse-carpark.js'

// Breakwater International as it is built: what stands where, and what stays free.
const city=district({areas:['concourse']}),mine=city.structures.filter(s=>s.area==='concourse')
// Every solid box of a structure in the world, and whether a point lies in one.
const boxes=mine.flatMap(s=>{
  const q=rot(0,s.yaw??0),at=vec(s.x,s.y??0,s.z)
  return s.members.flatMap(m=>m.hulls.map(h=>({name:s.name+' '+m.id,p:h.p.clone().applyQuaternion(q).add(at),s:h.s,back:q.clone().multiply(h.q).conjugate()})))
})
const at=vec()
const hit=(x,y,z,r=0)=>boxes.filter(b=>{
  at.set(x,y,z).sub(b.p).applyQuaternion(b.back)
  return Math.abs(at.x)<b.s.x/2+r&&Math.abs(at.y)<b.s.y/2+r&&Math.abs(at.z)<b.s.z/2+r
}).map(b=>b.name)

test('the terminal keeps to its share of structures and members, and every member hangs on the ground',()=>{
  const members=mine.reduce((n,s)=>n+s.members.length,0)
  assert.ok(mine.length>=30&&mine.length<=60&&members<=700,`${mine.length} structures, ${members} members`)
  for(const s of mine){
    const held=new Set(s.members.filter(m=>!m.on.length).map(m=>m.id))
    assert.equal(new Set(s.members.map(m=>m.id)).size,s.members.length,s.name+' uses a name twice')
    for(let i=0;i<s.members.length;i++)for(const m of s.members)if(m.on.filter(id=>held.has(id)).length>=(m.needs??1))held.add(m.id)
    assert.deepEqual(s.members.filter(m=>!held.has(m.id)).map(m=>m.id),[],s.name)
  }
})

test('what carries a floor from the ground is a single post, or goes to rubble when it breaks',()=>{
  for(const s of mine)for(const m of s.members){
    if(m.on.length||!s.members.some(a=>a.on.includes(m.id)))continue
    const [h]=m.hulls
    assert.ok(m.crumbles||m.hulls.length===1&&h.s.y>Math.max(h.s.x,h.s.z)*1.7,`${s.name}: ${m.id} would go on holding up what it carried`)
  }
})

test('every stand at a pier has a free opening in the glass beside its aircraft',()=>{
  const served=STANDS.filter(s=>PIERS.some(p=>p.id===s.pier))
  assert.ok(served.length>=10)
  assert.deepEqual(GATES.map(g=>g.id).sort(),served.map(s=>s.id).sort())
  for(const g of GATES){
    const pier=PIERS.find(p=>p.id===g.pier)
    assert.equal(g.x,pier.x+g.out*PIER.half)
    assert.ok(Math.abs(g.z-g.stand.z)>=9&&g.z>pier.z0&&g.z<pier.z1,g.id)
    for(const w of [-.45,0,.45])for(const h of [.3,1.5,2.7])
      assert.deepEqual(hit(g.x,g.y+h,g.z+w*g.wide),[],`${g.id} is walled up at ${w} ${h}`)
    // Beside the opening the glass is closed.
    assert.ok(hit(g.x,g.y+1.5,g.z+g.wide/2+.5).length,g.id+' has no frame')
  }
})

test('a car finds a way without steps up to the top of the car park',()=>{
  // The height of the floor below a point that lies on the way up.
  const ground=(x,z,from)=>{
    for(let y=from;y>from-1.2;y-=.02)if(hit(x,y,z).length)return y
    return 0
  }
  const z=PARK.z+PARK.deep/2+3
  for(let n=0;n<PARK.floors;n++){
    let y=levelAt(n)
    for(let x=PARK.x-23.6;x<PARK.x+20;x+=.5){
      const next=ground(x,z,y+.5)
      assert.ok(Math.abs(next-y)<.3||!n&&next===0,`a step of ${(next-y).toFixed(2)} at ${x.toFixed(1)} on run ${n}`)
      y=Math.max(next,levelAt(n))
      assert.deepEqual(hit(x,y+1.1,z,.8),[],`something in the way at ${x.toFixed(1)} on run ${n}`)
    }
    assert.ok(Math.abs(y-levelAt(n+1))<.1,`run ${n} ends at ${y.toFixed(2)}`)
    // From there one turns onto the floor.
    for(let v=z;v>PARK.z+9;v-=.5)assert.deepEqual(hit(PARK.x+16,levelAt(n+1)+1.1,v,.7),[],`floor ${n+1} is closed at ${v}`)
  }
})

test('the doors of the train open onto the platform, and its cars are hollow',()=>{
  const train=mine.find(s=>s.name==='Airport train'),floor=train.y+.18+1.05
  for(const x of [-14.5,0,14.5])for(const d of [-4.7,0,4.7])for(const v of [-.8,0,.8,1.5,2.2])
    assert.deepEqual(hit(train.x+x+d,floor+1,train.z+v,.3),[],`car ${x}, door ${d}, ${v}`)
  assert.ok(hit(train.x+2.3,floor+1,train.z+1.44).length,'no wall between the doors')
})

test('the crowd finds the floors, the flights and the doors by their names',()=>{
  const hall=mine.filter(s=>s.name==='Breakwater International')
  assert.equal(hall.length,19)
  assert.ok(hall.every((s,i)=>Math.abs(s.x-centre(i))<.01&&s.members.some(m=>m.id.startsWith('deck'))&&s.members.some(m=>m.id==='doors')))
  assert.equal(hall.flatMap(s=>s.members).filter(m=>m.id.startsWith('flight')).length,6)
})
