import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Arena} from '../src/game/arena.js'
import {Physics,stepSize} from '../src/game/physics.js'
import {district} from '../src/game/district.js'
import {MAT,PITCH,vec} from '../src/game/common.js'
import {AREAS} from '../src/game/world.js'
import {BOX} from '../src/game/areas/docks-stacks.js'

await Physics.ready()

const area=AREAS.find(a=>a.id==='docks'),ROAD=7.5
const eye=vec(-600,1.7,2),dir=vec(0,0,-1)
const run=(arena,seconds,seen=()=>{})=>{
  for(let i=0;i<seconds/stepSize;i++){arena.step(stepSize,{origin:eye,dir,weapon:0,fire:false});seen(i)}
}
const harbor=t=>{
  const arena=new Arena('free',()=>{},false,{areas:['docks']})
  t.after(()=>arena.dispose())
  return arena
}
const boxes=arena=>arena.objects.filter(o=>o.kind==='container')
const moving=arena=>[...arena.active].filter(o=>o.body&&!o.body.isSleeping()).length

// The box around something on the ground, seen from above.
function footprint({p,s,q}){
  const x=vec(1,0,0).applyQuaternion(q),y=vec(0,1,0).applyQuaternion(q),z=vec(0,0,1).applyQuaternion(q)
  const hx=(Math.abs(x.x)*s.x+Math.abs(y.x)*s.y+Math.abs(z.x)*s.z)*.5,hz=(Math.abs(x.z)*s.x+Math.abs(y.z)*s.y+Math.abs(z.z)*s.z)*.5
  const hy=(Math.abs(x.y)*s.x+Math.abs(y.y)*s.y+Math.abs(z.y)*s.z)*.5
  return {x0:p.x-hx,x1:p.x+hx,z0:p.z-hz,z1:p.z+hz,y0:p.y-hy,y1:p.y+hy}
}
const over=(a,b,slack=0)=>a.x0<b.x1-slack&&a.x1>b.x0+slack&&a.z0<b.z1-slack&&a.z1>b.z0+slack
const roads=area.streets.map(([axis,line,from,to])=>axis?
  {x0:from*PITCH-ROAD,x1:to*PITCH+ROAD,z0:line*PITCH-ROAD,z1:line*PITCH+ROAD}:
  {x0:line*PITCH-ROAD,x1:line*PITCH+ROAD,z0:from*PITCH-ROAD,z1:to*PITCH+ROAD})
// The road from the last street to the bridge.
roads.push({x0:-504,x1:-462,z0:PITCH-ROAD,z1:PITCH+ROAD})

test('the harbour stays within the budget of a district and is laid out quickly',t=>{
  district({areas:['docks']})
  const start=performance.now(),plain=district({areas:[]}),middle=performance.now(),city=district({areas:['docks']}),end=performance.now()
  const cost=end-middle-(middle-start)
  t.diagnostic(`the district adds ${cost.toFixed(0)} ms`)
  const towers=city.towers.filter(b=>b.area==='docks'),members=city.structures.flatMap(s=>s.members)
  const mine=city.props.filter(o=>o.p.x<-462&&o.kind!=='lamp'&&o.kind!=='tree')
  assert.ok(towers.length<=16&&towers.reduce((n,b)=>n+b.nx*b.nz*b.levels,0)<=900)
  assert.ok(mine.length<=350,mine.length+' props')
  assert.ok(city.structures.length<=40&&members.length<=500)
  assert.ok(city.fixed.length-plain.fixed.length<=6000)
  assert.ok(city.parked.length<=12)
  assert.ok(cost<900,'took '+cost.toFixed(0)+' ms')
  for(const name of ['CUSTOMS HOUSE','WAREHOUSES','CONTAINER YARD','CRANE 1'])assert.ok(city.places.some(a=>a.name===name),name)
})

