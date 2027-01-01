import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Arena} from '../src/game/arena.js'
import {Physics} from '../src/game/physics.js'
import {Player} from '../src/game/player.js'
import {Power} from '../src/game/power.js'
import {Response} from '../src/game/response.js'
import {Crowd} from '../src/game/crowd.js'
import {district} from '../src/game/district.js'
import {createRides} from '../src/game/areas/pier-rides.js'
import {TURNING} from '../src/game/areas/pier-wheel.js'
import {TUB} from '../src/game/areas/pier-shapes.js'
import {vec,MAT} from '../src/game/common.js'

await Physics.ready()
const dt=1/60,{rides:plan}=district({areas:['pier']})

// The rides alone, with a switch for their current and somebody who stands among them.
function fair(rides=plan){
  const events=[],arena={city:{rides},power:{lit:()=>fairground.on},viewer:vec(600,2,290),time:0,random:()=>.5,
    emit:(kind,p,size,dir,obj)=>events.push({kind,p,size,obj})}
  const system=createRides(arena,{craft:null}),fairground={on:true,arena,events,system,
    run(seconds,each){for(let i=0;i<Math.round(seconds/dt);i++){arena.time+=dt;system.step(dt);each?.()}}}
  return fairground
}
// The turn in every step, which may only ever get smaller or larger by a little.
function turns(o,run,seconds){
  const list=[]
  let was=o.angle
  run(seconds,()=>{list.push(o.angle-was);was=o.angle})
  return list
}
const smooth=(list,most)=>list.every((v,i)=>!i||Math.abs(v-list[i-1])<=most)

test('without current the wheel runs out without a jump, stands still and starts again',()=>{
  const f=fair(),{wheel}=f.system,full=TURNING*dt
  f.run(1)
  f.on=false
  const slower=turns(wheel,f.run,14)
  assert.ok(smooth(slower,Math.abs(full)*.01),'its angle jumps')
  assert.ok(slower.every(v=>v<=0&&v>=full*1.001),'it turns back, or faster than before')
  assert.ok(slower[60]<full*.5&&slower.at(-1)===0,'it stops at once, or never')
  assert.ok(wheel.tubs.every(o=>o.on))
  f.on=true
  const faster=turns(wheel,f.run,14)
  assert.ok(smooth(faster,Math.abs(full)*.01)&&Math.abs(faster.at(-1)-full)<1e-9,'it does not start again')
})

test('a wheel that stands still does not turn while it drops off its axle',()=>{
  const f=fair(),{wheel}=f.system
  f.on=false
  f.run(12)
  f.arena.award=()=>{}
  wheel.release()
  assert.ok(wheel.loose&&wheel.roll.spinning===0)
})

test('the train hangs on its chain until the current is back, and never rolls down again',()=>{
  const f=fair(),{train}=f.system
  Object.assign(train,{wait:0,at:train.station+(train.lift-train.station)*.5,v:4})
  f.on=false
  const places=[]
  f.run(6,()=>places.push(train.at))
  assert.ok(places.every((s,i)=>!i||s>=places[i-1])&&train.v===0,'it rolls back')
  assert.ok(places.at(-1)-places[0]<8&&train.at<train.lift)
  f.run(20)
  assert.equal(train.at,places.at(-1))
  f.on=true
  f.run(8)
  assert.ok(train.at>places.at(-1)+15,'the chain does not pull again')
})

test('out on the line the train still comes home, as far as its brakes',()=>{
  const f=fair(),{train}=f.system
  Object.assign(train,{wait:0,at:train.lift+4,v:5})
  f.on=false
  let fastest=0
  f.run(80,()=>{fastest=Math.max(fastest,train.v)})
  assert.ok(fastest>15&&train.v===0&&train.at>train.brakes,`${fastest.toFixed(1)} m/s, then at ${train.at.toFixed(0)}`)
  f.on=true
  let home=false
  f.run(40,()=>{
    home||=train.at===train.station
    if(home)f.on=false
  })
  // There it waits for the current, and not only for its passengers.
  assert.ok(home&&train.at===train.station,'it never gets to the platform, or leaves it in the dark')
})

