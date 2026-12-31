import test from 'node:test'
import assert from 'node:assert/strict'
import {Arena} from '../src/game/arena.js'
import {Physics} from '../src/game/physics.js'
import {blame} from '../src/game/score.js'
import {ID,UP,quat,vec} from '../src/game/common.js'
import {district} from '../src/game/district.js'
import {setGravity} from '../src/game/gravity.js'
import {Roll} from '../src/game/areas/pier-roll.js'
import {Train} from '../src/game/areas/pier-train.js'
import {buildStructure} from '../src/game/steelwork-model.js'
import {createPower} from '../src/game/power.js'
import {createSystems,hearSystems} from '../src/game/systems.js'
import {missionOf} from '../src/game/missions-list.js'
import {rotorParts} from '../src/game/areas/power-machines.js'

// Faults that a review of Dynamo Flats, the Lantern Quarter, Brightwater Pier and
// Fernhill has found. Each test holds one of them down.

// The city with one of the districts and the player at `eye`.
async function city(t,area,eye=vec(380,40,-330)){
  await Physics.ready()
  const heard=[]
  const a=new Arena('free',(kind,p,size,dir,obj)=>{
    heard.push(kind)
    if(a.listeners)hearSystems(a,kind,p,size,dir,obj)
  },false,{areas:[area]})
  const input={origin:eye,dir:vec(0,1,0),weapon:0,fire:false}
  createSystems(a,{eye:input.origin,dir:input.dir})
  t.after(()=>a.dispose())
  const run=(seconds,until=()=>false)=>{for(let i=0;i<Math.round(seconds*60)&&!until();i++)a.step(1/60,input)}
  const named=name=>a.structures.list.filter(s=>s.name===name)
  const hit=(m,dir=vec(1))=>a.structures.strike(m,1e4,m.p.clone(),dir)
  return {a,heard,run,named,hit,eye}
}
const nobody=(a,work)=>blame(a,true,work)
const starting=(s,id)=>s.members.filter(m=>m.id.startsWith(id))

test('a wind turbine falls with its blades, wherever its tower gives way',async t=>{
  const {a,run,hit}=await city(t,'power'),[shot,undermined]=a.plant.rotors
  const blades=r=>rotorParts().every(b=>r.m.wreck.parts.some(o=>o.shape===b.shape&&o.color===b.color&&o.s.distanceTo(b.s)<1e-6))
  assert.ok(shot.m.parts.length===0,'as long as it turns, the station draws it')
  hit(shot.s.ids.get('tube1'))
  a.structures.fell(undermined.s,vec(1))
  run(1/60)
  for(const r of [shot,undermined]){
    assert.ok(!r.m.standing&&!!r.m.wreck)
    assert.ok(blades(r),r.s.name+' has lost its blades')
  }
})

test('a switchyard without its girders feeds nobody',async t=>{
  const {a,run,hit}=await city(t,'power'),{plant}=a
  run(.05)
  for(const s of plant.yard)for(const m of starting(s,'beam'))hit(m,vec(0,-1))
  run(.1)
  assert.ok(!plant.live&&!a.power.lit(0,0),'the stumps of its girders keep the station alive')
})

test('an arc goes on to the next switch, and not to what is left of the last one',async t=>{
  const {a,run,hit}=await city(t,'power'),{plant}=a
  const whole=()=>plant.yard.flatMap(s=>starting(s,'switch')).filter(m=>m.standing&&!m.cuts).length
  const row=plant.yard.find(s=>starting(s,'switch').length>2),before=whole()
  a.random=()=>0
  hit(starting(row,'switch')[1],vec(0,-1))
  assert.equal(whole(),before-1)
  run(.2)
  assert.equal(whole(),before-2)
})

test('nobody is paid for the arcs of a switch that an earthquake has broken',async t=>{
  const {a,run,hit}=await city(t,'power'),{plant}=a
  a.random=()=>0
  nobody(a,()=>hit(starting(plant.yard[1],'switch')[1],vec(0,-1)))
  run(1)
  assert.ok(plant.yard.flatMap(s=>starting(s,'switch')).filter(m=>!m.standing).length>1)
  assert.equal(a.score.total,0)
})

