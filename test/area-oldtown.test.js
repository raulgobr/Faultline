import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Arena} from '../src/game/arena.js'
import {Physics,stepSize} from '../src/game/physics.js'
import {H,MAT as M,PITCH,rot,vec} from '../src/game/common.js'
import {AREAS} from '../src/game/world.js'
import {district,intactParts} from '../src/game/district.js'
import {inscriptions} from '../src/game/labels.js'
import {floorPlan} from '../src/game/floor-plan.js'
import {exterior} from '../src/game/tower-parts.js'
import {breakTile} from '../src/game/structure.js'
import {createStructures} from '../src/game/steelwork.js'
import {oldtown} from '../src/game/areas/oldtown.js'

await Physics.ready()

const area=AREAS.find(a=>a.id==='oldtown')
const city=district({areas:['oldtown']})
const houses=city.towers.filter(b=>b.area==='oldtown')
const here=p=>p.x>462&&p.x<806&&Math.abs(p.z)<=168+7.5
const props=city.props.filter(o=>here(o.p)),{structures}=city
const words=a=>a.mat===M.SIGN?inscriptions[a.param]:null
const partsOf=b=>[...b.rows.flatMap(r=>r.tiles.flatMap(t=>t.parts)),...b.crown]
// The rectangle that a thing covers on the ground, whatever way it is turned.
function footprint({p,q,s}){
  const x=vec(s.x/2).applyQuaternion(q),y=vec(0,s.y/2).applyQuaternion(q),z=vec(0,0,s.z/2).applyQuaternion(q)
  const w=Math.abs(x.x)+Math.abs(y.x)+Math.abs(z.x),d=Math.abs(x.z)+Math.abs(y.z)+Math.abs(z.z)
  return {x0:p.x-w,x1:p.x+w,z0:p.z-d,z1:p.z+d}
}
const around=boxes=>({x0:Math.min(...boxes.map(b=>b.x0)),x1:Math.max(...boxes.map(b=>b.x1)),z0:Math.min(...boxes.map(b=>b.z0)),z1:Math.max(...boxes.map(b=>b.z1))})
// What a structure covers below three metres, wall by wall.
const standing=s=>s.members.flatMap(m=>m.parts.filter(a=>a.p.y-a.s.y/2<3)).map(a=>{
  const q=rot(0,s.yaw),p=a.p.clone().applyQuaternion(q).add(vec(s.x,0,s.z))
  return footprint({p,q:q.multiply(a.q),s:a.s})
})
const structureBox=s=>around(standing(s))
const meets=(a,b,m=0)=>a.x0<b.x1-m&&a.x1>b.x0+m&&a.z0<b.z1-m&&a.z1>b.z0+m
const boxOf=b=>({x0:b.x-b.w/2,x1:b.x+b.w/2,z0:b.z-b.d/2,z1:b.z+b.d/2})

test('the quarter keeps to its budget and is built in a moment',t=>{
  const bays=houses.reduce((n,b)=>n+b.nx*b.nz*b.levels,0),members=structures.reduce((n,s)=>n+s.members.length,0)
  const ground=city.fixed.filter(a=>here(a.p)&&a.s.x<1000).length
  assert.ok(houses.length<=16&&bays<=900,`${houses.length} buildings, ${bays} bays`)
  assert.ok(props.length<=350,`${props.length} props`)
  assert.ok(structures.length<=40&&members<=500,`${structures.length} structures, ${members} members`)
  assert.ok(ground<=6000,`${ground} ground parts`)
  assert.ok(city.parked.length<=12)
  // Processor time of this builder alone, the quickest of three, so that other
  // programs on a busy computer and the rest of the city do not count.
  let best=Infinity
  for(let i=0;i<3;i++)district({areas:[kit=>{
    const from=process.cpuUsage()
    oldtown(kit)
    const {user,system}=process.cpuUsage(from)
    best=Math.min(best,(user+system)/1000)
  }]})
  t.diagnostic(`${best.toFixed(0)} ms, ${bays} bays, ${props.length} props, ${members} members, ${ground} ground parts`)
  assert.ok(best>0&&best<300,`${best.toFixed(0)} ms`)
})

