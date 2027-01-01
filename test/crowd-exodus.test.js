import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Crowd} from '../src/game/crowd.js'
import {Effects} from '../src/game/effects.js'
import {Score} from '../src/game/score.js'
import {vec} from '../src/game/common.js'
import {Roads} from '../src/game/crowd-roads.js'
import {gap} from '../src/game/crowd-exodus.js'
import {crosses} from '../src/game/crowd-routing.js'
import {shoreCity} from './helpers/shore-city.js'

const dt=1/60,ISLE=vec(0,1.7,0),CORE=vec(640,8,-180)
function town(ids,systems={}){
  const arena={fx:new Effects(),city:shoreCity(ids),score:new Score(),projectiles:[],wells:[],cars:[],
    physics:{ray:()=>null},response:{units:[],shots:[]},emit(){},...systems}
  const crowd=new Crowd(arena)
  arena.crowd=crowd
  return {arena,crowd}
}
const run=(crowd,seconds,eye)=>{for(let i=0;i<seconds*60;i++)crowd.step(dt,eye)}
const flat=(a,p)=>Math.hypot(a.p.x-p.x,a.p.z-p.z)
const mean=list=>list.reduce((s,v)=>s+v,0)/list.length

test('from every corner of a zone the way out goes on downhill, and it ends outside or as far away as that shore goes',()=>{
  const {crowd}=town(['power']),{nodes}=crowd,reach=600
  const roads=new Roads(nodes),away=(x,z)=>Math.hypot(x-CORE.x,z-CORE.z),{cost}=roads.ways(away,reach)
  const farthest=new Map()
  nodes.forEach((n,i)=>farthest.set(roads.part[i],Math.max(farthest.get(roads.part[i])??0,away(n.p.x,n.p.z))))
  let inside=0
  nodes.forEach((n,i)=>{
    if(away(n.p.x,n.p.z)<reach)inside++
    assert.ok(Number.isFinite(cost[i]),'every corner knows a way')
    let at=n,steps=0
    while(cost[at.at]>0&&steps++<200)at=at.links.reduce((a,b)=>cost[b.at]<cost[a.at]?b:a)
    assert.ok(away(at.p.x,at.p.z)>=Math.min(reach,farthest.get(roads.part[i])-71),'it ends where it is safe')
  })
  assert.ok(inside>150)
})

test('the alarm of the reactor sends everybody within 900 m away along the streets, and leaves the others alone',()=>{
  // Half of the island is further away than that.
  const core=vec(880,8,-180),reactor={state:'running',p:core},{crowd}=town([],{reactor})
  run(crowd,2,ISLE)
  assert.ok(crowd.people.every(a=>!a.panic),'nobody runs from a reactor that works')
  const list=crowd.people.filter(a=>a.role==='civilian'),before=new Map(list.map(a=>[a,flat(a,core)]))
  reactor.state='alarm'
  run(crowd,25,ISLE)
  const near=list.filter(a=>before.get(a)<780),far=list.filter(a=>before.get(a)>930)
  assert.ok(near.length>100&&far.length>100,`${near.length} near, ${far.length} far`)
  const gained=near.map(a=>flat(a,core)-before.get(a))
  assert.ok(mean(gained)>45,`they got ${mean(gained).toFixed(0)} m further away`)
  assert.ok(gained.filter(v=>v<-5).length<near.length*.05,'hardly anybody ran towards it')
  assert.ok(near.filter(a=>a.panic>0).length>near.length*.8)
  assert.ok(far.filter(a=>a.panic>0).length<far.length*.3,'the others go on with their day')
})

test('whoever is out of the zone stops and looks back, and nobody strolls into it',()=>{
  const reactor={state:'alarm',p:vec(330,8,0)},{crowd}=town([],{reactor})
  run(crowd,1,ISLE)
  const zone=crowd.exodus.zones[0]
  zone.reach=300
  zone.table=crowd.exodus.roads.ways((x,z)=>zone.gap(x,z),300,zone.table)
  crowd.exodus.keep=()=>zone
  zone.until=1e9
  let looked=0
  for(let s=0;s<60;s++){
    run(crowd,1,ISLE)
    looked=Math.max(looked,crowd.people.filter(a=>a.act&&!a.panic&&zone.gap(a.p.x,a.p.z)>300).length)
  }
  const inside=crowd.people.filter(a=>a.role==='civilian'&&zone.gap(a.p.x,a.p.z)<280)
  assert.ok(looked>8,`${looked} people looked back`)
  assert.ok(inside.length<20,`${inside.length} are still inside`)
})

test('people leave the path of a falling plane to the side, and the line of a wave at its nearest edge',()=>{
  assert.equal(gap([0,0,100,0],50,30),30)
  assert.equal(gap([0,0],3,4),5)
  const plane={state:'falling',p:vec(28,60,-200),q:{x:0,y:1,z:0,w:0},speed:70},{crowd}=town([],{airtraffic:{planes:[plane]}})
  const list=crowd.people.filter(a=>Math.abs(a.p.x-28)<45&&a.p.z>-150&&a.p.z<60),before=list.map(a=>Math.abs(a.p.x-28))
  assert.ok(list.length>12)
  run(crowd,9,ISLE)
  const after=list.map(a=>Math.abs(a.p.x-28))
  assert.ok(mean(after)>mean(before)+14,`${mean(before).toFixed(0)} m before, ${mean(after).toFixed(0)} m after`)
})

test('a runner never turns back and forth between two corners',()=>{
  const reactor={state:'critical',p:CORE.clone()},{crowd}=town([],{reactor})
  run(crowd,4,ISLE)
  const trail=new Map(crowd.people.filter(a=>a.panic>0&&a.from).map(a=>[a,[a.from]]))
  for(let i=0;i<20*60;i++){
    crowd.step(dt,ISLE)
    for(const [a,list] of trail)if(a.panic>0&&a.from&&a.from!==list.at(-1))list.push(a.from)
  }
  let back=0,legs=0
  for(const list of trail.values())for(let i=2;i<list.length;i++){legs++;if(list[i]===list[i-2])back++}
  assert.ok(legs>300,`${legs} corners`)
  assert.ok(back<legs*.06,`${back} of ${legs} went straight back`)
  assert.ok([...trail.keys()].some(a=>a.from&&a.dest&&crosses(a.from,a.dest)))
})

test('on open ground nobody runs past a blast to the closest corner: they go around it, and away from it',()=>{
  const {crowd}=town(['airfield','airport']),at=vec(946,0,800),eye=vec(946,1.7,900),start=8
  run(crowd,.1,eye)
  const ring=Array.from({length:12},(_,i)=>crowd.add(vec(at.x+start*Math.cos(i*Math.PI/6),.05,at.z+start*Math.sin(i*Math.PI/6))))
  for(const a of ring)crowd.alarm(a,at)
  assert.ok(ring.some(a=>(a.dest.p.x-a.p.x)*(at.x-a.p.x)+(a.dest.p.z-a.p.z)*(at.z-a.p.z)>0),'for somebody the closest corner is behind it')
  let least=Infinity
  for(let i=0;i<8*60;i++){
    crowd.step(dt,eye)
    for(const a of ring)least=Math.min(least,flat(a,at))
  }
  assert.ok(least>start-1,`somebody came as close as ${least.toFixed(1)} m`)
  for(const a of ring)assert.ok(flat(a,at)>start+12,`only ${flat(a,at).toFixed(1)} m away after eight seconds`)
})
