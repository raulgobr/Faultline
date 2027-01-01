import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Arena} from '../src/game/arena.js'
import {Physics} from '../src/game/physics.js'
import {Player} from '../src/game/player.js'
import {Power} from '../src/game/power.js'
import {Response} from '../src/game/response.js'
import {createReactor} from '../src/game/reactor.js'
import {Escape} from '../src/game/reactor-escape.js'
import {createStructures} from '../src/game/steelwork.js'
import {vec} from '../src/game/common.js'

await Physics.ready()
const dt=1/60,ahead=vec(0,0,-1)

// Streets without their traffic, and a player who does nothing.
function city(t,areas,x,z){
  const arena=new Arena('free',()=>{},false,{areas}),player=new Player()
  t.after(()=>arena.dispose())
  player.eye.set(x,2,z)
  const r=arena.response=new Response(arena,player)
  arena.trafficGrid.player=player
  for(const car of [...arena.cars])if(car.speed)arena.remove(car)
  arena.trafficGrid.around.waiting.length=0
  arena.trafficGrid.inflow={next:Infinity,gates:[]}
  r.lastKnown.copy(player.eye)
  const step=()=>{
    r.dispatch=r.advance=r.coolAt=1e9
    r.level=5
    r.hp=100
    r.medics.step=()=>{}
    arena.step(dt,{origin:player.eye,dir:ahead})
  }
  step()
  return {arena,player,r,step}
}

test('police drive slower where the signals are dead, and as fast as before once they are back',t=>{
  const {arena,r,step}=city(t,['oldtown'],100,100)
  arena.power??=new Power(arena)
  const u=r.deploy('patrol',r.lastKnown)
  assert.ok(u?.route)
  const after=seconds=>{
    for(let i=0;i<seconds*60;i++)step()
    return u.speed
  }
  const lit=after(2)
  arena.power.cut(0,0,Infinity,Infinity)
  const dark=after(3)
  arena.power.restore()
  const again=after(2.5)
  assert.ok(u.route.travel<u.route.lead,'it is still on the way')
  assert.ok(lit>18&&dark<lit*.75&&again>dark*1.2,`${lit.toFixed(1)}, ${dark.toFixed(1)}, ${again.toFixed(1)} m/s`)
})

test('both fire engines go to the reactor first and stop where they can help, the city has to wait',t=>{
  const {arena,player,r,step}=city(t,['power','oldtown'],700,-200)
  arena.structures=createStructures(arena)
  const reactor=createReactor(arena,player)
  reactor.step=()=>{}
  const house={life:30,p:vec(480,3,-20),next:0},escape=new Escape(reactor)
  arena.fx={fires:[house]}
  const call=()=>{escape.call();arena.reactor=reactor}
  const engines=()=>r.units.filter(u=>u.kind==='engine'&&u.hp>0)
  for(let i=0;i<60*75&&!(engines().length===2&&engines().every(u=>u.stopped));i++){
    if(i%180===0)call()
    step()
  }
  const away=engines().map(u=>Math.round(Math.hypot(u.p.x-reactor.p.x,u.p.z-reactor.p.z)))
  assert.ok(away.length===2&&away.every(d=>d<150),`${away} m from the core`)
  // Once the core is safe the next call is for the house again.
  r.urgent.until=arena.time
  r.units.length=0
  const calls=[]
  r.deploy=(kind,p)=>{calls.push(p);return null}
  r.alarm=arena.time+9
  r.nextFire=0
  r.tried.clear()
  r.callEngine(arena.time)
  assert.ok(calls.length===1&&calls[0]===house.p)
})

test('a plane crash takes two of the three ambulances before anybody else gets one',t=>{
  const {arena,r}=city(t,['oldtown'],100,100),{medics}=r,house=vec(40,0,-60),field=vec(-100,0,60)
  medics.report(house)
  medics.report(house)
  medics.event('planeCrash',field,14)
  const [first,crash]=medics.sites,order=[]
  first.hurt=6
  assert.ok(crash.crash&&!first.crash)
  for(let i=0;i<40&&order.length<3;i++){
    arena.time+=4
    const n=medics.crews.length
    medics.call(arena.time)
    if(medics.crews.length>n)order.push(medics.crews.at(-1).site===crash?'plane':'house')
  }
  assert.deepEqual(order,['plane','plane','house'])
  // Nobody was hurt there, and they leave again.
  crash.served=true
  assert.equal(medics.wanted(crash),0)
})
