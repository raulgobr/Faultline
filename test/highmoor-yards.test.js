import test from 'node:test'
import assert from 'node:assert/strict'
import {district} from '../src/game/district.js'
import {AREAS} from '../src/game/world.js'
import {rot,vec} from '../src/game/common.js'

// The yards of Highmoor are laid out by hand. Nothing in them may lie on a street, in a
// house, under a parked car or in something else.
const city=district({areas:['highmoor']}),area=AREAS.find(a=>a.id==='highmoor')
const inside=p=>p.x>-132&&p.x<300&&p.z>-1588&&p.z<-1324
const flat=(name,p,s,q)=>{
  const a=vec(0,0,1).applyQuaternion(q),w=(Math.abs(a.z)*s.x+Math.abs(a.x)*s.z)/2,d=(Math.abs(a.x)*s.x+Math.abs(a.z)*s.z)/2
  return {name:`${name} at ${p.x.toFixed(1)},${p.z.toFixed(1)}`,x0:p.x-w,x1:p.x+w,z0:p.z-d,z1:p.z+d}
}
const touches=(a,b,gap=.05)=>a.x1>b.x0+gap&&a.x0<b.x1-gap&&a.z1>b.z0+gap&&a.z0<b.z1-gap
// Members that stand on the ground. A roof may reach over a bush.
const walls=city.structures.filter(s=>s.area==='highmoor').flatMap(s=>s.members.filter(m=>!(m.on?.length)).flatMap(m=>m.hulls.map(h=>{
  const turn=rot(0,s.yaw??0)
  return flat(s.name+' '+m.id,h.p.clone().applyQuaternion(turn).add(vec(s.x,0,s.z)),h.s,turn)
})))
const towers=city.towers.filter(b=>b.area==='highmoor').map(b=>({name:b.name,x0:b.x-b.w/2,x1:b.x+b.w/2,z0:b.z-b.d/2,z1:b.z+b.d/2}))
const streets=area.streets.map(([axis,line,from,to])=>{
  const across=[line*56-7.5,line*56+7.5],along=[from*56-7.5,to*56+7.5],[x,z]=axis?[along,across]:[across,along]
  return {name:'street '+line,x0:x[0],x1:x[1],z0:z[0],z1:z[1]}
})
const props=city.props.filter(o=>inside(o.p))
const YARD=new Set(['hay','hive','chop','cans','snowman','line'])
const boxOf=o=>flat(o.kind,o.p,o.kind==='tree'?vec(1,1,1):o.s,o.kind==='tree'?rot(0):o.q)
const cars=(city.yards??[]).filter(y=>y.area==='highmoor').flatMap(y=>y.customers).map(c=>flat('car',c.p,vec(2,1.5,4.6),rot(0,c.turn)))

test('nothing in the yards stands in a house, on a street, in a car or in something else',()=>{
  const wrong=[],mine=props.filter(o=>YARD.has(o.kind))
  assert.ok(mine.length>=18,mine.length+' things')
  for(const o of mine){
    const a=boxOf(o)
    for(const b of [...walls,...towers,...streets,...cars,...props.filter(p=>p!==o).map(boxOf)])if(touches(a,b))wrong.push(a.name+' in '+b.name)
  }
  assert.deepEqual(wrong,[])
})
test('kitchen gardens lie on free ground',()=>{
  const wrong=[],beds=city.fixed.filter(a=>a.shape==='moorPatch').map(a=>flat('patch',a.p,a.s,a.q))
  assert.ok(beds.length>=15,beds.length+' beds')
  for(const [i,a] of beds.entries())for(const b of [...walls,...towers,...streets,...cars,...props.map(boxOf),...beds.slice(i+1)])if(touches(a,b))wrong.push(a.name+' in '+b.name)
  assert.deepEqual(wrong,[])
})
test('a village of 300 loose things is enough',()=>{
  const own=props.filter(o=>!(o.kind==='lamp'&&o.s.y>7))
  assert.ok(own.length<=300,own.length+' props: '+[...own.reduce((m,o)=>m.set(o.kind,(m.get(o.kind)??0)+1),new Map())].map(a=>a.join(' ')).join(', '))
})
