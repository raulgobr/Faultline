import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Arena} from '../src/game/arena.js'
import {Physics,stepSize as dt} from '../src/game/physics.js'
import {createStructures} from '../src/game/steelwork.js'
import {BURN,COOL,REACH} from '../src/game/cutter.js'
import {graspUnits} from '../src/game/well-units.js'
import {vec} from '../src/game/common.js'
import {bossRun} from './helpers/boss.js'
import {demolition,lay} from './helpers/charges.js'

await Physics.ready()
const IMPULSE=0,CUTTER=1,ahead=vec(0,0,-1)

// The city with a tool in hand, from high up unless a test stands somewhere else.
function bench(t,areas=false){
  const events=[]
  let arena=null
  arena=new Arena('free',(kind,p,size)=>{events.push({kind,p:p?.clone?.(),size})},false,{areas})
  t.after(()=>arena.dispose())
  const step=(seconds,{origin=vec(0,300,0),dir=ahead,weapon=CUTTER,fire=false}={},each)=>{
    for(let i=Math.round(seconds/dt);i>0;i--){
      arena.step(dt,{origin,dir,weapon,fire})
      if(each?.()===false)return
    }
  }
  return {arena,step,of:kind=>events.filter(e=>e.kind===kind)}
}
// 24 metres in front of the street side of a tower, level with one of its floors.
function front(arena,floor){
  const b=arena.city.towers.find(o=>o.x===28&&o.z===28),wall=vec(b.x+1.2,b.base+floor*4+2,b.z+b.d/2)
  return {row:b.rows[floor],face:b.rows[floor].tiles.filter(a=>a.j===b.nz-1),wall,origin:wall.clone().setZ(wall.z+24)}
}

test('the cutter burns for three seconds, goes out with a hiss and is back after two',t=>{
  const {arena,step,of}=bench(t),press={fire:true}
  let burning=0
  step(BURN+COOL-.1,press,()=>{if(arena.beam)burning++})
  assert.ok(Math.abs(burning*dt-BURN)<.05,(burning*dt).toFixed(2)+' s of beam')
  assert.ok(arena.cutterHot&&!arena.beam&&of('cutterHiss').length===1)
  step(.2,press)
  assert.ok(arena.beam&&!arena.cutterHot)
  // It cools while it rests, and a few taps do not heat it.
  step(1)
  assert.equal(arena.cutterHeat,0)
  for(let i=0;i<6;i++){
    step(.1,press)
    step(.5)
  }
  assert.ok(arena.cutterHeat<.1)
  arena.rules={endless:true}
  step(BURN+1,press)
  assert.ok(arena.beam&&arena.cutterHeat===0)
})

test('its beam ends after 120 metres',t=>{
  const {arena,step}=bench(t),b=arena.city.towers[0]
  for(const [metres,free] of [[REACH+6,true],[REACH-6,false]]){
    const origin=vec(b.x,b.top+metres,b.z)
    step(dt,{origin,dir:vec(0,-1,0),fire:true})
    assert.equal(arena.beamFree,free)
    assert.ok(arena.beam.distanceTo(origin)<=REACH+.01)
  }
})

test('one beam is enough for a leg of the heaviest harbor crane',t=>{
  const {arena,step}=bench(t,['docks'])
  arena.physics.mounting?.finish()
  arena.structures=createStructures(arena)
  arena.systems=[arena.structures]
  const leg=arena.structures.list.find(s=>s.name==='CRANE 1').members.find(m=>!m.on?.length)
  let origin,dir
  for(let i=0;i<16;i++){
    const a=i*Math.PI/8
    origin=leg.p.clone().add(vec(Math.sin(a)*20,1,Math.cos(a)*20))
    dir=leg.p.clone().sub(origin).normalize()
    if(arena.physics.ray(origin,dir,60,null,true)?.obj===leg)break
  }
  step(BURN,{origin,dir,fire:true},()=>leg.standing)
  assert.ok(!leg.standing&&!arena.cutterHot,'heat '+arena.cutterHeat.toFixed(2))
})

test('one beam breaks a knee of Goliath, and his hull hardly notices it',t=>{
  const run=bossRun(t,{x:0,z:20}),{arena,player,boss}=run
  run.ashore(0,62)
  const leg=boss.model.legs[0]
  const burn=(seconds,at)=>{
    arena.cutterHeat=0
    for(let i=seconds/dt;i>0&&!leg.broken;i--)arena.step(dt,{origin:player.eye,dir:at.clone().sub(player.eye).normalize(),weapon:CUTTER,fire:true})
  }
  player.eye.copy(boss.model.hull.p).add(vec(0,4,-30))
  const before=boss.hp
  burn(2,boss.model.hull.p)
  assert.ok(before-boss.hp<before*.05)
  player.eye.copy(leg.knee).add(vec(4,3,-26))
  burn(BURN,leg.knee)
  assert.ok(leg.broken&&!arena.cutterHot)
})

test('after the last upgrade one pulse takes the whole row of columns',t=>{
  const {arena,step}=bench(t)
  for(const [sweep,floor] of [[false,1],[true,4]]){
    arena.perks={sweep}
    const {row,face,origin}=front(arena,floor)
    step(dt,{origin,fire:true})
    const gone=row.tiles.filter(a=>!a.alive)
    assert.equal(gone.length,sweep?face.length:1)
    assert.ok(gone.every(a=>face.includes(a)))
    step(.2)
  }
})

test('after the last upgrade a bolt leaves a hole in the first wall and bursts behind it',t=>{
  for(const pierce of [false,true]){
    const {arena,step,of}=bench(t),{wall,origin}=front(arena,4)
    arena.perks={pierce}
    const {tile,p}=arena.physics.ray(origin,ahead,60,null,true)
    assert.ok(p.distanceTo(wall)<2)
    step(dt,{origin,weapon:IMPULSE,fire:true})
    step(.7,{origin,weapon:IMPULSE})
    const [blast]=of('blast'),behind=p.z-blast.p.z
    assert.equal(behind>3,pierce,`it burst ${behind.toFixed(1)} m behind the wall`)
    assert.equal(of('pierce').length,pierce?1:0)
    assert.ok(!tile.alive)
  }
})

test('a well reports how many of them it holds, and counts each of them once',()=>{
  const heard=[],unit=(kind,x)=>({kind,hp:1,body:{},p:vec(x,0,0),dislodged:true})
  const units=[unit('patrol',3),unit('truck',-4),unit('patrol',60)],well={p:vec(0,5,0)}
  const arena={time:0,physics:{},perks:null,response:{units},emit:(kind,p,n)=>heard.push([kind,n])}
  const hold=()=>{graspUnits(arena,well,1,dt);graspUnits(arena,well,1,dt)}
  hold()
  arena.perks={drag:1}
  hold()
  units[2].p.x=9
  hold()
  assert.deepEqual(heard,[['wellCaught',1],['wellCaught',2],['wellCaught',3]])
})

test('charges go off from the bottom up, and after the last upgrade in the order of setting',()=>{
  for(const order of [false,true]){
    const run=demolition({perks:{charges:15,order}}),b=run.arena.city.towers[0]
    lay(run,b,[[0,1]],1)
    lay(run,b,[[0,2]],0)
    assert.equal(run.charges.limit,15)
    assert.equal(run.charges.trigger(),true)
    run.live(60)
    const [first,last]=run.heard.filter(e=>e.kind==='chargeBlow').map(e=>e.p.y)
    assert.equal(first<last,!order)
    run.arena.dispose()
  }
})
