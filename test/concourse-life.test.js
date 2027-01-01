import assert from 'node:assert/strict'
import test from 'node:test'
import {Arena} from '../src/game/arena.js'
import {Physics,stepSize} from '../src/game/physics.js'
import {vec} from '../src/game/common.js'
import {createSystems,hearSystems} from '../src/game/systems.js'
import {DECK,LINE,PIER,centre} from '../src/game/areas/concourse-plan.js'
import {WALK} from '../src/game/areas/concourse-ways.js'
import {PIERS} from '../src/game/airfield-plan.js'
import {inscriptions} from '../src/game/labels.js'

// What happens in Breakwater International while one plays.
await Physics.ready()
const EYE=1.64,FLOOR=.26
function terminal(t,eye=vec(610,FLOOR+EYE,645)){
  const told=[]
  const arena=new Arena('free',(...a)=>{told.push(a);if(arena?.listeners)hearSystems(arena,...a)},false,{areas:['concourse']})
  const player={eye,dir:vec(0,0,1),grounded:true,flying:false}
  createSystems(arena,player)
  t.after(()=>arena.dispose())
  return {arena,player,told,life:arena.concourse}
}
// Walks along the points with the feet on the ground, as the keys would.
function walk(arena,eye,points){
  for(const [x,z] of points){
    for(let i=0;i<4000&&Math.hypot(x-eye.x,z-eye.z)>.35;i++){
      const d=Math.hypot(x-eye.x,z-eye.z)
      arena.physics.move(eye,vec((x-eye.x)/d*.09,-.06,(z-eye.z)/d*.09))
    }
    assert.ok(Math.hypot(x-eye.x,z-eye.z)<=.36,`stuck at ${eye.x.toFixed(1)}, ${eye.y.toFixed(1)}, ${eye.z.toFixed(1)} on the way to ${x}, ${z}`)
  }
}
const feet=eye=>eye.y-EYE-FLOOR

test('one walks from the road through the hall to a gate and down to the aircraft, and is carried on the belts',t=>{
  const {arena,player,life}=terminal(t,vec(610,2.2,621)),{eye}=player,stair=centre(7)
  walk(arena,eye,[[610,634],[610,640.5],[606,643],[stair,650],[stair,LINE+10]])
  assert.ok(Math.abs(feet(eye)-DECK)<.15,`on the gallery at ${feet(eye).toFixed(2)}`)
  walk(arena,eye,[[stair-4,LINE+17],[centre(5),LINE+14],[centre(3)+4,LINE+18],[484,692],[484,700]])
  // On a walkway without moving the feet.
  const lane=life.walks.find(o=>o.way<0),to=lane.x+lane.way*1.35
  walk(arena,eye,[[to,699.5],[to,704]])
  const before=eye.z
  for(let i=0;i<180;i++)life.step(1/60)
  assert.ok(Math.abs(eye.z-before)>1.6,`the walkway moved him ${(eye.z-before).toFixed(2)} m`)
  arena.power={lit:()=>false,dispose(){}}
  for(let i=0;i<150;i++)life.step(1/60)
  const still=eye.z
  for(let i=0;i<60;i++)life.step(1/60)
  assert.ok(Math.abs(eye.z-still)<.01&&life.drive===0,'the belts run without power')
  // Off the belt where its rails end, and on to the far end of the pier.
  const end=PIERS[0].z0+(WALK.runs[0][1]+1)*PIER.long
  walk(arena,eye,[[to,end+3],[484,end+5],[484,800],[484,872],[480,876],[480,881.3],[484,881.3],[491.5,881.3]])
  assert.ok(Math.abs(feet(eye))<.3,`down on the apron at ${feet(eye).toFixed(2)}`)
})

test('an escalator takes the player up, and the other one down',t=>{
  const {arena,player,life}=terminal(t),{eye}=player
  for(const way of [1,-1]){
    const o=life.stairs.find(s=>s.way===way),top=way<0
    eye.set(o.x,FLOOR+EYE+.1+(top?DECK:0),o.z+(top?12.6:-.8))
    for(let i=0;i<40;i++)arena.physics.move(eye,vec(0,-.04,0))
    walk(arena,eye,[[o.x,o.z+(top?10.6:1)]])
    const from=feet(eye)
    for(let i=0;i<60*12;i++){
      life.step(1/60)
      // What a step of gravity does to somebody who stands still, see player.js.
      arena.physics.move(eye,vec(0,-26/3600,0))
    }
    assert.ok((feet(eye)-from)*way>2.5,`${way>0?'up':'down'} from ${from.toFixed(2)} to ${feet(eye).toFixed(2)}`)
  }
})

