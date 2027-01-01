import {test} from 'node:test'
import assert from 'node:assert/strict'
import {bossRun,vec,dt} from './helpers/boss.js'
import {Arena} from '../src/game/arena.js'
import {Player} from '../src/game/player.js'
import {PITCH,FORWARD} from '../src/game/common.js'
import {Route} from '../src/game/boss-route.js'
import {Response} from '../src/game/response.js'
import {highest} from '../src/game/weather-strike.js'

// Faults that a second reader found where the systems meet the larger world.

test('Goliath sees no streets in the halls of the fort, the docks and the refinery',()=>{
  const route=new Route(),spot=vec(),nodes=new Map()
  for(let n=0;n<route.far.length;n++){
    route.place(n,spot)
    nodes.set(spot.x+','+spot.z,n)
  }
  const cost=(x,z,a,b)=>{
    route.plan({x,z})
    return route.far[nodes.get(a+','+b)]
  }
  // Streets beyond the edge of the map used to count in the row below.
  for(const [x,z,a,b] of [[-560,-224,-560,-168],[-560,112,-560,168],[-672,-112,-616,-112],[-672,0,-616,0],[-616,224,-560,224]])
    assert.ok(cost(x,z,a,b)>2,`a street from ${x},${z} to ${a},${b}`)
  assert.equal(cost(-672,0,-672,56),1)
})

test('Goliath has a way to everybody in the towns, on the runways and among the freight',()=>{
  const route=new Route(),at=vec()
  for(const [name,x,z] of [['Meridian',1176,0],['the runways',0,1100],['Cargo City',-900,700],['Pinewood',-868,-1064],['Goldfield',784,-1036]]){
    const p=vec(x,0,z)
    route.plan(p)
    const from=route.landing(p)
    assert.ok(from,name+': nowhere to come from')
    assert.ok(Math.hypot(from.x-x,from.z-z)<700,`${name}: it rises far away, at ${from.x},${from.z}`)
    let n=from.node
    while(route.next[n]>=0)n=route.next[n]
    route.place(n,at)
    assert.ok(Math.hypot(at.x-x,at.z-z)<PITCH,`${name}: it stops at ${at.x},${at.z}`)
  }
})

test('Goliath comes ashore in Meridian',t=>{
  const run=bossRun(t,{x:1176,z:8}),{arena,boss,player,response}=run
  boss.summon()
  const far=()=>Math.hypot(boss.walk.at.x-player.eye.x,boss.walk.at.z-player.eye.z)
  for(let i=0;i<120/dt&&far()>110;i++){
    response.hp=100
    response.coolAt=Infinity
    arena.time+=dt
    boss.step(dt)
    if(i%90===0)arena.rebuild()
  }
  assert.ok(far()<=110,`still ${Math.round(far())} m away at ${Math.round(boss.walk.at.x)},${Math.round(boss.walk.at.z)}`)
})

test('lightning finds the mast on the mountain and ends at its tip',()=>{
  const peak={p:vec(30,140,-1700),height:20},valley={p:vec(-10,0,-1700),height:50}
  const found=highest({city:{towers:[]},structures:{list:[valley,peak]}},0,-1700,()=>1)
  assert.ok(found.structure===peak)
  assert.equal(found.p.y,160)
})

test('without radio, radar and tower a helicopter still finds somebody below it',()=>{
  const arena={time:0,objects:[],city:{towers:[]},ruins:[],lamps:[],score:{multiplier:1},structures:{list:[]},
    physics:{ray:()=>null,attach(){}},crowd:{armed:[]},meridian:{silent:60},emit(){}}
  const r=arena.response=new Response(arena,{eye:vec(0,2,0),dir:FORWARD.clone(),velocity:vec(),yaw:0,weapon:1})
  const near=(a,b)=>Math.abs(a-b)<1
  r.searching=true
  r.command.lost=1
  // The widest of their three circles: 62 m out and 36 m up.
  assert.ok(r.rangeOf('helicopter')>Math.hypot(62,36),'sees only '+Math.round(r.rangeOf('helicopter'))+' m')
  // One loss alone counts as ever.
  r.command.lost=0
  assert.ok(near(r.rangeOf('helicopter'),207*.35))
  arena.meridian.silent=0
  r.command.lost=1
  assert.ok(near(r.rangeOf('helicopter'),207*.5))
})

test('with radio, radar, tower and mast gone the pursuit finds somebody again who stands in the open by day',t=>{
  const arena=new Arena('free',()=>{},false,{areas:false}),player=new Player()
  t.after(()=>arena.dispose())
  const r=arena.response=new Response(arena,player)
  r.reinforcements=()=>{}
  // On the runway, with nothing to hide behind, and everybody looks for him there.
  player.eye.set(0,1.7,1100)
  Object.assign(r,{level:6,points:1800,coolAt:Infinity,searching:true,reveal:arena.time})
  r.lastKnown.copy(player.eye)
  arena.meridian={silent:60}
  Object.assign(r.command,{posts:[],lost:1,silentUntil:60})
  // As many as the difficulty allows, each on a circle of its own.
  for(let i=0;i<3;i++)r.deploy('helicopter',r.lastKnown)
  assert.ok(r.units.length)
  let near=Infinity
  while(r.searching&&arena.time<50){
    r.hp=100
    arena.step(dt,{origin:player.eye,dir:player.dir,weapon:0,fire:false})
    for(const u of r.units)near=Math.min(near,u.p.distanceTo(player.eye))
  }
  assert.ok(!r.searching,`not found in ${Math.round(arena.time)} s, with a helicopter ${Math.round(near)} m away`)
  assert.ok(r.lastKnown.distanceTo(player.eye)<.01)
})
