import test from 'node:test'
import assert from 'node:assert/strict'
import {vec,ID,UP} from '../src/game/common.js'
import {Crowd} from '../src/game/crowd.js'
import {MOOD} from '../src/game/crowd-mood.js'
import {approach,driveUnit} from '../src/game/dispatch.js'
import {inView} from '../src/game/spawn-sight.js'

const dt=1/60
const eye=vec(0,2,0)
function fixture(kind,p=vec(1.9,1,20)){
  const unit={p,kind,stopped:true,hp:100,q:ID,s:vec(2.4,2.6,7),military:true,v:vec()}
  const arena={city:{towers:[],props:[]},cars:[],ruins:[],falling:[],physics:{ray:()=>null},
    response:{units:[unit],hidden:true,level:1},fx:{fires:[]}}
  const c=arena.crowd=new Crowd(arena)
  while(c.people.length)c.remove(c.people.length-1)
  c.refreshBins()
  return {arena,c,unit}
}
const run=(c,seconds,each)=>{for(let i=0;i<Math.round(seconds/dt);i++){c.step(dt,eye);each?.()}}
const pile=(x,z)=>({p:vec(x,0,z),s:vec(6,2,6),steps:[]})

test('DUTY-01 firefighters without a fire search along the ruin and leave it for a new blaze',()=>{
  const {arena,c}=fixture('engine')
  arena.ruins.push(pile(12,30))
  let nearest=99,seen=0
  run(c,16,()=>{
    for(const a of c.people)if(a.mood===MOOD.SEARCHING){
      seen++
      nearest=Math.min(nearest,Math.hypot(a.p.x-12,a.p.z-30))
    }
  })
  assert.ok(seen>120&&nearest<6)
  arena.fx.fires.push({p:vec(6,1,24),r:2,life:30})
  run(c,1)
  assert.ok(c.people.every(a=>a.aiming&&a.mood===MOOD.CALM))
})

test('DUTY-02 someone with a bad leg is treated and walks better afterwards',()=>{
  const {c}=fixture('engine')
  run(c,1.5)
  const a=c.add(vec(10.8,.22,24))
  a.from=a.dest;a.dest=a.from.links[0]
  c.limp(a,.8,90)
  let treated=false
  run(c,18,()=>{treated||=c.people.some(b=>b.mood===MOOD.TREATING&&b.partner===a)})
  assert.ok(treated)
  assert.ok(a.limp>0&&a.limp<.4&&!a.partner&&!a.act)
})

test('DUTY-03 officers who see no target hold the cordon with their back to the ruin',()=>{
  const {c}=fixture('patrol',vec(1.9,1,50))
  const section={kind:'falling',materialVolume:900,s:vec(20,20,20),p:vec(20,9,0)}
  c.event('collapse',vec(20,30,0),14,vec(0,0,-1),section)
  c.event('impact',vec(20,.5,-6),12,UP,section)
  run(c,9)
  const officers=c.people.filter(a=>a.role==='patrol'),zone=c.danger.zones[0]
  assert.equal(officers.length,2)
  for(const a of officers){
    assert.equal(a.mood,MOOD.GUARDING)
    assert.ok(a.face.x*(a.p.x-zone.p.x)+a.face.z*(a.p.z-zone.p.z)>0)
  }
})

const patrol=()=>({kind:'patrol',military:true,s:vec(2.05,1.5,4.7),hp:75,v:vec(),speed:0,p:vec(),q:null,stopped:false})
const street=player=>({city:{towers:[],props:[]},cars:[],objects:[],active:[],ruins:[],time:0,
  physics:{ray:()=>null},response:{units:[],player}})
const looking=(eye,yaw=0)=>({eye,yaw,pitch:0,dir:vec(-Math.sin(yaw),0,-Math.cos(yaw))})