test('a tree that is cut takes the roof of its own bay along and of no other',t=>{
  const {arena,player}=terminal(t),hall=arena.structures.list.filter(s=>s.name==='Breakwater International'),s=hall[9]
  const standing=()=>hall.map(h=>h.members.filter(m=>m.standing&&/^roof/.test(m.id)).length)
  const run=n=>{for(let i=0;i<n/stepSize;i++)arena.step(stepSize,{origin:player.eye,dir:player.dir,weapon:0,fire:false})}
  const roof=()=>arena.physics.ray(vec(centre(9)+4,45,LINE-12),vec(0,-1,0),60,null,true)?.p.y??0,high=roof()
  player.eye.set(700,FLOOR+EYE,646)
  run(.5)
  assert.ok(standing().every(n=>n===3))
  const trunk=s.ids.get('trunk0')
  arena.structures.strike(trunk,trunk.maxHp+50,trunk.p.clone(),vec(0,0,1))
  run(5)
  const left=standing()
  assert.equal(left[9],1,'two lengths of the roof hang on that tree')
  assert.ok(left.every((n,i)=>i===9||n===3),left.join(' '))
  assert.ok(roof()<high-8,`the roof at ${high.toFixed(1)} has only come to ${roof().toFixed(1)}`)
  // The steel that breaks clears the hall.
  assert.ok(arena.concourse.alarm>0)
})

test('a plane that comes down near by raises the alarm once and clears the boards',t=>{
  const {arena,life,told}=terminal(t),words=closed=>life.boards[0].rows.list(arena,closed).map(a=>inscriptions[a.param])
  assert.ok(!words(false).includes('CANCELLED')&&words(false).includes('BOARDING')|words(false).includes('ON TIME'))
  life.event('planeCrash',vec(4000,0,0),12)
  assert.equal(life.alarm,0,'far away')
  life.event('planeCrash',vec(700,0,1064),12)
  life.event('planeCrash',vec(640,0,1064),12)
  assert.ok(life.alarm>60)
  // People leave only for the alarm of their own building, see crowd-exodus.js.
  const alarms=told.filter(a=>a[0]==='terminalAlarm')
  assert.equal(alarms.length,1)
  assert.ok(alarms[0][4]===arena.city.concourse,'an alarm of something else')
  assert.ok(words(true).filter(w=>w==='CANCELLED'||w==='DIVERTED').length===14)
  for(let i=0;i<60*120;i++)life.step(1/60)
  assert.equal(life.alarm,0)
})

test('a shop catches fire, and the roof above it gives way in the end',t=>{
  const {arena,life}=terminal(t),hall=arena.structures.list.filter(s=>s.name==='Breakwater International')
  const shop=hall[8].ids.get('shop0'),roof=hall[8].ids.get('roofC')
  assert.ok(arena.timber.ignite(shop.p,4)&&arena.timber.list[0].m===shop,'nothing to burn in a shop')
  assert.ok(life.alarm>0,'nobody warns the people')
  for(const f of arena.timber.list)f.heat=1
  const before=roof.hp
  for(let i=0;i<60*6;i++)life.step(1/60)
  assert.ok(roof.hp<before*.9&&roof.standing,`${roof.hp} of ${before}`)
  for(let i=0;i<60*60&&roof.standing;i++)life.step(1/60)
  assert.ok(!roof.standing)
})

test('a floor comes down when its feet are shot away, and takes along what stands on it',t=>{
  const {arena,player}=terminal(t),{list}=arena.structures
  const top=(x,z,from)=>arena.physics.ray(vec(x,from,z),vec(0,-1,0),from+5,null,true)?.p.y??0
  const on=m=>arena.objects.filter(o=>o.kind!=='structure'&&Math.abs(o.p.x-m.p.x)<m.s.x*.45&&Math.abs(o.p.z-m.p.z)<m.s.z*.45&&o.p.y>m.p.y&&o.p.y<m.p.y+2.2)
  const park=list.find(s=>s.name==='Car park 2'),piers=list.filter(s=>s.name==='Pier A'),hall=list.filter(s=>s.name==='Breakwater International')[9]
  // The length of the pier on which most things stand.
  const [pier,k]=piers.flatMap(s=>s.members.filter(m=>/^deck/.test(m.id)).map(m=>[s,m.id.slice(4),on(m).length])).sort((a,b)=>b[2]-a[2])[0]
  const cases=[[park,['columns1'],'floor3',40],[pier,['base'+k+'L','base'+k+'R'],'deck'+k,40],[hall,['legs2'],'deck2',11]]
  for(const [s,feet,floor,from] of cases){
    const m=s.ids.get(floor),{x,z}=m.p,before=top(x+3,z,from),things=on(m),high=things.map(o=>o.p.y)
    player.eye.set(x+60,1.9,z)
    for(const id of feet){const a=s.ids.get(id);arena.structures.strike(a,a.maxHp+50,a.p.clone(),vec(1,0,0))}
    for(let i=0;i<5/stepSize;i++)arena.step(stepSize,{origin:player.eye,dir:player.dir,weapon:0,fire:false})
    const after=top(x+3,z,from)
    assert.ok(before-after>1.8,`${s.name}: ${floor} at ${before.toFixed(1)} is still at ${after.toFixed(1)}`)
    if(s!==hall)assert.ok(things.length>0,`nothing stands on ${floor} of ${s.name}`)
    const hanging=things.filter((o,i)=>arena.objects.includes(o)&&high[i]-o.p.y<1)
    assert.equal(hanging.length,0,`${hanging.length} of ${things.length} things hang over ${floor} of ${s.name}`)
  }
})
