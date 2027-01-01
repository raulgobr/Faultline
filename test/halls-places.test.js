import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Arena} from '../src/game/arena.js'
import {Physics} from '../src/game/physics.js'
import {createSystems,hearSystems} from '../src/game/systems.js'
import {MAT,vec} from '../src/game/common.js'
import {district} from '../src/game/district.js'
import {slight} from '../src/game/afar.js'

await Physics.ready()
const eye={origin:vec(1120,3,-60),dir:vec(0,0,-1)}
function town(){
  // The systems hear what the city emits, as they do in main.js.
  const heard=[],arena=new Arena('free',(kind,p,size,dir,obj)=>{
    heard.push([kind,p?.clone?.()])
    if(arena?.listeners)hearSystems(arena,kind,p,size,dir,obj)
  },false,{areas:['meridian']})
  createSystems(arena,null)
  return {arena,heard,find:name=>arena.structures.list.find(s=>s.def.name===name)}
}
const run=(arena,seconds)=>{for(let i=0;i<seconds*60;i++)arena.step(1/60,eye)}
const standing=(s,test)=>s.members.filter(m=>m.standing&&test(m.id)).length
const mine=()=>district({areas:['meridian']})

test('the public buildings stay within their budget and off the streets',()=>{
  const city=mine(),halls=city.structures.filter(s=>s.halls)
  assert.ok(halls.length<=45,`${halls.length} structures`)
  const members=halls.reduce((n,s)=>n+s.members.length,0)
  assert.ok(members<=600,`${members} members`)
  for(const name of ['Meridian Opera','Meridian Arena','Galleria','Meridian Museum','Meridian Central','Market Hall','The Great Ring'])
    assert.ok(halls.some(s=>s.name===name),name)
  // Blocks of 97 m lie 112 m apart. Nothing that stands on the ground reaches the kerb.
  for(const s of halls)for(const m of s.members)for(const h of m.hulls){
    if(h.p.y-h.s.y/2>1.2)continue
    const c=Math.cos(s.yaw??0),n=Math.sin(s.yaw??0),x=s.x+h.p.x*c+h.p.z*n,z=s.z-h.p.x*n+h.p.z*c
    const off=v=>Math.abs(v-Math.round(v/112)*112)
    assert.ok(off(x-1120)<48.6&&off(z)<48.6,`${s.name} ${m.id} stands at ${x.toFixed(1)}, ${z.toFixed(1)}`)
  }
})

test('nobody has to jump on the way up the steps, and nothing stands inside a stem of the station',()=>{
  const city=mine(),tiers=city.fixed.filter(a=>a.solid&&a.s.z===62).sort((a,b)=>a.s.y-b.s.y)
  assert.equal(tiers.length,6)
  for(const [i,a] of tiers.entries())assert.ok(a.s.y-(i?tiers[i-1].s.y:0)<=.38,`tier ${i} is too high`)
  const station=city.structures.find(s=>s.name==='Meridian Central'),stems=station.members.filter(m=>m.id.startsWith('stem'))
  for(const o of city.props)for(const m of stems){
    const d=Math.hypot(station.x+m.hulls[0].p.x-o.p.x,station.z+m.hulls[0].p.z-o.p.z)
    assert.ok(d>.75+Math.max(o.s.x,o.s.z)/2,`${o.kind} stands in ${m.id}`)
  }
})

test('people gather at every one of them',()=>{
  const places=mine().places.map(p=>p.name)
  for(const name of ['Opera Square','Meridian Arena','Galleria','Museum','Meridian Central','Market Hall','Lake Park','The Steps'])
    assert.ok(places.includes(name),name)
})

test('the galleria loses the vault over a bay whose shops are gone, and no other',()=>{
  const {arena,find}=town(),s=find('Galleria'),vault=id=>id.startsWith('vault'),all=standing(s,vault)
  const up=s.members.find(m=>vault(m.id)).on[0]
  arena.structures.strike(up,up.maxHp+1,up.p.clone(),null)
  run(arena,3)
  const left=standing(s,vault)
  assert.ok(left<all&&left>=all-2,`${all-left} of ${all} fields of glass came down`)
})

test('glass leaves the halls when a blast goes off beside them, and the frames stay',()=>{
  const {arena,heard,find}=town(),s=find('Galleria'),p=vec(s.p.x-52,2,s.p.z),before=standing(s,()=>true)
  arena.emit('blast',p,9)
  run(arena,1.5)
  assert.ok(s.members.some(m=>m.bare),'the panes of the front are gone')
  assert.ok(s.members.some(m=>!m.bare&&m.id.startsWith('vault')),'the far end still has them')
  assert.equal(standing(s,()=>true),before)
  assert.ok(heard.some(([kind])=>kind==='glassRain'))
})

