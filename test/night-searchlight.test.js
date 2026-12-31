import {test} from 'node:test'
import assert from 'node:assert/strict'
import {vec,quat} from '../src/game/common.js'
import {Batch} from '../src/game/geometry.js'
import {BEAM,LightList} from '../src/game/effects-lights.js'
import {nightEffects} from '../src/game/effects-night.js'
import {stepSearchlight} from '../src/game/searchlights.js'

const dt=1/60
const helicopter=(more={})=>({kind:'helicopter',hp:90,band:0,orbit:1,p:vec(30,48,-20),q:quat(),s:vec(3,3,9),...more})
const response=(more={})=>({level:3,hidden:false,searching:false,lastKnown:vec(0,1,0),player:{eye:vec(4,1.7,6),dir:vec(0,0,-1)},units:[],...more})
const world=(r,hit=null)=>({time:0,look:'night',response:r,cars:[],physics:{ray:()=>hit}})
const effects=look=>{
  const fx={look,glow:new Batch(),alpha:new Batch(),lit:new LightList()}
  fx.lit.begin(vec(4,1.7,6),look==='night'?1:0)
  return fx
}
const view=(look='night')=>({look,eye:vec(4,1.7,6),alpha:1})
const flat=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
const run=(u,r,arena,seconds,each=()=>{})=>{
  let l
  for(let i=0;i<seconds*60;i++){arena.time+=dt;l=stepSearchlight(u,r,arena,dt);each(l)}
  return l
}

test('The spot sweeps around the last known place and does not know where a hidden player is',()=>{
  const r=response({hidden:true}),u=helicopter(),arena=world(r),seen=[]
  r.player.eye.set(300,1.7,300)
  const l=run(u,r,arena,40,l=>seen.push(l.at.clone()))
  assert.equal(l.found,false)
  assert.ok(seen.every(p=>flat(p,r.lastKnown)<75))
  const width=k=>Math.max(...seen.slice(300).map(p=>p[k]))-Math.min(...seen.slice(300).map(p=>p[k]))
  assert.ok(width('x')>30&&width('z')>30,'it covers a block')
})
test('Once seen, the player is found within seconds, followed on foot and lost again when he hides',()=>{
  const r=response({hidden:true}),u=helicopter(),arena=world(r)
  run(u,r,arena,5)
  r.hidden=false
  assert.equal(run(u,r,arena,4).found,true)
  let worst=0
  const l=run(u,r,arena,6,l=>{r.player.eye.x+=7*dt;worst=Math.max(worst,flat(l.at,r.player.eye))})
  assert.ok(worst<3,'the spot stays on a running player')
  r.searching=true
  assert.equal(run(u,r,arena,.1).found,false)
  assert.ok(l===run(u,r,arena,.1),'the lamp stays the same one')
})
test('The spot travels, it never jumps',()=>{
  const r=response(),u=helicopter(),arena=world(r)
  let last=run(u,r,arena,3).at.clone()
  r.player.eye.set(120,1.7,-90)
  run(u,r,arena,4,l=>{
    assert.ok(l.at.distanceTo(last)<72*dt)
    last=l.at.clone()
  })
})
test('A wall ends the beam a little behind the point that was hit',()=>{
  const u=helicopter(),r=response(),free=run(u,r,world(r),.2).reach
  const wall=helicopter(),near=run(wall,r,world(r,{p:wall.p.clone().add(vec(0,-8,-20)),normal:vec(0,0,1)}),.2).reach
  assert.ok(free>200&&near>17&&near<35)
})
test('Only a flying helicopter shines, only after dark, and along the way to its spot',()=>{
  const draw=(look,u)=>{
    const r=response({units:[u]}),arena={...world(r),look},fx=effects(look)
    for(let i=0;i<20;i++)nightEffects.step(fx,dt,arena)
    nightEffects.draw(fx,arena,view(look))
    return fx
  }
  assert.equal(draw('day',helicopter()).lit.beamCount,0)
  const painted=fx=>fx.glow.lists.reduce((sum,l)=>sum+l.count,0)
  assert.equal(painted(draw('day',helicopter())),0)
  assert.ok(painted(draw('night',helicopter()))>=3,'the lamp and two position lights')
  assert.equal(draw('night',helicopter({hp:0})).lit.beamCount,0)
  assert.equal(draw('night',helicopter({failing:true})).lit.beamCount,0)
  const {lit}=draw('night',helicopter()),b=lit.beams
  assert.equal(lit.beamCount,1)
  assert.ok(Math.abs(Math.hypot(b[8],b[9],b[10])-1)<1e-6&&b[9]<-.5,'down to the street')
  assert.equal(draw('storm',helicopter()).lit.beamCount,1)
})
test('The five nearest cars light the road ahead, wrecks and empty ones do not',()=>{
  const car=(z,more={})=>({kind:'sedan',vehicle:true,p:vec(4,.7,z),q:quat(),s:vec(1.9,1.4,4.6),...more})
  const arena=world(response()),fx=effects('night')
  arena.cars=[car(-50),car(-9),car(-12,{wrecked:true}),car(-15),car(-18,{damage:.9}),car(-21),car(-24,{occupied:false}),car(-25,{abandoned:true}),car(-27),car(-30),car(-33),car(-500)]
  nightEffects.draw(fx,arena,view())
  const fronts=Array.from({length:fx.lit.beamCount},(_,i)=>Math.round(fx.lit.beams[i*BEAM+2]+2.42))
  assert.deepEqual(fronts,[-9,-15,-21,-27,-30])
  assert.ok(fx.lit.beams[10]<-.9,'cars look along minus z')
})