test('DUTY-04 a unit starts behind the player, or behind a building, and never in plain view',()=>{
  for(const yaw of [0,Math.PI*.5,Math.PI,-Math.PI*.5])for(let n=1;n<=4;n++){
    const arena=street(looking(vec(2,1.7,8),yaw)),u=patrol()
    assert.ok(approach(arena,u,vec(2,0,8),n))
    assert.ok(!inView(arena,u.p),'yaw '+yaw.toFixed(1)+', unit '+n)
  }
  // With a wall across the view, the same street may be used again.
  const arena=street(looking(vec(2,1.7,8)))
  assert.ok(inView(arena,vec(2,0,-70)))
  arena.physics.ray=()=>({dist:20})
  assert.ok(!inView(arena,vec(2,0,-70)))
})

test('DUTY-05 a patrol stops for a person on the road and drives on once they have left',()=>{
  const {arena,c}=fixture('engine')
  arena.response.units.length=0
  Object.assign(arena,{objects:[],active:[],time:0,response:{units:[],player:looking(vec(200,2,200))}})
  const u=patrol()
  assert.ok(approach(arena,u,vec(0,0,0),1))
  const {fx,fz}={fx:u.route.first.x,fz:u.route.first.z}
  const a=c.add(vec(u.p.x+fx*30,.02,u.p.z+fz*30))
  a.down=9
  c.fallen.push(a)
  let closest=99
  for(let i=0;i<60*8;i++){
    arena.time+=dt
    driveUnit(arena,u,dt)
    c.step(dt,vec(200,2,200))
    closest=Math.min(closest,a.p.distanceTo(u.p))
  }
  assert.ok(!a.dead&&closest>2.8&&u.speed<.2,closest.toFixed(1)+' m away at '+u.speed.toFixed(1)+' m/s')
  c.remove(c.people.indexOf(a))
  const before=u.route.travel
  for(let i=0;i<60*3;i++){arena.time+=dt;driveUnit(arena,u,dt)}
  assert.ok(u.route.travel>before+8)
})

test('DUTY-06 a patrol stops short of the player and drives on once the lane is free',()=>{
  const player={...looking(vec()),velocity:vec(),vanished:false,traffic:{watch(){}}}
  const arena=street(player),u=patrol()
  assert.ok(approach(arena,u,vec(0,0,0),1))
  arena.trafficGrid={player}
  const {x:fx,z:fz}=u.route.first,half=u.s.z*.5
  player.eye.set(u.p.x+fx*34,1.7,u.p.z+fz*34)
  const drive=seconds=>{for(let i=0;i<seconds*60;i++){arena.time+=dt;driveUnit(arena,u,dt)}}
  drive(7)
  const gap=(player.eye.x-u.p.x)*fx+(player.eye.z-u.p.z)*fz-half
  assert.ok(gap>1&&gap<6&&u.speed<.1,`stands ${gap.toFixed(1)} m away at ${u.speed.toFixed(1)} m/s`)
  // It passes below someone who takes off.
  player.eye.y=30
  const before=u.route.travel
  u.stopped=false
  u.route.staged=0
  drive(3)
  assert.ok(u.route.travel>before+8)
})

test('DUTY-07 a medic who is cut off gives up, and the patient walks on',()=>{
  const {c}=fixture('engine')
  run(c,1.5)
  const a=c.add(vec(10.8,.22,24))
  a.from=a.dest;a.dest=a.from.links[0]
  c.limp(a,.8,120)
  run(c,2)
  const medic=a.partner
  assert.ok(medic&&a.act)
  // Rubble holds the crew where they stand.
  const crew=c.people.filter(b=>b.role==='engine').map(b=>[b,b.p.clone()])
  let waited=0
  run(c,20,()=>{
    for(const [b,p] of crew)b.p.copy(p)
    if(a.act)waited+=dt
  })
  assert.ok(waited<15&&!a.partner&&!a.act&&!medic.partner,`held for ${waited.toFixed(1)} s`)
  assert.ok(a.p.distanceTo(vec(10.8,.22,24))>2)
})
