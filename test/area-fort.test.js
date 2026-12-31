import test from 'node:test'
import assert from 'node:assert/strict'
import {vec,rot,H,PITCH} from '../src/game/common.js'
import {district} from '../src/game/district.js'
import {AREAS} from '../src/game/world.js'
import {areaNames} from '../src/game/areas/names.js'
import {breakTile,pruneRoof} from '../src/game/structure.js'
import {PLAIN} from '../src/game/window-holes.js'
import {exterior} from '../src/game/tower-parts.js'
import {floorPlan} from '../src/game/floor-plan.js'
import {STORE_BLAST} from '../src/game/areas/fort-works.js'

const entry=AREAS.find(a=>a.id==='fort'),half=7.5
// The district on its own: what the city has more with it than without it.
let built
function fort(){
  if(built)return built
  // Processor time, or the other work on the machine would count as well.
  const timed=build=>{const start=process.cpuUsage(),city=build(),{user,system}=process.cpuUsage(start);return [city,(user+system)/1000]}
  timed(district)      // the first one also bakes the shapes
  const [base,plain]=timed(()=>district()),[city,all]=timed(()=>district({areas:['fort']})),ms=all-plain
  const own=key=>city[key].slice(base[key]?.length??0)
  built={ms,towers:own('towers'),props:own('props'),ground:own('fixed'),structures:city.structures,parked:city.parked,
    places:city.places.filter(p=>p.area==='fort'||p.x<-440)}
  return built
}
const sizes={tank:[3.52,2.72,7.6],apc:[2.88,2.95,7.15],truck:[2.6,3,8],helicopter:[14.8,3.7,16],jet:[9.8,4.88,15.2]}

// Boxes in the world, a little smaller than the thing, so that touching is no overlap.
const slack=.16
const box=(p,s,q,of,name)=>({p,q,of,name,h:[s.x,s.y,s.z].map(v=>Math.max(.01,v*.5-slack*.5)),r:s.length()*.5,
  axes:[vec(1),vec(0,1),vec(0,0,1)].map(a=>a.applyQuaternion(q))})
function overlap(a,b){
  const d=b.p.clone().sub(a.p)
  if(d.lengthSq()>(a.r+b.r)**2)return false
  const reach=(o,n)=>o.axes.reduce((sum,axis,i)=>sum+Math.abs(axis.dot(n))*o.h[i],0)
  const apart=n=>n.lengthSq()>1e-6&&Math.abs(d.dot(n))>reach(a,n)+reach(b,n)
  if(a.axes.some(apart)||b.axes.some(apart))return false
  return !a.axes.some(u=>b.axes.some(v=>apart(u.clone().cross(v))))
}
const towerBoxes=()=>fort().towers.map(b=>box(vec(b.x,b.base+b.levels*H*.5,b.z),vec(b.w,b.levels*H,b.d),rot(),b,b.name))
const propBoxes=()=>fort().props.flatMap(o=>(o.hulls??[{p:vec(),s:o.s,q:rot()}]).map(h=>
  box(h.p.clone().applyQuaternion(o.q).add(o.p),h.s,o.q.clone().multiply(h.q??rot()),o,o.kind)))
const steelBoxes=()=>fort().structures.flatMap(s=>{
  const q=rot(0,s.yaw??0)
  return s.members.flatMap(m=>(m.hulls??[]).map(h=>
    box(h.p.clone().applyQuaternion(q).add(vec(s.x,s.y??0,s.z)),h.s,q.clone().multiply(h.q??rot()),s,s.name+' '+m.id)))
})
const vehicleBoxes=()=>fort().parked.map(v=>{
  const [w,h,d]=sizes[v.kind]
  return box(vec(v.x,.4+h*.5,v.z),vec(w,h,d),rot(0,v.yaw??0),v,v.kind+' '+v.x+','+v.z)
})
const place=b=>`${b.name} (${b.p.x.toFixed(0)}, ${b.p.z.toFixed(0)})`
function clashes(left,right){
  const list=[]
  for(const a of left)for(const b of right)if(a.of!==b.of&&overlap(a,b))list.push(place(a)+' x '+place(b))
  return list
}

test('the fort stays inside its budget and is built quickly',t=>{
  const {ms,towers,props,ground,structures,parked}=fort()
  const bays=towers.reduce((n,b)=>n+b.nx*b.nz*b.levels,0),members=structures.reduce((n,s)=>n+s.members.length,0)
  t.diagnostic(`${Math.round(ms)} ms more for the city: ${towers.length} towers with ${bays} bays, ${props.length} props, `+
    `${structures.length} structures with ${members} members, ${ground.length} ground parts, ${parked.length} vehicles`)
  assert.ok(towers.length>=8&&towers.length<=16)
  assert.ok(bays<=900)
  assert.ok(props.length>=150&&props.length<=350)
  assert.ok(structures.length>=20&&structures.length<=40)
  assert.ok(members<=500)
  assert.ok(ground.length<=6000)
  assert.equal(parked.length,26)
  assert.ok(ms<1000)
})

