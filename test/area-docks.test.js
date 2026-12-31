import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Arena} from '../src/game/arena.js'
import {Physics,stepSize} from '../src/game/physics.js'
import {district} from '../src/game/district.js'
import {MAT,PITCH,vec} from '../src/game/common.js'
import {AREAS} from '../src/game/world.js'
import {BOX} from '../src/game/areas/docks-stacks.js'
import {createBerths} from '../src/game/areas/docks-ship.js'
import {advanceFleet} from '../src/game/fleet-motion.js'
import {strikeBoat} from '../src/game/boat-damage.js'
import {yard} from '../tools/steel-yard.mjs'

await Physics.ready()

const area=AREAS.find(a=>a.id==='docks'),ROAD=7.5
const eye=vec(-600,1.7,2),dir=vec(0,0,-1)
const run=(arena,seconds)=>{
  for(let i=0;i<seconds/stepSize;i++)arena.step(stepSize,{origin:eye,dir,weapon:0,fire:false})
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
  // Seconds of the processor: other work on the machine does not count.
  const clock=()=>{const {user,system}=process.cpuUsage();return (user+system)/1000}
  district({areas:['docks']})
  const start=clock(),plain=district({areas:[]}),middle=clock(),city=district({areas:['docks']}),end=clock()
  const cost=end-middle-(middle-start)
  t.diagnostic(`the district adds ${cost.toFixed(0)} ms`)
  const towers=city.towers.filter(b=>b.area==='docks'),members=city.structures.flatMap(s=>s.members)
  const mine=city.props.filter(o=>o.p.x<-462&&o.kind!=='lamp'&&o.kind!=='tree')
  assert.ok(towers.length<=16&&towers.reduce((n,b)=>n+b.nx*b.nz*b.levels,0)<=900)
  assert.ok(mine.length<=350,mine.length+' props')
  assert.ok(city.structures.length<=40&&members.length<=500)
  assert.ok(city.fixed.length-plain.fixed.length<=6000)
  assert.ok(city.parked.length<=12)
  assert.ok(cost<1200,'took '+cost.toFixed(0)+' ms')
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
    solid.push({...footprint({p:h.p.clone().add(vec(s.x,s.y??0,s.z)),s:h.s,q:h.q}),what:s.name+' '+m.id,o:s})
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
  // One at the edge of its block, so that there is room to fall on one side.
  const beside=(o,side)=>arena.city.stacks.some(a=>a!==o&&Math.abs(a.p.z-o.p.z)<2&&(a.p.x-o.p.x)*side>0&&(a.p.x-o.p.x)*side<7)
  const [column,side]=arena.city.stacks.filter(o=>o.tiers.length===4&&o.p.x>-662&&o.p.x<-535)
    .flatMap(o=>[-1,1].map(s=>[o,s])).find(([o,s])=>!beside(o,s))
  const at=column.p.clone(),before=arena.objects.length
  column.touch=1.4*BOX.high
  arena.activate(column)
  const all=boxes(arena)
  assert.equal(all.length,4)
  assert.equal(arena.objects.length,before+3)
  assert.ok(Math.abs(column.p.y-(.22+1.5*BOX.high))<.01,'the object that was hit goes on as the second tier')
  assert.deepEqual(all.sort((a,b)=>a.p.y-b.p.y).map(o=>o.active),[false,true,true,true])
  const top=all[3],height=top.p.y
  arena.kick(column,vec(side*column.mass*20,0,0),column.p.clone())
  run(arena,14)
  assert.ok(Math.hypot(column.p.x-at.x,column.p.z-at.z)>1.5,'the second one was pushed out')
  assert.ok(top.p.y<height-.8*BOX.high,'the uppermost came down by '+(height-top.p.y).toFixed(1)+' m')
  assert.equal(moving(arena),0,'all of them lie still')
  for(const o of all)assert.ok(o.p.y>.9&&o.p.y<12,'lies on the ground or on another one, not at '+o.p.y.toFixed(1))
})

test('a blast loosens every container that it reaches and leaves the others in their columns',t=>{
  const arena=harbor(t),{stacks}=arena.city
  run(arena,.2)
  const total=()=>arena.objects.reduce((n,o)=>n+(o.tiers?.length??(o.kind==='container'?1:0)),0),before=total(),columns=stacks.length
  const target=stacks.filter(o=>o.tiers.length>=4&&o.p.x>-662&&o.p.x<-535)[5],at=target.p.clone(),high=target.tiers.length
  arena.blast(at.clone().setY(3),7)
  // It goes off between the two at the bottom. They fly too, not only the upper half.
  const hit=boxes(arena).filter(o=>Math.hypot(o.p.x-at.x,o.p.z-at.z)<.1).sort((a,b)=>a.p.y-b.p.y)
  assert.equal(hit.length,high)
  assert.ok(hit[0].active&&hit[1].active,'the two at the bottom go as well')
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

const crane=()=>district({areas:['docks']}).structures.find(s=>s.name==='CRANE 3')

test('a crane stands on three legs and falls into the water when both on that side go',async t=>{
  const {a,s,run}=await yard(t,[{...crane(),x:0,y:0,z:0}]),{ids}=s.list[0],at=id=>ids.get(id)
  run(.5)
  assert.equal(a.active.size,0,'at rest it costs nothing')
  s.strike(at('seaN'),1e4,vec(0,6,-8),vec(1))
  run(1)
  assert.ok(at('girder').standing&&at('boom').standing,'one leg may go')
  s.strike(at('seaS'),1e4,vec(0,6,8),vec(1))
  assert.ok(!at('girder').standing&&!at('boom').standing)
  const falling=at('girder').wreck
  run(9)
  // The rails lie at x=0, the edge of the quay at 4.5 and the water beyond.
  const reach=Math.max(...[...s.wrecks].map(w=>w.p.x))
  assert.ok(falling&&reach>6,'it came down on the side of the water, '+reach.toFixed(1)+' m out')
  assert.ok(a.score.counts.crane===1)
})

test('the arm of a crane comes down alone when its stays are shot away',async t=>{
  const {s,run}=await yard(t,[{...crane(),x:0,y:0,z:0}]),at=id=>s.list[0].ids.get(id)
  s.strike(at('stays'),1e4,vec(8,50,0),vec(0,-1))
  run(1)
  assert.ok(!at('boom').standing)
  assert.ok(at('girder').standing&&at('apex').standing&&at('house').standing)
})

test('the ship at the quay floats beside the wall, can be boarded and goes down for good',t=>{
  const arena=harbor(t),plain=arena.boats.length
  createBerths(arena)
  const ship=arena.boats.at(-1),turn=()=>{arena.time+=stepSize;advanceFleet(arena,stepSize)}
  assert.equal(arena.boats.length,plain+1)
  assert.ok(arena.garage.some(a=>a.obj===ship),'it waits for somebody')
  for(let i=0;i<120;i++)turn()
  assert.ok(Math.hypot(ship.p.x+453.6,ship.p.z+58.6)<.5&&ship.moored)
  assert.ok(ship.p.x-ship.s.z*.5>-462,'clear of the quay')
  strikeBoat(arena,ship,ship.p.clone(),vec(1),1e4,8)
  assert.ok(!ship.afloat)
  for(let i=0;i<60*200;i++)turn()
  assert.equal(arena.boats.length,plain,'nobody sends another one')
})