test('a street cabinet that goes while its quarter is dark does not keep the quarter waiting',()=>{
  const arena={time:0,objects:[],city:{},emit(){}},power=createPower(arena),wait=seconds=>{arena.time+=seconds;power.step()}
  // A transformer of the station, and in its quarter a cabinet and a substation.
  power.cut(28,28,170,80)
  power.cut(28,28)
  power.lose(power.feed('substation',vec(140,0,28),[[2,0],[2,1],[3,0],[3,1],[2,-1]].map(([i,j])=>(i+32)*64+j+32)))
  wait(81)
  assert.ok(power.lit(-28,28)&&power.lit(28,84),'the quarter is still dark')
  assert.ok(!power.lit(28,28)&&!power.lit(140,28))
  wait(200)
  assert.ok(power.lit(28,28)&&!power.lit(140,28))
})

test('the slabs of a cooling tower that an earthquake has felled are nobody\'s doing',async t=>{
  const {a,run,hit}=await city(t,'power'),{plant}=a,[shell]=plant.shells
  nobody(a,()=>{for(const k of [0,1,2,3,4])hit(shell.s.ids.get('leg'+k),vec(-1))})
  run(14,()=>!shell.standing&&!shell.busy)
  // The legs have broken under the hits. The rest is what became of the plates.
  const slabs=[...a.rubble].filter(o=>o.originTower===shell.s)
  assert.ok(slabs.length>20&&slabs.every(o=>o.unpaid),slabs.filter(o=>!o.unpaid).length+' of '+slabs.length)
  assert.ok(a.ruins.length>0&&a.ruins.every(r=>r.latest?.chain?.unpaid))
})

test('nobody is paid for the wheel when an earthquake has broken its frame',async t=>{
  const {a,run,named,hit}=await city(t,'pier',vec(600,1.7,352)),{wheel}=a.rides
  nobody(a,()=>hit(named('Wheel frames')[0].ids.get('legB1')))
  run(4)
  assert.ok(wheel.loose&&wheel.unpaid)
  assert.equal(a.score.total,0)
})

test('nobody is paid for the wheel when the bomb of a jet has dug under its frame',async t=>{
  const {a,run,named}=await city(t,'pier',vec(600,1.7,352)),{wheel}=a.rides,[frame]=named('Wheel frames')
  const foot=frame.ids.get('legB1').p.clone().setY(0)
  nobody(a,()=>a.excavate(a.craters.hit(foot,19,true),foot))
  run(4)
  assert.ok(wheel.loose&&wheel.unpaid)
  assert.equal(a.score.total,0)
})

test('nobody is paid for the train when an earthquake has broken its track',async t=>{
  const {a,run,named,hit}=await city(t,'pier',vec(712,1.7,330)),{train}=a.rides
  nobody(a,()=>hit(named('Wild Heron').find(s=>s.ids.has('bent17')).ids.get('bent17')))
  run(1.2)
  Object.assign(train,{at:a.city.rides.coaster.spans[13].to,v:18,wait:0})
  run(8,()=>train.gone)
  assert.ok(train.gone)
  run(1)
  assert.equal(a.score.total,0)
})

test('the wheel and the coaster feel the gravity that the sandbox has set',t=>{
  t.after(()=>setGravity(1))
  // How far the wheel drops in half a second, and how fast the train is after two on a slope.
  const after=share=>{
    setGravity(share)
    const roll=new Roll({radius:24.5,half:2.1,mass:90,p:vec(0,60)}),line={length:900,slope:()=>-.5,place:(s,p)=>p.set(0,20,-s)}
    const train=Object.assign(new Train({},{line,spans:[{to:900}],station:0,lift:-1,brakes:900,holds:()=>true}),{wait:0,at:9,v:6})
    for(let i=0;i<120;i++){if(i<30)roll.step(1/60);train.step(1/60,true,false)}
    return [60-roll.p.y,train.v]
  }
  const [fell,v]=after(1),[floated,slow]=after(1/6)
  assert.ok(Math.abs(fell/floated-6)<.1&&fell>1.1,`${fell} ${floated}`)
  assert.ok(slow>6&&slow<8&&v>14,`${v} ${slow}`)
})

test('the train of the coaster does not hang in the air, however far away the player is',async t=>{
  const {a,run,named,hit,eye}=await city(t,'pier',vec(712,1.7,330)),{train}=a.rides,{spans}=a.city.rides.coaster
  run(.1)
  // It stands where it was when the player went away.
  Object.assign(train,{at:(spans[16].to+spans[17].to)/2,v:0,wait:0})
  train.pose()
  eye.set(train.middle.x-360,30,train.middle.z)
  hit(named('Wild Heron').find(s=>s.ids.has('bent17')).ids.get('bent17'))
  run(1.5)
  assert.ok(train.gone,'it hangs over the gap')
})