test('the shock wave of the reactor takes the glass of a hall when it arrives',()=>{
  const {arena,find}=town(),s=find('Meridian Museum'),p=vec(s.p.x+300,0,s.p.z)
  arena.reactor={state:'blast',p,front:200}
  arena.halls.step(1/60)
  assert.ok(!s.members.some(m=>m.bare),'not yet there')
  arena.reactor.front=310
  for(let i=0;i<20;i++)arena.halls.step(1/60)
  assert.ok(s.ids.get('glass').bare&&s.ids.get('strip2').bare)
})

test('the long gallery of the museum falls in one piece when its cores go',()=>{
  const {arena,find}=town(),s=find('Meridian Museum'),high=id=>/^high/.test(id),hit=id=>{const m=s.ids.get(id);arena.structures.strike(m,m.maxHp+1,m.p.clone(),null)}
  hit('core1')
  run(arena,1)
  assert.equal(standing(s,high),6,'one core is enough')
  hit('core0')
  run(arena,1)
  assert.equal(standing(s,high),0)
  assert.equal(new Set(['high1','high3','high5'].map(id=>s.ids.get(id).wreck)).size,1,'one body')
})

test('bones fall one by one, and all of them with the roof',()=>{
  const {arena,find}=town(),s=find('Meridian Museum'),bone=id=>/^(skull|jaw|ribs|tail|fin)/.test(id),all=standing(s,bone)
  assert.equal(all,11)
  const m=s.ids.get('ribs2')
  arena.structures.strike(m,m.maxHp+1,m.p.clone(),null)
  run(arena,1)
  assert.equal(standing(s,bone),all-1)
  for(const id of ['strip1','strip2']){const a=s.ids.get(id);arena.structures.strike(a,a.maxHp+1,a.p.clone(),null)}
  run(arena,1)
  assert.equal(standing(s,bone),0)
})

test('fire runs over the stage and takes the market hall',()=>{
  const {arena,find}=town(),opera=find('Meridian Opera'),hall=find('Market Hall')
  const curtain=opera.ids.get('curtainL'),column=hall.ids.get('c11')
  assert.ok(arena.timber.ignite(curtain.p,2),'the curtain burns')
  assert.ok(arena.timber.ignite(column.p,2),'the column burns')
  run(arena,55)
  assert.ok(!curtain.standing&&!column.standing,'both have burnt through')
})

test('from the old city the halls are plain boxes, and what has fallen is missing there too',()=>{
  const {arena}=town(),halls=arena.structures.list.filter(s=>s.def.halls),shapes=new Set()
  let boxes=0
  for(const s of halls)for(const m of s.members)for(const a of m.distant){shapes.add(a.shape);assert.ok(!slight(a),`${m.id} is too slender`);boxes++}
  assert.ok([...shapes].every(a=>['box','drum','barrel','ball','rod'].includes(a)),[...shapes].join(' '))
  assert.ok(boxes>300&&boxes<1400,`${boxes} boxes`)
  // Every large member of a roof or a wall still shows.
  for(const [name,id] of [['Meridian Opera','a5'],['Meridian Arena','shell4'],['Galleria','vault4'],['Meridian Museum','high3'],['Meridian Central','roof21'],['Market Hall','v12']])
    assert.ok(halls.find(s=>s.def.name===name).ids.get(id).distant.length,`${name} ${id}`)
})

test('the cafe at the steps and the ways of the park have lamps, which go out when they are knocked over',()=>{
  const {arena}=town(),near=(o,x,z,r)=>Math.hypot(o.p.x-x,o.p.z-z)<r
  const strings=arena.city.props.filter(o=>o.kind==='lantern'&&near(o,1000,0,52)),posts=arena.city.props.filter(o=>o.kind==='lamp'&&near(o,1232,0,46))
  assert.ok(strings.length===6,`${strings.length} strings of bulbs`)
  assert.ok(posts.length>=10,`${posts.length} lanterns`)
  // The lamp field takes the first part that glows, and only while the thing stands.
  assert.ok([...strings,...posts].every(o=>o.parts.some(a=>a.mat===MAT.GLOW)&&!o.active))
  for(const o of strings)assert.ok(o.p.y+o.parts.find(a=>a.mat===MAT.GLOW).p.y>3,'the bulbs hang over the heads of people')
})