test('the small rides slow down and stop, and the drop ride never halts in its fall',()=>{
  const f=fair(),{spinners}=f.system,drop=spinners.find(o=>o.kind==='drop'),round=spinners.filter(o=>o!==drop)
  f.run(12)
  assert.ok(round.every(o=>o.speed>o.pace*.9))
  for(const o of spinners)o.time=10
  f.on=false
  const horse=round.find(o=>o.kind==='carousel').items[0]
  let hop=0,was=horse.p.y
  f.run(22,()=>{hop=Math.max(hop,Math.abs(horse.p.y-was));was=horse.p.y})
  assert.ok(round.every(o=>o.speed===0),'one still turns')
  assert.ok(hop<.012,`its horses jump ${hop.toFixed(3)} m in a step`)
  // It was on its way up, and hangs there.
  const high=drop.p.y
  assert.ok(high>drop.height+3&&high<drop.height+30)
  f.run(10)
  assert.equal(drop.p.y,high)
  f.on=true
  f.run(3)
  assert.ok(drop.p.y>high+2,'it does not go on')
  let falls=false,last=drop.p.y
  f.run(40,()=>{
    if(last-drop.p.y>.1){falls=true;f.on=false}
    last=drop.p.y
  })
  assert.ok(falls&&Math.abs(last-drop.height)<.01,`it hangs ${(last-drop.height).toFixed(1)} m up in the middle of its fall`)
})

test('the bulbs of the small rides go out with the current',()=>{
  const f=fair(),placed=[]
  const scene={eye:f.arena.viewer,visible:()=>true,closeTo:()=>false,model:parts=>parts,tracks:{follow:()=>0},moving:{place:parts=>placed.push(...parts)}}
  const shown=o=>{
    placed.length=0
    o.draw(scene,{alpha:1},false)
    return {all:placed.length,bulbs:placed.filter(a=>a.mat===MAT.GLOW).length}
  }
  f.run(1)
  const before=f.system.spinners.map(shown)
  f.on=false
  f.run(1)
  f.system.spinners.forEach((o,i)=>{
    const {all,bulbs}=shown(o)
    assert.ok(before[i].bulbs>8&&!bulbs&&all===before[i].all-before[i].bulbs,`${o.kind}: ${bulbs} bulbs are lit`)
  })
})

// Somebody to dress the riders, and the desk of the fire brigade with nobody at it.
const dressed=f=>{f.arena.crowd={occupants:{wardrobe:(role,rng,trade)=>({size:.95+.1*rng(),bag:0,trade})}}}
const desk=f=>f.arena.response={units:[],urgent:null,alarm:0}
const engine=p=>({kind:'engine',hp:160,p:p.clone(),site:p.clone()})
const ahead=vec(0,.5,1).normalize()

test('riders stay in their gondolas, and wave and call once the wheel stands still',()=>{
  const f=fair(),{wheel}=f.system,view={eye:vec(560,8,340),alpha:1}
  dressed(f)
  f.arena.viewer=view.eye
  const look=()=>f.system.people(view,ahead,dt).map(o=>({p:o.pose.p.clone(),wave:o.pose.wave}))
  const seated=({p})=>wheel.tubs.some(o=>Math.abs(p.y-o.p.y-TUB.floor)<.5&&Math.hypot(p.x-o.p.x,p.z-o.p.z)<TUB.radius-.3)
  f.run(1)
  const riding=look()
  assert.ok(riding.length>9&&riding.every(seated),`${riding.length} riders`)
  assert.ok(riding.every(o=>!o.wave)&&!f.events.some(e=>e.kind==='panic'),'they wave for fun')
  f.on=false
  f.run(11,look)
  const before=look()
  let most=0
  f.run(9,()=>{most=Math.max(most,look().filter(o=>o.wave>.9).length)})
  const after=look()
  assert.ok(after.length===before.length&&after.every((o,i)=>seated(o)&&o.p.distanceTo(before[i].p)<1e-9),'somebody has left')
  assert.ok(most>=3,`${most} wave`)
  assert.ok(f.events.some(e=>e.kind==='panic'),'nobody calls')
  f.on=true
  f.run(4,look)
  assert.ok(look().every(o=>!o.wave),'they wave while they ride')
  // Nobody sits in a wheel that rolls through the streets, and nobody is drawn from afar.
  view.eye.set(560,8,100)
  assert.equal(look().length,0)
  view.eye.set(560,8,340)
  f.arena.award=()=>{}
  wheel.release()
  assert.equal(look().length,0)
})