test('streets, the pavement beside them and the lanes of the gates stay free',()=>{
  // The lamps of the streets and the trees behind them are part of the ground.
  const mine=propBoxes().filter(b=>!(b.of.kind==='lamp'&&b.of.streetDetail))
  const boxes=[...towerBoxes(),...steelBoxes(),...mine,...vehicleBoxes()]
  const corner=b=>[-1,1].flatMap(i=>[-1,1].flatMap(j=>[-1,1].map(k=>b.axes[0].clone().multiplyScalar(i*b.h[0])
    .addScaledVector(b.axes[1],j*b.h[1]).addScaledVector(b.axes[2],k*b.h[2]).add(b.p))))
  const inWay=[]
  for(const b of boxes)for(const [axis,line,from,to] of entry.streets){
    // 2.5 m of pavement belong to the walkers.
    if(corner(b).some(p=>{
      const across=axis?p.z:p.x,along=axis?p.x:p.z
      return Math.abs(across-line*PITCH)<half+(p.y<3?2.5:0)&&along>from*PITCH-half&&along<to*PITCH+half
    }))inWay.push(place(b)+' on street '+axis+':'+line)
  }
  assert.deepEqual([...new Set(inWay)],[])
  // A lorry of 2.6 m gets through both lanes of the main gate, past the arms.
  const solid=[...steelBoxes(),...propBoxes().filter(b=>!b.of.parts.some(a=>a.color===0xb23322))]
  for(const s of [-1,1])for(let x=-512;x>-616;x-=2){
    const free=[-6.4,-5.2,-4.4,-3.8,-3.2,-2.6,-1.6,-.6,.6].some(shift=>{
      const lorry=box(vec(x,1.8,-252+s*3.9+s*(shift+3.8)*.5),vec(4,2.8,2.6),rot(),null,'lorry')
      return !solid.some(b=>overlap(lorry,b))
    })
    assert.ok(free,`lane ${s} is blocked at x=${x}`)
  }
})

test('nothing stands inside of something else and the vehicles stand free',()=>{
  const towers=towerBoxes(),steel=steelBoxes(),props=propBoxes(),vehicles=vehicleBoxes()
  assert.deepEqual(clashes(vehicles,[...towers,...steel,...props]),[])
  assert.deepEqual(clashes(towers,[...steel,...props]),[])
  assert.deepEqual(clashes(steel,props),[])
  assert.deepEqual(vehicles.flatMap((a,i)=>clashes([a],vehicles.slice(i+1))),[])
  assert.deepEqual(towers.flatMap((a,i)=>clashes([a],towers.slice(i+1))),[])
  assert.deepEqual(steel.flatMap((a,i)=>clashes([a],steel.slice(i+1))),[])
  // Fence panels meet at the corners, everything else keeps its distance.
  const loose=props.filter(b=>b.of.kind!=='fence')
  assert.deepEqual(loose.flatMap((a,i)=>clashes([a],loose.slice(i+1))),[])
})

test('every structure hangs together and every member is carried',()=>{
  for(const {name,members,y} of fort().structures){
    const ids=new Set(members.map(m=>m.id)),held=new Set()
    assert.equal(ids.size,members.length,name+' has a name twice')
    assert.ok(y>.2&&y<.3,name+' stands on the yard')
    for(let grown=true;grown;){
      grown=false
      for(const m of members){
        if(held.has(m.id))continue
        assert.ok(m.on.every(id=>ids.has(id)),name+' '+m.id)
        const count=m.on.filter(id=>held.has(id)).length
        if(m.on.length&&count<(m.needs??1))continue
        held.add(m.id)
        grown=true
      }
    }
    assert.equal(held.size,members.length,name+' has a member that nothing carries')
    for(const m of members){
      assert.ok(m.mass>0&&m.hp>0&&m.parts.length&&m.hulls.length,name+' '+m.id)
      for(const h of m.hulls)assert.ok([h.p.x,h.p.y,h.p.z,h.s.x,h.s.y,h.s.z,h.q.w].every(Number.isFinite),name+' '+m.id)
    }
  }
})

test('the places have names, and every word is on the list of signs',()=>{
  const kinds=new Set(fort().places.map(p=>p.kind))
  for(const kind of ['gate','hangars','bunkers','helipads','airstrip'])assert.ok(kinds.has(kind),kind)
  for(const word of areaNames.fort)assert.match(word,/^[A-Z0-9 +/-]{1,25}$/)
  assert.equal(new Set(areaNames.fort).size,areaNames.fort.length)
  const houses=fort().towers.map(b=>b.name)
  for(const name of ['HEADQUARTERS','MESS HALL','ALPHA HOUSE','DELTA HOUSE'])assert.ok(houses.includes(name),name)
})

