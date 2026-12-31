import test from 'node:test'
import assert from 'node:assert/strict'
import {district} from '../src/game/district.js'
import {AREAS} from '../src/game/world.js'
import {MAT,rot,vec} from '../src/game/common.js'
import {inscriptions} from '../src/game/labels.js'
import {pruneRoof} from '../src/game/roof-support.js'
import {forms,timberHouse} from '../src/game/areas/hills-houses.js'
import {hills} from '../src/game/areas/hills.js'

// Fernhill, the suburb: what it costs, that everything has its place, and that
// houses, mast and tower are made of members that carry each other.
const area=AREAS.find(a=>a.id==='hills')
const city=district({areas:[hills]})
// The same shore with nothing but its streets, lamps and lawns.
const bare=district({areas:[()=>{}]})
const towers=city.towers.filter(b=>b.area==='hills')
const named=name=>city.structures.filter(s=>s.name===name)
const members=city.structures.flatMap(s=>s.members)

const roads=area.streets.map(([axis,line,from,to])=>{
  const across=[line*56-7.5,line*56+7.5],along=[from*56-7.5,to*56+7.5],[x,z]=axis?[along,across]:[across,along]
  return {x0:x[0],x1:x[1],z0:z[0],z1:z[1]}
})
const touches=(a,b,gap=0)=>a.x1>b.x0+gap&&a.x0<b.x1-gap&&a.z1>b.z0+gap&&a.z0<b.z1-gap
// What each member covers. The wires of a line may cross a street in the air.
function plotOf(s,m){
  const turn=rot(0,s.yaw??0),box={owner:s,name:`${s.name} ${m.id}`,x0:Infinity,x1:-Infinity,z0:Infinity,z1:-Infinity}
  for(const h of m.hulls)for(let k=0;k<8;k++){
    const p=vec((k&1?1:-1)*h.s.x/2,(k&2?1:-1)*h.s.y/2,(k&4?1:-1)*h.s.z/2).applyQuaternion(h.q).add(h.p).applyQuaternion(turn)
    box.x0=Math.min(box.x0,p.x+s.x);box.x1=Math.max(box.x1,p.x+s.x)
    box.z0=Math.min(box.z0,p.z+s.z);box.z1=Math.max(box.z1,p.z+s.z)
  }
  return box
}
const plots=[...city.structures.flatMap(s=>s.members.filter(m=>!m.wire).map(m=>plotOf(s,m))),
  ...towers.map(b=>({owner:b,name:b.name,x0:b.x-b.w/2,x1:b.x+b.w/2,z0:b.z-b.d/2,z1:b.z+b.d/2}))]