test('the pier asks for one engine, keeps it, and lets it go when the current is back',()=>{
  const f=fair(),r=desk(f),told=()=>f.events.filter(e=>e.kind==='notice')
  f.run(20)
  assert.ok(!r.urgent&&r.alarm<=f.arena.time)
  f.on=false
  f.run(5)
  assert.ok(!r.urgent,'it calls as soon as the lights flicker')
  f.run(8)
  const {p}=r.urgent
  assert.ok(r.urgent.until>f.arena.time&&r.alarm>f.arena.time)
  assert.ok(p.x===560&&p.z===336,'not at the end of the avenue, beside the wheel')
  assert.equal(told().length,0)
  // The brigade sends one. It has a job of its own, and no other engine is held for it.
  const u=engine(p),{alarm}=r
  r.units.push(u)
  f.run(60)
  assert.ok(!r.urgent&&r.alarm===alarm,'it asks for a second one, or keeps those of others')
  assert.ok(u.care&&!u.care.over,'it is sent home')
  assert.equal(told().length,1)
  assert.match(told()[0].obj.text+' '+told()[0].obj.sub,/pier is dark.*fire engine is tied up/i)
  // Lost on the spot: another one has to come, and nobody is told again.
  u.hp=0
  r.units.length=0
  f.run(1)
  assert.ok(r.urgent?.until>f.arena.time)
  const other=engine(p)
  r.units.push(other)
  f.run(2)
  f.on=true
  f.run(1)
  assert.ok(!r.urgent&&other.care.over)
  assert.equal(told().length,1)
})

test('the crew brings everybody down by hand, and nobody is called again before the current has been back',()=>{
  const f=fair(),r=desk(f),{wheel,spinners}=f.system,drop=spinners.find(o=>o.kind==='drop'),view={eye:vec(560,8,340),alpha:1}
  dressed(f)
  const riding=()=>f.system.people(view,ahead,dt).length
  let last=Infinity
  while(!(drop.p.y>drop.height+20&&drop.p.y>last)){last=drop.p.y;f.run(dt)}
  const all=riding()
  f.on=false
  f.run(16)
  const {p}=r.urgent,u=engine(p),high=drop.p.y
  assert.ok(wheel.pace===0&&high>drop.height+2)
  r.units.push(u)
  const turn=turns(wheel,f.run,80),full=TURNING*dt
  assert.ok(smooth(turn,Math.abs(full)*.01)&&turn.at(-1)<full*.1&&turn.at(-1)>full*.5,'they do not turn the wheel by hand')
  assert.ok(drop.p.y<drop.height+1&&drop.p.y>=drop.height,`the drop ride still hangs ${(drop.p.y-drop.height).toFixed(1)} m up`)
  const left=riding()
  assert.ok(left<all*.8&&left>all*.2,`${left} of ${all} are left after 80 seconds`)
  let over=0
  f.run(120,()=>{if(!over&&u.care.over)over=f.arena.time})
  assert.ok(over&&riding()===0&&!r.urgent,'the engine is still there, or somebody is')
  assert.ok(wheel.pace===0,'the wheel turns without anybody')
  r.units.length=0
  f.run(120)
  assert.ok(!r.urgent&&!wheel.stuck,'it calls for an empty wheel')
  // With the current people get on again at the platform, and the next time they have to wait for help.
  f.on=true
  f.run(8)
  const some=riding()
  f.run(60)
  assert.ok(some<all*.6&&riding()>all*.7,`${some} at first, then ${riding()} of ${all}`)
  f.on=false
  f.run(17)
  assert.ok(r.urgent?.until>f.arena.time)
})

test('whoever gets no engine tries again later, and the reactor goes first',()=>{
  const f=fair(),r=desk(f)
  f.on=false
  let asked=0
  f.run(70,()=>{if(r.urgent?.until>f.arena.time)asked+=dt})
  assert.ok(asked>15&&asked<45,`it calls for ${asked.toFixed(0)} of 60 seconds`)
  // Both engines are out: no report of the pier keeps them there.
  const u=engine(f.system.rescue.p),{alarm}=r
  r.urgent=null
  r.units.push(engine(vec()),engine(vec()))
  f.run(40)
  assert.ok(!r.urgent&&r.alarm===alarm)
  r.units=[u]
  f.run(12)
  assert.ok(!u.care.over&&f.system.wheel.pace)
  const reactor=r.urgent={life:1,p:vec(700,0,-200),until:Infinity}
  f.run(12)
  assert.ok(r.urgent===reactor&&u.care.over&&!f.system.wheel.pace,'it keeps an engine that the reactor needs')
})

