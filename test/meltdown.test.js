import test from 'node:test'
import assert from 'node:assert/strict'
import {vec} from '../src/game/common.js'
import {Arena} from '../src/game/arena.js'
import {Physics} from '../src/game/physics.js'
import {createSystems,hearSystems} from '../src/game/systems.js'
import {COUNTDOWN} from '../src/game/reactor.js'
import {NEED} from '../src/game/reactor-cooling.js'

// The whole city with the power station. The player hovers over the water in the west.
async function station(t,eye=vec(330,40,-330)){
  await Physics.ready()
  const heard=[]
  const a=new Arena('free',(kind,p,size,dir,obj)=>{
    heard.push({kind,size,obj,at:a.time})
    if(a.listeners)hearSystems(a,kind,p,size,dir,obj)
  },false,{areas:['power']})
  const player={eye,dir:vec(1,0,0),velocity:vec(),arrival:0,grounded:false}
  createSystems(a,player)
  t.after(()=>a.dispose())
  const input={origin:eye,dir:player.dir,weapon:0,fire:false},{reactor}=a
  return {a,reactor,heard,player,
    run(seconds,look){for(let i=0;i<Math.round(seconds*60);i++){a.step(1/60,input);if(look?.(i)===false)return}},
    // Only the reactor, as if nothing else moved.
    wait(seconds){for(let i=0;i<Math.round(seconds*20);i++){a.time+=.05;reactor.step(.05)}},
    told:kind=>heard.filter(h=>h.kind===kind).length}
}
const wreck=(a,s)=>{for(const m of s.members)if(m.standing)a.structures.dismount(m)}
const lose=(a,list,n)=>{for(let i=0;i<n;i++)wreck(a,list[i].s)}

test('the cores heat up without their cooling towers, and faster the more of them are gone',async t=>{
  const {a,reactor,wait,told}=await station(t),{towers}=reactor.cooling
  assert.ok(towers.length>=2&&reactor.cooling.domes.length>0)
  wait(30)
  assert.equal(reactor.heat,0)
  assert.equal(reactor.state,'running')
  lose(a,towers,towers.length-1)
  wait(8)
  const slow=reactor.heat
  assert.ok(slow>.02&&reactor.cooling.share<NEED)
  lose(a,towers,towers.length)
  wait(8)
  assert.ok(reactor.heat-slow>slow*1.3,'heat '+slow+' then '+reactor.heat)
  wait(20)
  assert.equal(reactor.state,'alarm')
  assert.equal(told('reactorAlarm'),1)
  assert.ok(reactor.hud().bar>.3)
  for(let i=0;i<200&&reactor.state==='alarm';i++)wait(.5)
  assert.equal(reactor.state,'critical')
  assert.equal(told('reactorCritical'),1)
})

test('crews at the core can bring it back while enough cooling stands',async t=>{
  const {a,reactor,wait}=await station(t),{towers}=reactor.cooling
  lose(a,towers,towers.length-1)
  wait(45)
  assert.equal(reactor.state,'alarm')
  const {heat,p}=reactor
  a.response={units:[1,2,3].map(()=>({kind:'engine',hp:90,stopped:true,p:p.clone()}))}
  wait(6)
  assert.ok(reactor.heat<heat,'it cools down')
  wait(150)
  assert.equal(reactor.state,'running')
  assert.equal(reactor.heat,0)
  a.response=null
})

test('pumps stop with the current, unless the diesels run',async t=>{
  const {a,reactor,wait}=await station(t),{diesels}=reactor.cooling
  a.power.cut(0,0,Infinity,Infinity)
  wait(20)
  assert.equal(reactor.heat,0)
  lose(a,diesels,diesels.length)
  wait(20)
  assert.ok(reactor.heat>.1)
})

test('a dome that breaks open or takes a heavy hit goes at once, a bolt only scratches it',async t=>{
  const {a,reactor,wait,told}=await station(t),[dome]=reactor.cooling.domes,p=dome.p.clone().setY(dome.height*.6)
  reactor.event('blast',p,9.65)
  assert.equal(reactor.state,'running')
  reactor.event('blast',dome.p.clone().setX(dome.p.x+90),17)
  assert.equal(reactor.state,'running')
  reactor.event('bombDrop',p,1)
  reactor.event('blast',p,10.5)
  assert.equal(reactor.state,'critical')
  assert.equal(reactor.left,COUNTDOWN)
  assert.ok(Math.hypot(reactor.p.x-dome.p.x,reactor.p.z-dome.p.z)<1)
  assert.equal(told('reactorBlast'),0)
  wait(COUNTDOWN+.2)
  assert.equal(told('reactorBlast'),1)
})