test('streets and pavements stay clear of buildings, structures and loose things',()=>{
  const roads=area.streets.map(([axis,line,from,to])=>{
    const at=line*PITCH,a=from*PITCH-7.5,b=to*PITCH+7.5
    return axis?{x0:a,x1:b,z0:at-7.5,z1:at+7.5}:{x0:at-7.5,x1:at+7.5,z0:a,z1:b}
  })
  // The bridge and the main street are one line of asphalt.
  roads.push({x0:462,x1:512,z0:-63.5,z1:-48.5})
  for(const road of roads){
    for(const b of houses)assert.ok(!meets(boxOf(b),road),`${b.name} at ${b.x}, ${b.z}`)
    for(const s of structures)assert.ok(!meets(structureBox(s),road),`${s.name} at ${s.x}, ${s.z}`)
    for(const o of props)assert.ok(!meets(footprint(o),road,.02)||o.kind==='tree',`${o.kind} at ${o.p.x}, ${o.p.z}`)
  }
})

test('no two things stand in each other',()=>{
  const solid=[...houses.map(b=>({name:b.name,boxes:[boxOf(b)]})),...structures.map(s=>({name:s.name,boxes:standing(s),open:s.name==='OLD MARKET HALL'}))]
    .map(a=>({...a,box:around(a.boxes)}))
  const touch=(a,box)=>meets(a.box,box)&&a.boxes.some(b=>meets(b,box))
  for(const [i,a] of solid.entries())for(const b of solid.slice(0,i))if(meets(a.box,b.box))for(const box of b.boxes)
    assert.ok(!touch(a,box),`${a.name} and ${b.name} at ${box.x0.toFixed(1)}, ${box.z0.toFixed(1)}`)
  for(const o of props){
    const at=footprint(o)
    for(const a of solid)assert.ok(a.open||!touch(a,at),`${o.kind} at ${o.p.x.toFixed(1)}, ${o.p.z.toFixed(1)} in ${a.name}`)
    for(const p of props)if(p!==o)assert.ok(!meets(at,footprint(p)),`${o.kind} and ${p.kind} at ${o.p.x.toFixed(1)}, ${o.p.z.toFixed(1)}`)
  }
})

test('every house can be entered from the street, and the way in is free',()=>{
  const blocks=[...houses.map(boxOf),...structures.filter(s=>s.name!=='OLD MARKET HALL').flatMap(standing),...props.filter(o=>o.kind!=='tree').map(footprint)]
  for(const b of houses){
    const plan=floorPlan(b)
    assert.ok(plan.doors.length>=1,b.name)
    assert.ok(plan.rooms(0).some(r=>r.doors.some(d=>d.street)),`${b.name}: a door leads into a room`)
    for(const door of plan.doors){
      const tile=b.rows[0].tiles[door.i*b.nz+door.j]
      assert.ok(tile.parts.some(a=>a.mat===M.GLASS&&a.param===3),`${b.name}: glass at the door`)
      const p=door.p.clone().addScaledVector(door.dir,1.5),side=vec(door.dir.z,0,-door.dir.x)
      const way=footprint({p,q:tile.slab.q,s:vec(Math.abs(side.x)*1.8+Math.abs(door.dir.x)*2,1,Math.abs(side.z)*1.8+Math.abs(door.dir.z)*2)})
      assert.ok(!blocks.some(c=>meets(way,c,.01)),`${b.name}: something stands before the door at ${door.p.x.toFixed(1)}, ${door.p.z.toFixed(1)}`)
    }
  }
})

test('all signs have words, and lanterns hang over the lane and go with their wall',()=>{
  const all=[...houses.flatMap(partsOf),...props.flatMap(o=>o.parts.concat(o.streetDetail||[])),...structures.flatMap(s=>s.members.flatMap(m=>m.parts))]
  const read=new Set(all.filter(a=>a.mat===M.SIGN).map(words))
  assert.ok(!read.has(undefined))
  for(const name of ['LANTERN QUARTER','LANTERN LANE','OLD MARKET','PALACE','BREWERY','NOODLES'])assert.ok(read.has(name),name)
  const b=houses[0],tile=b.rows[1].tiles.find(a=>a.parts.some(p=>p.mat===M.GLOW))
  const lamps=tile.parts.filter(p=>p.mat===M.GLOW)
  assert.ok(lamps.length>=3&&lamps.every(p=>p.p.y>5.4&&p.p.y<8),'they hang above people and trucks')
  assert.ok(intactParts(b).includes(lamps[0]))
  assert.ok(breakTile(b.rows[1],tile))
  assert.ok(!intactParts(b).includes(lamps[0]))
})