test('a pier that lies in ruins calls nobody, and neither does a train at its platform',()=>{
  const f=fair(),r=desk(f),{wheel,train,spinners}=f.system
  f.on=false
  wheel.state='wreck'
  for(const o of spinners)if(o.kind==='drop')o.gone=true
  f.run(40)
  assert.ok(train.at===train.station&&!r.urgent&&!r.alarm,'it calls for a train that everybody can leave')
  train.at=(train.station+train.lift)/2
  train.wait=0
  f.run(6)
  assert.ok(r.urgent?.until>f.arena.time,'nobody calls for the train on its chain')
  train.gone=true
  f.run(1)
  assert.ok(!r.urgent&&!f.events.length)
})

// The pier and the old town with a real fire brigade, without traffic.
function city(t){
  const notices=[],arena=new Arena('free',(kind,p,size,dir,obj)=>{if(kind==='notice')notices.push(obj.text)},false,{areas:['oldtown','pier']}),player=new Player()
  t.after(()=>arena.dispose())
  player.eye.set(100,2,100)
  const r=arena.response=new Response(arena,player)
  arena.trafficGrid.player=player
  for(const car of [...arena.cars])if(car.speed)arena.remove(car)
  arena.trafficGrid.around.waiting.length=0
  arena.trafficGrid.inflow={next:Infinity,gates:[]}
  arena.power=new Power(arena)
  arena.rides=createRides(arena,player)
  arena.systems=[arena.power,arena.rides]
  arena.crowd=new Crowd(arena)
  // The people of the old town cost more than all the rest, so they only move where it matters.
  const run=(seconds,until=()=>false,people=false)=>{
    for(let i=0;i<Math.round(seconds/dt);i++){
      arena.step(dt,{origin:player.eye,dir:player.dir})
      if(people)arena.crowd.step(dt,player.eye,player)
      if(until())return i*dt
    }
    return Infinity
  }
  return {arena,r,run,notices,engines:()=>r.units.filter(u=>u.kind==='engine'&&u.hp>0)}
}

test('in the real city one engine drives to the dark pier, and leaves when everybody is down',t=>{
  const {arena,r,run,notices,engines}=city(t),{wheel}=arena.rides
  run(2)
  arena.power.cut(560,382,120,Infinity)
  const sent=run(40,()=>engines().length>0),[u]=engines()
  assert.ok(u,'nobody is called')
  const there=run(75,()=>u.stopped),since=arena.time,away=Math.hypot(u.p.x-wheel.home.x,u.p.z-wheel.home.z)
  t.diagnostic(`sent after ${sent.toFixed(0)} s, there ${there.toFixed(0)} s later, ${away.toFixed(0)} m from the wheel`)
  assert.ok(u.stopped&&away<95,`${away.toFixed(0)} m away`)
  run(26,()=>false,true)
  const crew=u.crew.map(a=>Math.hypot(a.p.x-wheel.home.x,a.p.z-wheel.home.z))
  assert.ok(crew.length>1&&Math.max(...crew)<25,`its crew is ${crew.map(Math.round).join(' and ')} m from the wheel`)
  run(10)
  assert.ok(engines().length===1&&engines()[0]===u&&!u.leaving,'it does not stay, or a second one has come')
  assert.ok(notices.filter(a=>/pier/i.test(a)).length===1&&wheel.pace>0&&wheel.pace<.5)
  // A house burns: the other engine goes there.
  r.event('fire',vec(40,2,20),6)
  arena.fx={fires:[{life:30,p:vec(40,3,20),next:0}]}
  run(14,()=>engines().length>1)
  assert.equal(engines().length,2)
  // That one goes home eleven seconds after the last report, and the pier sends none.
  const gone=o=>o.leaving||!r.units.includes(o)
  arena.fx.fires.length=0
  run(24)
  assert.ok(r.alarm+11<arena.time&&!gone(u),'the other engine is held as well')
  // The current never comes back, and yet they are all down at last.
  const left=run(150,()=>gone(u))
  t.diagnostic(`it leaves ${(arena.time-since).toFixed(0)} s after it has come`)
  assert.ok(left<150&&wheel.tubs.every(o=>o.empty))
  run(16)
  assert.ok(!r.urgent&&!engines().some(o=>!gone(o)&&o.site.equals(u.site)),'another one is called')
  assert.equal(notices.filter(a=>/pier/i.test(a)).length,1)
})