test('barracks have ordinary windows at the street and a roof that comes down in bays',()=>{
  const b=fort().towers.find(b=>b.name==='ALPHA HOUSE')
  assert.ok(b.plain&&b.residential)
  for(const t of b.rows[0].tiles)for(const a of t.parts)if(a.mat>=10&&a.mat<16)assert.equal(Math.floor(a.param),64+PLAIN)
  // From afar the street storey is a panel of its own, with the same windows.
  const walls=exterior(b,true).filter(a=>a.mat>=10&&a.mat<16),low=walls.filter(a=>a.p.y<b.base+H)
  assert.ok(low.length===4&&low.every(a=>a.param===64+PLAIN&&a.s.y===H))
  assert.ok(walls.length===8&&walls.filter(a=>a.p.y>b.base+H).every(a=>a.param===65&&a.s.y===H*(b.levels-1)))
  // Each bay of the length has its own two sheets of roof.
  const middle=b.z,sheets=b.crown.filter(a=>a.shape==='fortSheet')
  assert.equal(sheets.length,b.nx*2)
  assert.ok(sheets.some(a=>a.p.z<middle)&&sheets.some(a=>a.p.z>middle))
  const sheet=sheets.find(a=>a.p.z>middle),under=a=>2*Math.abs(a.p.x-sheet.p.x)<b.dx&&2*Math.abs(a.p.z-sheet.p.z)<b.dz
  const top=b.rows.at(-1),lost=top.tiles.filter(under)
  assert.ok(lost.length&&lost.every(t=>breakTile(top,t)))
  assert.ok(pruneRoof(b,top).some(a=>a===sheet))
  assert.equal(b.crown.filter(a=>a.shape==='fortSheet').length,b.nx*2-1)
})

test('the front doors open, and behind the plain windows nobody runs a shop',()=>{
  for(const b of fort().towers){
    const plan=floorPlan(b),front=b.name==='HEADQUARTERS'?1:0
    assert.ok(plan.doors.some(d=>d.side===front),b.name+' has no door at the front')
    for(let f=0;f<b.levels;f++)assert.ok(plan.rooms(f).every(r=>r.use!=='shop'),`${b.name} sells something on storey ${f}`)
  }
})

test('one magazine that goes up takes all six along',()=>{
  const stores=fort().structures.filter(s=>s.name.startsWith('Magazine')).map(s=>{
    const m=s.members.find(m=>m.fuel),q=rot(0,s.yaw)
    assert.equal(m.fuel,STORE_BLAST)
    const boxes=m.hulls.map(h=>box(h.p.clone().applyQuaternion(q).add(vec(s.x,s.y,s.z)),h.s,q.clone(),s,s.name))
    return {name:s.name,hp:m.hp,boxes,at:boxes[0].p.clone().lerp(boxes[1].p,.5)}
  })
  assert.equal(stores.length,6)
  // The blast of steelwork-damage.js, which nothing in between keeps off.
  const gap=(p,b)=>Math.hypot(...b.axes.map((axis,i)=>Math.max(0,Math.abs(p.clone().sub(b.p).dot(axis))-b.h[i])))
  const hurt=d=>d<STORE_BLAST?100*STORE_BLAST/9.65*(1-d/STORE_BLAST)**1.4:0
  const burning=[stores[0]],left=new Set(stores.slice(1))
  for(const a of burning)for(const b of left){
    b.hp-=hurt(Math.min(...b.boxes.map(c=>gap(a.at,c))))
    if(b.hp>0)continue
    left.delete(b)
    burning.push(b)
  }
  assert.equal(left.size,0,[...left].map(s=>s.name).join(', ')+' stay whole')
})

test('two bolts at the door of one magazine blow up the whole row, and the earth stays',async t=>{
  const {yard}=await import('../tools/steel-yard.mjs')
  const {a,s,run,of}=await yard(t,fort().structures.filter(s=>s.name.startsWith('Magazine')))
  const door=s.list[0].ids.get('door').p.clone()
  a.blast(door,9.65)
  run(1)
  assert.equal(of('tankRupture').length,0)
  a.blast(door,9.65)
  run(8)
  assert.equal(of('tankRupture').length,6)
  for(const store of s.list){
    const standing=id=>store.ids.get(id).standing
    assert.ok(standing('bank'),store.name+' has lost its earth')
    for(const id of ['front','door','roof0','roof1','stock'])assert.ok(!standing(id),store.name+' '+id)
  }
  const gaps=of('tankRupture').map((e,i,all)=>i?e.at-all[i-1].at:0)
  assert.ok(gaps.some(x=>x>.04),'one after the other')
})