test('structures obey their contract: known supports, solid feet, finite parts',()=>{
  for(const s of structures){
    const ids=new Set(s.members.map(m=>m.id))
    assert.ok(ids.size===s.members.length&&s.category&&Number.isFinite(s.x+s.z+s.yaw),s.name)
    assert.ok(s.members.some(m=>!m.on.length),`${s.name} stands on the ground`)
    for(const m of s.members){
      assert.ok(m.on.every(id=>ids.has(id))&&(m.needs??1)<=Math.max(1,m.on.length),`${s.name} ${m.id}`)
      assert.ok(m.parts.length&&m.mass>0&&m.hp>0)
      assert.ok(m.parts.every(a=>Number.isFinite(a.p.x+a.p.y+a.p.z+a.s.x+a.s.y+a.s.z+a.q.w)&&Math.min(a.s.x,a.s.y,a.s.z)>0),`${s.name} ${m.id}`)
      if(!m.on.length)assert.ok(Math.min(...m.parts.map(a=>a.p.y-a.s.y/2))<.23,`${s.name} ${m.id} reaches the ground`)
    }
    // Nobody carries himself, however long the way round.
    const down=new Set()
    for(let n=0;n<s.members.length;n++)for(const m of s.members)if(m.on.every(id=>down.has(id)))down.add(m.id)
    assert.ok(down.size===s.members.length,s.name)
  }
})

test('landmarks stand by themselves, and without its foot the church tower falls',t=>{
  const a=new Arena('free',()=>{},false,{areas:['oldtown']}),still={origin:vec(562,60,20),dir:vec(0,0,-1),weapon:0,fire:false}
  t.after(()=>a.dispose())
  const all=createStructures(a),run=seconds=>{for(let i=0;i<60*seconds;i++){a.step(stepSize,still);all.step(stepSize)}}
  run(1.5)
  assert.ok(all.list.length===structures.length&&all.wrecks.size===0)
  assert.ok(all.list.every(s=>s.members.every(m=>m.standing)),'nothing comes down on its own')
  const s=all.list.find(b=>b.name==='LANTERN CHURCH'),porch=s.ids.get('porch'),spire=s.ids.get('spire')
  assert.ok(all.strike(porch,1e4,porch.c.clone().applyQuaternion(s.q).add(s.p),vec(0,0,-1)))
  run(7)
  assert.ok(['shaft','belfry','spire','vane'].every(id=>!s.ids.get(id).standing),'the whole tower goes')
  assert.ok(s.ids.get('wall11').standing&&s.ids.get('apse').standing,'the nave stays')
  assert.ok(spire.wreck?.p.y<14||!spire.wreck,'the spire lies below')
})

test('from afar every house of a row keeps its own colour',()=>{
  const b=houses.find(a=>new Set(a.tints).size===3&&a.nx===6)
  for(const far of [false,true]){
    const panels=exterior(b,far).filter(a=>a.mat===M.FACADE+b.style&&a.s.y>H),front=panels.filter(a=>a.p.z>b.z+b.d/2-1&&a.s.x>5)
    assert.ok(front.length===3)
    assert.ok(front.every(a=>b.tints[Math.round((a.p.x-a.s.x/2-b.x+b.w/2)/b.dx)]===a.color))
    assert.ok(Math.abs(front.reduce((n,a)=>n+a.s.x,0)-b.w)<.01)
  }
  const plain=city.towers.find(a=>!a.tints&&a.residential)
  assert.ok(exterior(plain,true).filter(a=>a.mat===M.FACADE+plain.style&&a.s.y>H).length===4)
})

test('a house that falls takes a piece of its neighbour with it',t=>{
  const falls=[],a=new Arena('free',()=>{},false,{areas:['oldtown']})
  t.after(()=>a.dispose())
  const row=a.city.towers.filter(b=>b.area==='oldtown'),b=row[1],beside=[row[0],row[2],row[4],row[5],row[6]]
  const alive=c=>c.rows.reduce((n,r)=>n+r.tiles.filter(k=>k.alive).length,0),before=beside.map(alive),stood=b.rows.length
  const entry={origin:vec(562,60,20),dir:vec(0,0,-1),weapon:0,fire:false}
  // Somebody blows the shops out from under it.
  const ground=b.rows[0].tiles.filter(k=>k.i<5)
  for(const tile of ground)breakTile(b.rows[0],tile)
  a.wound(b,ground,ground[0].p.clone(),'blast')
  for(let i=0;i<60*14;i++){
    const at=performance.now()
    a.step(stepSize,entry)
    if(i>5)falls.push(performance.now()-at)
  }
  const worst=falls.sort((x,y)=>y-x)[Math.floor(falls.length*.01)]
  const lost=beside.map((c,i)=>before[i]-alive(c))
  t.diagnostic(`storeys ${stood} to ${b.rows.length}, bays lost next door ${lost.join(' ')}, slow steps ${worst.toFixed(1)} ms`)
  assert.ok(b.rows.length<stood,'the house came down')
  assert.ok(lost.some(n=>n>0),'its neighbours were hit')
})