// What the builder makes is what loading costs. Milliseconds would only tell how busy
// the machine is.
test('Fernhill keeps to the budget of a district',t=>{
  const count=lists=>[...new Set(lists)].reduce((sum,list)=>sum+list.length,0),own=city.props.slice(bare.props.length)
  const made={props:own.length,ground:city.fixed.length-bare.fixed.length,panels:count(members.map(m=>m.parts)),
    solids:count(members.map(m=>m.hulls)),trimmings:count(own.map(o=>o.parts)),structures:city.structures.length,members:members.length}
  t.diagnostic(Object.entries(made).map(([name,n])=>`${n} ${name}`).join(', '))
  for(const [name,most] of [['props',350],['ground',900],['panels',5600],['solids',700],['trimmings',2400],['structures',60],['members',650]])
    assert.ok(made[name]<=most,`${made[name]} ${name}, at most ${most}`)
  assert.ok(towers.length<=16&&towers.reduce((sum,b)=>sum+b.nx*b.nz*b.levels,0)<=900)
  assert.ok(named('House').length+towers.filter(b=>b.name==='House').length>=40,'about forty houses')
})
test('the timber houses share the panels of a dozen models',()=>{
  const lists=new Set(named('House').flatMap(s=>s.members.filter(m=>m.id!=='shed').map(m=>m.parts)))
  assert.ok(named('House').length>30)
  assert.ok(lists.size<=12*16,`${lists.size} different panels`)
  assert.ok(timberHouse('cottage','white')===timberHouse('cottage','white'))
})
test('no house, tower or tree stands on a street of Fernhill',()=>{
  for(const p of plots)assert.ok(!roads.some(r=>touches(p,r)),`${p.name} at ${p.x0.toFixed(0)}, ${p.z0.toFixed(0)}`)
  for(const o of city.props.slice(bare.props.length))
    assert.ok(!roads.some(r=>o.p.x>r.x0&&o.p.x<r.x1&&o.p.z>r.z0&&o.p.z<r.z1),`${o.kind} at ${o.p.x.toFixed(0)}, ${o.p.z.toFixed(0)}`)
})
test('nothing in Fernhill is built into something else',()=>{
  plots.forEach((a,i)=>{
    for(const b of plots.slice(0,i))if(a.owner!==b.owner)assert.ok(!touches(a,b,.05),`${a.name} and ${b.name} at ${a.x0.toFixed(0)}, ${a.z0.toFixed(0)}`)
  })
  for(const o of city.props)if(o.kind==='tree'||o.kind==='lamp'){
    const b=plots.find(b=>o.p.x>b.x0&&o.p.x<b.x1&&o.p.z>b.z0&&o.p.z<b.z1)
    assert.ok(!b,`a ${o.kind} in ${b?.name} at ${o.p.x.toFixed(0)}, ${o.p.z.toFixed(0)}`)
  }
})
test('every member rests on others that lead to the ground',()=>{
  for(const s of city.structures){
    const ids=new Map(s.members.map(m=>[m.id,m])),held=new Set()
    assert.equal(ids.size,s.members.length,s.name)
    for(let grown=true;grown;){
      grown=false
      for(const m of s.members){
        const on=m.on??[]
        assert.ok(on.every(id=>ids.has(id)),`${s.name}: ${m.id}`)
        if(held.has(m.id)||on.length&&on.filter(id=>held.has(id)).length<(m.needs??1))continue
        held.add(m.id)
        grown=true
      }
    }
    assert.equal(held.size,s.members.length,`${s.name} would fall at the first touch`)
  }
})
test('every form of house has a door to the street, windows and a roof on two walls',()=>{
  for(const name of Object.keys(forms)){
    const {members}=timberHouse(name,'white'),of=id=>members.find(m=>m.id===id)
    assert.ok(members.length>=12&&members.length<=16,`${name}: ${members.length}`)
    for(const id of ['roofL','roofR','roofBL','roofBR'])assert.ok(of(id).needs===2&&of(id).on.length>2,`${name} ${id}`)
    assert.ok(members.every(m=>m.mass<3),`${name} is of timber`)
    assert.ok(of('fl').parts.some(a=>a.mat===MAT.GLASS)&&of('porch'))
    for(const m of members)for(const a of m.parts)
      assert.ok(Number.isFinite(a.p.x+a.p.y+a.p.z+a.q.w)&&Math.min(a.s.x,a.s.y,a.s.z)>0,`${name} ${m.id}`)
  }
})
test('a brick house has a pitched roof that goes with the storey below it',()=>{
  const b=towers.find(b=>b.name==='House'),row=b.rows[b.levels-1],all=b.crown.length
  assert.ok(b.pitched&&!b.head,'no stair house on the ridge')
  assert.ok(Math.max(...b.crown.map(a=>a.p.y))>b.top+2.5)
  row.tiles[0].alive=false
  row.scar=1
  const loose=pruneRoof(b,row)
  assert.ok(loose.length>3&&loose.length+b.crown.length===all)
  assert.ok(b.crown.length>all/3,'the rest of the roof stays')
})
test('the signs of Fernhill can be read and its places have names',()=>{
  const words=['FERNHILL','DINER','HARDWARE','FERNHILL SCHOOL','WELCOME TO'].map(text=>inscriptions.indexOf(text))
  assert.ok(words.every(at=>at>=0))
  const signs=members.flatMap(m=>m.parts).filter(a=>a.mat===MAT.SIGN)
  assert.ok(signs.length>10)
  const places=city.places.filter(p=>p.area==='hills')
  assert.ok(['Fernhill church','Fernhill shops','Fernhill school','Water tower','Television mast'].every(name=>places.some(p=>p.name===name)))
  assert.ok(places.filter(p=>p.kind==='crowd').length>=3)
})
test('no parked car stands in a house, a tree or on a street',()=>{
  const cars=city.yards.flatMap(y=>y.customers).map(({p,turn,kind})=>{
    const along=Math.abs(Math.sin(turn))>.5,w=along?2.3:.95,d=along?.95:2.3
    return {name:`${kind} at ${p.x.toFixed(0)},${p.z.toFixed(0)}`,x0:p.x-w,x1:p.x+w,z0:p.z-d,z1:p.z+d}
  })
  const solid=[...city.structures.flatMap(s=>s.members.filter(m=>!m.wire&&!/roof/i.test(m.id)).map(m=>plotOf(s,m))),
    ...towers.map(b=>({name:b.name,x0:b.x-b.w/2,x1:b.x+b.w/2,z0:b.z-b.d/2,z1:b.z+b.d/2})),
    ...city.props.map(o=>({name:o.kind,x0:o.p.x-.3,x1:o.p.x+.3,z0:o.p.z-.3,z1:o.p.z+.3})),...roads.map(r=>({name:'street',...r}))]
  const hits=cars.flatMap(c=>solid.filter(b=>touches(c,b)).map(b=>`${c.name}: ${b.name}`))
  assert.equal(hits.length,0,hits.slice(0,6).join(' | '))
  assert.ok(cars.length>=20&&cars.length<=30,cars.length+' cars')
  for(let i=0;i<cars.length;i++)for(let j=0;j<i;j++)assert.ok(!touches(cars[i],cars[j]),`${cars[i].name} and ${cars[j].name}`)
})
