import test from 'node:test'
import assert from 'node:assert/strict'
import {Arena} from '../src/game/arena.js'
import {Physics} from '../src/game/physics.js'
import {Player} from '../src/game/player.js'
import {vec,PITCH} from '../src/game/common.js'
import {AREAS} from '../src/game/world.js'
import {district} from '../src/game/district.js'
import {traffic} from '../src/game/traffic.js'
import {TrafficGrid} from '../src/game/traffic-grid.js'
import {styleOf} from '../src/game/automotive-parts.js'
import {Balance} from '../src/game/traffic-balance.js'
import {OUTER,crossings,junctionAt,roadAt} from '../src/game/street-net.js'

await Physics.ready()
const inside=({left,right,top,bottom},{p})=>p.x>=left*PITCH-9&&p.x<=right*PITCH+9&&p.z>=top*PITCH-9&&p.z<=bottom*PITCH+9
const island={left:-4,right:4,top:-4,bottom:4}
const share=(cars,...kinds)=>cars.filter(c=>kinds.includes(c.kind)).length/cars.length
const whole=()=>district({areas:true})
// Those with a car and those who get one when the player comes near.
function everybody(){
  const city=whole(),cars=traffic(city)
  return [...cars,...city.drivers.map(a=>({...a,p:vec(a.x,0,a.z),s:styleOf(a.kind).s}))]
}

function city(t,areas,x=-690,z=-20){
  const arena=new Arena('free',()=>{},false,{areas}),player=new Player()
  t.after(()=>arena.dispose())
  player.eye.set(x,2,z)
  arena.trafficGrid.player=player
  const view={origin:player.eye,dir:vec(0,0,-1)}
  return {arena,player,step:(seconds,look=()=>{})=>{
    for(let i=0;i<seconds*60;i++){arena.step(1/60,view);look(i)}
  }}
}

// Few people live in the country, and the ring road of the airport is long.
const quiet={hills:.35,airfield:.2,pinewood:.25,highmoor:.25,goldfield:.25,quarry:.3}
test('every new district has moving traffic, about two thirds as dense as on the island',()=>{
  const cars=everybody().filter(c=>c.speed&&!c.quay)
  // Cars on one block of a street, both ways.
  const density=(grid,blocks)=>cars.filter(c=>inside(grid,c)).length/blocks
  const usual=density(island,2*9*8)
  assert.ok(usual>2.8&&usual<3.3)
  for(const a of AREAS){
    const blocks=a.streets.reduce((n,[,,from,to])=>n+to-from,0),part=density(a,blocks)/usual
    assert.ok(part>(quiet[a.id]??.5)&&part<(quiet[a.id]?.7:1.1),`${a.id} ${part.toFixed(2)}`)
  }
})

test('lorries drive at the docks, tankers at the refinery, army trucks at the fort and cabs in the old town',()=>{
  const cars=everybody(),of=id=>cars.filter(c=>c.speed&&inside(AREAS.find(a=>a.id===id),c))
  assert.ok(share(of('docks'),'lorry')>.25)
  assert.ok(share(of('refinery'),'tanker','lorry')>.3)
  assert.ok(share(of('fort'),'armytruck')>.25)
  assert.ok(share(of('oldtown'),'cab')>.15&&share(of('oldtown'),'lorry','tanker')<.1)
  assert.ok(!cars.some(c=>c.kind==='armytruck'&&c.p.x>-400))
})

test('all cars begin on a street that is there, with room between them',()=>{
  const cars=everybody().filter(c=>!c.quay&&(c.speed||Math.abs(c.p.x)>300||c.p.z>300||c.p.z< -800))
  const lanes=new Map()
  for(const c of cars.filter(c=>c.speed)){
    const at=c.axis?c.p.x:c.p.z,line=Math.round((c.axis?c.p.z:c.p.x)/PITCH)
    assert.ok(roadAt(c.axis,line,Math.floor(at/PITCH)),`${c.kind} at ${c.p.x.toFixed(0)},${c.p.z.toFixed(0)}`)
    const key=`${c.axis},${c.sign},${line}`
    lanes.set(key,[...lanes.get(key)??[],c])
  }
  for(const lane of lanes.values())for(const a of lane)for(const b of lane)if(a!==b&&a.outside===b.outside)
    assert.ok(a.p.distanceTo(b.p)>(a.s.z+b.s.z)*.5+.5,`${a.kind} and ${b.kind} at ${a.p.x.toFixed(0)},${a.p.z.toFixed(0)}`)
})

test('without districts the city has the cars that it always had',()=>{
  const cars=traffic(district())
  assert.equal(cars.length,888)
  assert.ok(cars.every(c=>c.kind!=='lorry'&&c.kind!=='armytruck'&&c.errand===-1))
  assert.equal(cars.filter(c=>c.quay).length,60)
})