test('nothing stands on the streets, in a wall or in something else',()=>{
  const city=district({areas:['docks']}),towers=city.towers.filter(b=>b.area==='docks')
    .map(b=>({x0:b.x-b.w/2,x1:b.x+b.w/2,z0:b.z-b.d/2,z1:b.z+b.d/2,what:b.name}))
  const solid=[]
  for(const o of city.props)if(o.p.x<-462&&o.kind!=='tree')
    for(const h of o.kind==='lamp'?[{p:vec(),s:vec(.46,8,.46),q:o.q.clone().identity()}]:o.hulls??[{p:vec(),s:o.s,q:o.q.clone().identity()}])
      solid.push({...footprint({p:h.p.clone().applyQuaternion(o.q).add(o.p),s:h.s,q:o.q.clone().multiply(h.q)}),what:o.kind,o})
  for(const s of city.structures)for(const m of s.members)for(const h of m.hulls)
    solid.push({...footprint({p:h.p.clone().add(vec(s.x,.22,s.z)),s:h.s,q:h.q}),what:s.name+' '+m.id,o:s})
  // Lorries pass below whatever hangs higher than this.
  for(const a of solid)if(a.y0<4.6)for(const r of roads)assert.ok(!over(a,r),a.what+' stands on a street')
  for(const a of towers)for(const r of roads)assert.ok(!over(a,r),a.what+' stands on a street')
  for(const a of solid)for(const b of towers)assert.ok(!over(a,b,.02)||a.y0>8,a.what+' stands in '+b.what)
  for(const [i,a] of solid.entries())for(const b of solid.slice(i+1))
    assert.ok(a.o===b.o||!over(a,b,.03)||a.y0>b.y1-.06||b.y0>a.y1-.06,a.what+' stands in '+b.what)
})

test('a column of containers comes apart at the one that was hit, tumbles and comes to rest',t=>{
  const arena=harbor(t)
  run(arena,.5)
  assert.equal(arena.active.size,0,'a yard that nobody touches keeps nothing awake')
  const column=arena.city.stacks.find(o=>o.tiers.length===4&&o.p.x>-662&&o.p.x<-535),at=column.p.clone(),before=arena.objects.length
  column.touch=1.4*BOX.high
  arena.activate(column)
  const all=boxes(arena)
  assert.equal(all.length,4)
  assert.equal(arena.objects.length,before+3)
  assert.ok(Math.abs(column.p.y-(.22+1.5*BOX.high))<.01,'the object that was hit goes on as the second tier')
  assert.deepEqual(all.sort((a,b)=>a.p.y-b.p.y).map(o=>o.active),[false,true,true,true])
  arena.kick(column,vec(0,0,1).applyQuaternion(column.q).multiplyScalar(column.mass*9),column.p.clone())
  let fell=0
  run(arena,14,()=>{fell=Math.max(fell,...all.map(o=>Math.hypot(o.p.x-at.x,o.p.z-at.z)))})
  assert.ok(fell>1.5,'it slid '+fell.toFixed(1)+' m')
  assert.equal(moving(arena),0,'all of them lie still')
  for(const o of all)assert.ok(o.p.y>.9&&o.p.y<12,'lies on the ground or on another one, not at '+o.p.y.toFixed(1))
})

test('a blast loosens every container that it reaches and leaves the others in their columns',t=>{
  const arena=harbor(t),{stacks}=arena.city
  run(arena,.2)
  const total=()=>arena.objects.reduce((n,o)=>n+(o.tiers?.length??(o.kind==='container'?1:0)),0),before=total(),columns=stacks.length
  const target=stacks.filter(o=>o.tiers.length>=4&&o.p.x>-662&&o.p.x<-535)[5]
  arena.blast(target.p.clone().setY(3),7)
  assert.equal(total(),before,'no container is lost or made twice')
  assert.ok(stacks.length<columns&&stacks.length>columns-30,columns-stacks.length+' columns came apart')
  assert.ok(boxes(arena).filter(o=>o.active).length>5)
  run(arena,12)
  assert.equal(moving(arena),0)
})

test('containers that rub against a column do not set off the whole yard',t=>{
  const arena=harbor(t)
  run(arena,.2)
  const column=arena.city.stacks.find(o=>o.tiers.length>=3)
  arena.collision(column,{kind:'container'},column.p.clone(),vec(1,0,0),1.6,12,{})
  assert.ok(column.tiers&&!column.active,'twelve kilojoules are a nudge')
  arena.collision(column,{kind:'container'},column.p.clone(),vec(1,0,0),6,180,{})
  assert.ok(!column.tiers&&column.active,'a container that falls on it is not')
})

test('a wagon that is set loose drops the container that it carries',t=>{
  const arena=harbor(t)
  run(arena,.2)
  const wagon=arena.objects.find(o=>o.kind==='wagon'&&o.above),load=wagon.above
  arena.activate(wagon)
  assert.ok(load.active&&load.kind==='container')
  assert.ok(wagon.above===null)
})

test('the containers are drawn as steel boxes, each with its own paint',()=>{
  const city=district({areas:['docks']}),paints=new Set()
  for(const o of city.stacks)for(const a of o.tiers){
    assert.equal(a.parts[0].mat,MAT.FAR)
    assert.equal(Math.floor(a.parts[0].param),13)
    paints.add(a.parts[0].color)
  }
  assert.ok(paints.size>100,'faded in '+paints.size+' ways')
})
