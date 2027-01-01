import test from 'node:test'
import assert from 'node:assert/strict'
import {Arena} from '../src/game/arena.js'
import {Physics} from '../src/game/physics.js'
import {Player} from '../src/game/player.js'
import {createSystems,hearSystems} from '../src/game/systems.js'
import {stockGarage} from '../src/game/garage.js'
import {board,drive} from '../src/game/pilot.js'
import {vec} from '../src/game/common.js'
import {flatAt} from '../src/game/world.js'
import {lotAt} from '../src/game/country-cover-field.js'
import {PASTURES} from '../src/game/livestock-plan.js'
import {ROUNDS,course} from '../src/game/areas/goldfield-rounds.js'
import {furnish} from '../src/game/cabin-parts.js'
import {flat,stand,upright} from './helpers/wheels.js'

await Physics.ready()
const dt=1/60
function farm(t){
  let arena
  const player=new Player(),keys=new Set(),input={held:k=>keys.has(k),consumeFire:()=>false,stickX:0,stickY:0}
  arena=new Arena('free',(...a)=>{if(arena?.listeners)hearSystems(arena,...a)},false,{areas:['goldfield']})
  t.after(()=>arena.dispose())
  player.eye.set(719,1.7,-1048)
  createSystems(arena,player)
  stockGarage(arena)
  const run=(seconds,held='')=>{
    keys.clear()
    for(const k of held.split(' '))if(k)keys.add(k)
    for(let i=0;i<seconds/dt;i++)arena.step(dt,player.craft?drive(arena,player,input,dt):{origin:player.eye,dir:player.dir,weapon:0,fire:false,rate:1})
  }
  return {arena,player,run}
}
for(const [kind,fastest] of [['tractor',15],['combine',10.5]])test(`the ${kind} waits in the yard, and whoever takes it drives off across the grass`,t=>{
  const {arena,player,run}=farm(t),entry=arena.garage.find(e=>e.kind===kind)
  assert.ok(entry,'one stands there')
  const u=entry.obj
  run(1)
  stand(player,u)
  assert.ok(board(arena,player)&&player.craft.obj===u,'taken')
  const from=u.p.clone(),angle=()=>u.reelAngle??0,before=angle()
  let top=0,level=1
  for(let i=0;i<12;i++){
    run(.5,'KeyW')
    top=Math.max(top,flat(u))
    level=Math.min(level,upright(u))
  }
  assert.ok(u.p.distanceTo(from)>14,`${u.p.distanceTo(from).toFixed(1)} m in six seconds`)
  assert.ok(top<fastest,`${top.toFixed(1)} m/s`)
  assert.ok(level>.9,`upright ${level.toFixed(2)}`)
  if(u.reel)assert.ok(angle()!==before,'its reel turns')
})
test('in a field the harvester lays the crop down as wide as its table, on the road it does not',t=>{
  const {arena}=farm(t),u=arena.garage.find(e=>e.kind==='combine').obj,laid=[]
  arena.cover={tread:{press:(...a)=>laid.push(a)}}
  arena.farms.reels=[u]
  const go=(x,z)=>{
    u.p.set(x,2,z)
    u.speed=4
    laid.length=0
    arena.farms.thresh(dt)
    return laid.length
  }
  assert.equal(go(784,-1000),0)
  assert.ok(!u.mowing)
  assert.equal(go(690,-760),1)
  const [x,z,wide]=laid[0]
  assert.ok(u.mowing&&wide>3&&Math.hypot(x-690,z+760)>3,'in front of it')
  u.hp=0
  assert.equal(go(690,-760),0,'a wreck does not mow')
})
test('the rounds in the fields end where they begin and stay clear of roads and fences',()=>{
  for(const r of ROUNDS){
    const road=course(r),a=road[0],b=road.at(-1)
    assert.ok(Math.hypot(a.x-b.x,a.z-b.z)<2&&Math.abs(Math.sin((a.yaw-b.yaw)/2))<.03,`${r.kind} closes its round`)
    for(const [i,p] of road.entries()){
      const q=road[(i+1)%road.length]
      assert.ok(Math.hypot(p.x-q.x,p.z-q.z)<2&&Math.cos(p.yaw-q.yaw)>.97,`${r.kind} makes no jump at ${i}`)
      assert.ok(!flatAt(p.x,p.z)&&!PASTURES.some(f=>p.x>f.left-4&&p.x<f.right+4&&p.z>f.top-4&&p.z<f.bottom+4),`${r.kind} at ${p.x.toFixed()} ${p.z.toFixed()}`)
    }
    assert.ok(road.filter(p=>lotAt(p.x,p.z)).length>road.length*.85)
  }
})
test('a farmer works in the field, waits for who stands in his way, and runs when his machine is shot or taken',t=>{
  const {arena,player,run}=farm(t),[a]=arena.farms.rounds.list,{u}=a,from=u.p.clone(),ahead=m=>vec(0,0,-m).applyQuaternion(u.q).add(u.p)
  player.eye.copy(ahead(60)).y+=2
  run(5)
  assert.ok(u.p.distanceTo(from)>8,`${u.p.distanceTo(from).toFixed(1)} m`)
  const rooms={seen:0,parts(list,p,q,tag,x,n){this.seen=n}},inCab=()=>{furnish(rooms,u.inside,u,u.p,u.q);return rooms.seen===u.inside.length}
  assert.ok(u.mowing&&u.inside.at(-1).rider&&inCab(),'somebody sits behind the panes')
  player.eye.copy(ahead(12)).setY(u.p.y)
  run(4)
  assert.ok(u.speed<.01,'it waits')
  const people=[]
  arena.crowd={people:[],maxPeople:9,time:0,add:p=>{const a={p,style:{}};people.push(a);return a},alarm(){},step(){}}
  u.hp*=.5
  arena.farms.rounds.step(dt)
  assert.ok(a.free&&!inCab(),'the seat is empty')
  assert.ok(people.length===1&&people[0].style.coat===u.inside.at(-1).color,'and the same coat runs across the field')
  assert.ok(arena.garage.some(e=>e.obj===u),'and anybody can take it')
  const [,b]=arena.farms.rounds.list
  arena.farms.event('blast',b.u.p.clone().setX(b.u.p.x-70),4)
  arena.farms.rounds.step(dt)
  assert.ok(!b.free,'what goes off far away does not trouble anybody')
  arena.farms.event('blast',b.u.p.clone().setX(b.u.p.x+18),4)
  arena.farms.rounds.step(dt)
  assert.ok(b.free&&people.length===2,'a blast close by does')
  arena.crowd=null
})