test('cars drive through the docks and the refinery, turn where a street goes on and never leave it',t=>{
  const {arena,step}=city(t,['docks','refinery'])
  step(2)
  const towns=arena.cars.filter(c=>c.speed&&c.p.x< -470)
  const begun=new Map(towns.map(c=>[c,{x:c.p.x,z:c.p.z,axis:c.axis}])),turned=new Set(),drove=new Set()
  step(25,i=>{
    if(i%10)return
    for(const c of towns){
      const at=c.axis?c.p.x:c.p.z,side=c.axis?c.p.z:c.p.x,line=Math.round(side/PITCH),from=begun.get(c)
      assert.ok(!c.active&&c.body)
      if(c.axis!==from.axis)turned.add(c)
      if(Math.hypot(c.p.x-from.x,c.p.z-from.z)>40)drove.add(c)
      if(!c.turn?.travel)assert.ok(roadAt(c.axis,line,Math.floor(at/PITCH))&&Math.abs(side-line*PITCH)<7,
        `${c.kind} at ${c.p.x.toFixed(0)},${c.p.z.toFixed(0)}`)
    }
  })
  assert.ok(towns.length>80&&drove.size>towns.length*.7&&turned.size>10,`${towns.length} ${drove.size} ${turned.size}`)
})

test('a bridge to a new district is an ordinary road, the other one keeps its turning place',t=>{
  const {arena,step}=city(t,['docks'],-330,56),loops=k=>arena.cars.filter(c=>c.quay?.bridge.k===k).length
  assert.ok(loops(1)===0&&loops(3)===30)
  step(2)
  // Whoever began in the streets of one side and is on the deck a little later.
  const west=new Set(),centre=new Set(),there=new Set(),back=new Set()
  for(const c of arena.cars)if(c.speed&&!c.quay){
    if(c.p.x< -470)west.add(c)
    else if(c.p.x> -232)centre.add(c)
  }
  step(30,i=>{
    if(i%30)return
    for(const c of west)if(c.p.x> -458)back.add(c)
    for(const c of centre)if(c.p.x< -242)there.add(c)
  })
  assert.ok(there.size>0&&back.size>0,`${there.size} ${back.size}`)
  assert.ok(arena.cars.every(c=>!c.active))
})

test('drivers prefer the side of a bridge that has more room',()=>{
  const b=new Balance(),at=(x,z)=>({p:{x,z}}),all=()=>true
  const west=Array.from({length:10},()=>at(-600,0)),centre=Array.from({length:10},()=>at(0,0))
  b.begin([...west,...centre],all)
  assert.ok(b.wants(1,true)&&b.wants(1,false))
  b.count([...west.slice(5),...centre],all)
  assert.ok(b.wants(1,true)&&!b.wants(1,false))
  assert.equal(b.emptiest(),2)
  assert.equal(b.emptiest(shore=>shore!==2),-1)
  b.count([...west,...centre.slice(3)],all)
  assert.ok(!b.wants(1,true)&&b.wants(1,false))
  assert.equal(b.emptiest(),0)
})

test('for lost cars new ones come through the tunnels, and go on to the shore that has too few',t=>{
  const {arena,step}=city(t,['docks'],-690,-20)
  step(3)
  const known=new Set(arena.cars),lost=arena.cars.filter(c=>c.speed&&!c.quay&&Math.abs(c.p.x)<200&&Math.abs(c.p.z)<200).slice(0,40)
  for(const c of lost)arena.remove(c)
  let first=null
  step(35,()=>{
    if(!first){
      first=arena.cars.find(c=>!known.has(c)&&!c.quay&&!c.listed)
      if(first)assert.ok(first.p.x< -OUTER.side&&first.errand===0,`${first.p.x} ${first.errand}`)
    }else assert.ok(Math.abs(first.p.z-PITCH)<8&&first.axis===1,'it has turned off')
  })
  const fresh=arena.cars.filter(c=>!known.has(c)&&!c.quay&&!c.listed)
  assert.ok(fresh.length>4&&fresh.length<=lost.length&&first.p.x> -OUTER.side+120,`${fresh.length} ${first?.p.x}`)
  assert.ok(fresh.every(c=>!c.active&&c.body))
})

test('lights hang where the pictures show them: at Fernhill only on the avenue',()=>{
  const {unlit,bridges,deckOf}=new TrafficGrid(null,whole())
  assert.ok(unlit[junctionAt(-5,-18)]&&unlit[junctionAt(7,-20)])
  assert.ok(!unlit[junctionAt(1,-18)]&&!unlit[junctionAt(-9,1)]&&!unlit[junctionAt(0,0)])
  assert.deepEqual(bridges.map(b=>b.k),crossings.map(c=>c.k))
  assert.ok(deckOf)
})