test('a coaster is not a train of the elevated line',()=>{
  const [goal]=missionOf('train').goals({},{train:{trains:[]}})
  goal.hear('trainDerail',vec(),4,UP,null)
  goal.look(.1)
  assert.ok(goal.progress<1)
  goal.hear('trainDerail',vec(),4,UP,{kind:'train'})
  assert.equal(goal.progress,1)
})

test('a closed row of the Lantern Quarter comes down under fire, and the houses next door stay',async t=>{
  const {a,run}=await city(t,'oldtown',vec(556,2.4,64)),far=s=>Math.hypot(s.p.x-540.5,s.p.z-40.4)
  const row=a.structures.list.filter(s=>s.name==='OLD TERRACE').sort((p,q)=>far(p)-far(q))[0]
  for(const [x,y,z] of [[540.5,2.5,44.1],[540.5,2.5,44.1],[536,5,43],[545,5,43],[540.5,3,38],[540.5,3,36],[540.5,3,40],[540.5,3,40]]){
    a.blast(vec(x,y,z),9.65)
    run(.25)
  }
  run(4)
  const stands=id=>row.ids.get(id).standing
  assert.ok(!stands('front1')&&!stands('roof1')&&!stands('back1'))
  assert.ok(['front0','back0','roof0','front2','back2','roof2'].every(stands))
  // The roof is down. Nothing has gone through the ground or into the sky.
  const roof=row.ids.get('roof1'),w=roof.wreck,fell=w?.body?row.p.y+roof.c.y-roof.c.clone().sub(w.com).applyQuaternion(w.q).add(w.p).y:Infinity
  assert.ok(fell>1,`the roof has only come down by ${fell}`)
  for(const w of a.structures.wrecks)assert.ok(w.p.y>-.5&&w.p.y<12&&w.p.distanceTo(row.p)<60)
})

// Boxes of whatever stands in the city, and how deep two of them are in each other.
const turned=(p,q,list)=>list.map(h=>({p:h.p.clone().applyQuaternion(q).add(p),s:h.s,axes:[vec(1),vec(0,1),vec(0,0,1)].map(n=>n.applyQuaternion(quat().multiplyQuaternions(q,h.q??ID)))}))
function depth(a,b){
  const gap=b.p.clone().sub(a.p),reach=(o,n)=>o.axes.reduce((sum,u,i)=>sum+Math.abs(u.dot(n))*[o.s.x,o.s.y,o.s.z][i]*.5,0)
  const ways=[...a.axes,...b.axes,...a.axes.flatMap(u=>b.axes.map(v=>u.clone().cross(v))).filter(n=>n.lengthSq()>1e-4).map(n=>n.normalize())]
  return Math.min(...ways.map(n=>reach(a,n)+reach(b,n)-Math.abs(gap.dot(n))))
}
test('no lamp, bench or hut stands inside a gate, a wall or a frame',()=>{
  for(const area of ['power','oldtown','pier']){
    const from=district({areas:false}).props.length,town=district({areas:[area]})
    const solid=[...town.structures.map(buildStructure).flatMap(s=>s.members.flatMap(m=>turned(s.p,s.q,m.shapes))),
      ...town.towers.filter(b=>b.area===area).flatMap(b=>turned(vec(b.x,(b.base+b.top)/2,b.z),ID,[{p:vec(),s:vec(b.w,b.top-b.base,b.d)}]))]
    const loose=town.props.slice(from).map(o=>({o,boxes:turned(o.p,o.q??ID,o.hulls??[{p:vec(),s:o.kind==='tree'||o.kind==='lamp'?vec(.4,o.s.y,.4):o.s}])}))
    const inside=(boxes,b)=>boxes.some(a=>a.p.distanceTo(b.p)<(a.s.length()+b.s.length())*.5&&depth(a,b)>.3)
    for(const {o,boxes} of loose)assert.ok(!solid.some(b=>inside(boxes,b)),`${area}: ${o.kind} at ${o.p.x.toFixed(1)}, ${o.p.z.toFixed(1)}`)
  }
})
