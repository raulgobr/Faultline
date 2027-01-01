import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Quaternion} from 'three'
import {vec,seeded} from '../src/game/common.js'
import {createCableway} from '../src/game/cableway.js'
import {CABIN,DROP,STATIONS,ropeAt,trackOf,towersOf} from '../src/game/cableway-line.js'
import {groundAt} from '../src/game/world.js'
import {OBSERVATORY,RAMP,SUMMIT,summitAt} from '../src/game/cableway-summit.js'
import {Avalanche} from '../src/game/cableway-avalanche.js'
import {cablewayBuildings} from '../src/game/cableway-build.js'
import {buildStructure} from '../src/game/steelwork-model.js'

// The service of the cable cars without the rest of the city: nothing here needs the
// solver.
const dt=1/60
function small({eye=vec(400,2,0)}={}){
  const events=[],arena={time:0,random:seeded(5),viewer:eye,city:{areas:[{id:'highmoor'}]},physics:null,structures:null,unpaid:false,
    weather:{wind:vec(),storm:0},score:null,emit(kind){events.push(kind)},award(){},scatter:()=>vec()}
  const player={eye,velocity:vec(),yaw:0,flying:false,gliding:false,grounded:true,tether:null,craft:null,arrival:0}
  const line=createCableway(arena,player)
  const run=(seconds,each)=>{
    for(let i=0;i<seconds*60;i++){
      arena.time+=dt
      line.step(dt)
      if(each?.(i)===false)return i/60
    }
    return seconds
  }
  return {arena,player,line,run,events,west:line.cabins[0],east:line.cabins[1]}
}
const keys=(...down)=>({held:k=>down.includes(k)?1:0,stickX:0,stickY:0})

test('a cabin hangs from its rope all the way and never touches the ground',()=>{
  const {line,run,west,east}=small()
  let off=0,low=Infinity,top=-Infinity,open=0
  run(240,()=>{
    for(const c of line.cabins){
      const {track}=c,i=c.hint,f=(c.way-track.s[i])/(track.s[i+1]-track.s[i])
      const y=ropeAt(track,i,i)+(ropeAt(track,i+1,i+1)-ropeAt(track,i,i))*f
      off=Math.max(off,Math.abs(c.pivot.y-y))
      if(c.state==='run'&&!track.stops.some(s=>Math.abs(s-c.way)<16))low=Math.min(low,c.pivot.y-DROP-groundAt(c.p.x,c.p.z))
      if(c.v>.5)open=Math.max(open,c.doors)
      top=Math.max(top,c.pivot.y)
    }
  })
  assert.ok(off<.2,`${off.toFixed(2)} m off the rope`)
  assert.ok(low>1,`${low.toFixed(1)} m over the ground`)
  assert.ok(top>STATIONS[2].y,'never reached the summit')
  assert.equal(open,0,'it drives with open doors')
  // Without the village there is none of it.
  assert.equal(createCableway({city:{areas:[{id:'pinewood'}]}},null),null)
  assert.ok(west.state&&east.state)
})

test('both cabins meet in the air between two stations, in turns below and above',()=>{
  const {run,west,east}=small(),met=[]
  let gap=0
  run(420,()=>{
    const now=west.way-east.way
    if(gap&&Math.sign(now)!==Math.sign(gap))met.push({way:east.way,both:west.state==='run'&&east.state==='run'})
    gap=now
  })
  const {stops}=trackOf(1),half=stops[1]
  assert.ok(met.length>=3,`they met ${met.length} times`)
  assert.ok(met.every(m=>m.both),'one of them stood in a station')
  assert.ok(met.every(m=>stops.every(s=>Math.abs(s-m.way)>40)),'they met at a station: '+met.map(m=>m.way.toFixed()))
  assert.ok(met.some(m=>m.way<half)&&met.some(m=>m.way>half),'always in the same section')
})

test('they slow down over the towers and swing in the wind, more in a storm',()=>{
  const {arena,run,east,line}=small(),tower=towersOf()[0]
  let over=Infinity,free=0
  run(130,()=>{
    if(east.state!=='run')return
    if(Math.hypot(east.pivot.x-tower.x,east.pivot.z-tower.z)<6)over=Math.min(over,east.v)
    free=Math.max(free,east.v)
  })
  assert.ok(over<5&&free>8,`${over.toFixed(1)} over the tower, ${free.toFixed(1)} on the way`)
  const leaning=wind=>{
    const {arena,run,east}=small()
    let most=0
    arena.weather.wind.set(wind,0,0)
    arena.weather.storm=.1
    run(120,()=>{if(east.state==='run')most=Math.max(most,Math.abs(east.roll))})
    return most
  }
  const breeze=leaning(5),gale=leaning(20)
  assert.ok(breeze>.002&&gale>breeze*4&&gale<.4,`${breeze.toFixed(3)} and ${gale.toFixed(3)}`)
  assert.ok(arena.time>0)
  // So does a blast beside it, and it comes to rest again.
  run(110,()=>!(east.state==='run'&&east.span()===2&&east.v>6))
  line.event('blast',east.p.clone().add(vec(7,0,0)),6,vec(-1))
  let most=0
  run(4,()=>{most=Math.max(most,Math.abs(east.roll)+Math.abs(east.pitch))})
  assert.ok(most>.08&&east.hanging,`it swings by ${most.toFixed(3)}`)
  run(40)
  assert.ok(Math.abs(east.roll)<.03)
})

test('the player steps in, is taken along and can only leave where the door is open',()=>{
  const {player,run,line,east}=small({eye:vec(57,1.7,-1560)})
  player.eye.copy(east.p).add(vec(0,.4,0))
  let farthest=0,shut=true
  const inside=()=>{
    const p=player.eye.clone().sub(east.p).applyQuaternion(east.q.clone().conjugate())
    return Math.max(Math.abs(p.x)/(CABIN.wide/2),Math.abs(p.z)/(CABIN.long/2),Math.abs(p.y)/(CABIN.high/2))
  }
  run(1)
  assert.ok(line.ride.cabin===east,'he is not aboard')
  // It leaves soon after he has stepped in, while he pushes against the closed door.
  const left=run(20,()=>east.state!=='run')
  assert.ok(left<9,`it waited ${left} s`)
  player.yaw=east.yaw
  run(25,()=>{
    const walked=line.ride.walk(player,dt,keys('KeyA'))
    if(!walked)shut=false
    farthest=Math.max(farthest,inside())
  })
  assert.ok(shut&&line.ride.cabin===east,'he walked through the closed door')
  assert.ok(farthest<1,`he stood ${farthest.toFixed(2)} of the way out`)
  assert.ok(player.eye.y>60,`he is ${player.eye.y.toFixed()} m up`)
  // In the next station the door opens, and he goes out onto the platform.
  run(90,()=>!(east.state==='dock'&&east.doors===1))
  assert.equal(east.at,1)
  run(3,()=>{line.ride.walk(player,dt,keys('KeyA'))})
  assert.ok(line.ride.cabin===null,'he is still in it')
  const feet=player.eye.y-1.68
  assert.ok(Math.abs(feet-STATIONS[1].y-3.6)<.3,`his feet are ${(feet-STATIONS[1].y).toFixed(2)} m over the floor of the station`)
  // The map takes him out of it. The end of a cloak is an arrival too, and does not.
  player.eye.copy(east.p)
  run(1)
  line.event('arrival',player.eye.clone())
  assert.ok(line.ride.cabin===east)
  const pad=vec(3,66,96)
  player.eye.copy(pad)
  line.event('arrival',pad.clone())
  run(1)
  assert.ok(line.ride.cabin===null&&player.eye.distanceTo(pad)<.01,'the cabin pulls him back')
  // Whoever takes to the air leaves the cabin at once, through its wall if it must be.
  player.eye.copy(east.p)
  run(1)
  assert.ok(line.ride.cabin===east)
  player.flying=true
  run(dt)
  assert.ok(line.ride.cabin===null&&player.eye.distanceTo(east.p)>1.8,'he is still inside of its walls')
})

test('a power cut stops the cabins on the way, and later the emergency drive brings them in',()=>{
  const {arena,run,east,west,line}=small()
  run(90,()=>!(east.state==='run'&&west.state==='run'&&east.v>7))
  arena.power={lit:()=>false}
  run(6)
  assert.equal(line.halt,'power')
  assert.ok(east.v===0&&west.v===0,`${east.v} and ${west.v} m/s without power`)
  const at=east.way
  run(120)
  assert.equal(east.way,at,'nobody brings them in so soon')
  run(300,()=>!(east.state==='dock'&&west.state==='dock'))
  assert.ok(east.state==='dock'&&west.state==='dock','they still hang there')
  run(60)
  assert.ok(east.state==='dock'&&west.state==='dock','the service goes on without power')
  arena.power.lit=()=>true
  assert.ok(run(60,()=>west.state!=='run'&&east.state!=='run')<60,'it does not start again')
})

test('a storm and a fire in the wood below suspend the service',()=>{
  for(const [why,set] of [['storm',a=>{a.weather.storm=.9}],['fire',a=>{a.wildfire={heat:()=>.6}}]]){
    const {arena,run,line,east,west}=small(),people=[]
    arena.streetHeight=()=>0
    arena.crowd={people,add(p){const a={p};people.push(a);return a},alarm(a){a.runs=true},nearest:()=>null}
    run(1)
    const aboard=east.aboard
    set(arena)
    run(why==='fire'?70:230)
    assert.equal(line.halt,why)
    assert.ok(east.state==='dock'&&west.state==='dock',`${why}: ${east.state} and ${west.state}`)
    assert.ok(line.ropes.spans.every(s=>s.whole))
    // Flames under a rope get the better of it after a while.
    if(why==='fire'){
      assert.ok(aboard>0&&east.aboard===0&&people.length>=aboard&&people.every(a=>a.runs),`${people.length} of ${aboard} got out`)
      assert.ok(people.every(a=>Math.hypot(a.p.x-STATIONS[0].x,a.p.z-STATIONS[0].z)<20))
      run(15)
      assert.ok(line.ropes.spans.some(s=>s.torn.track)&&line.halt==='broken','the rope bears any heat')
    }
  }
})

test('without its haul rope a cabin runs back until the brake grips, and hangs there',()=>{
  const {run,line,east,events}=small()
  run(120,()=>!(east.state==='run'&&east.span()===1&&east.v>8))
  const from=east.way,span=line.ropes.find(1,1)
  line.snap(span,'haul',east.hint+25)
  let back=0,fastest=0
  run(8,()=>{back=Math.min(back,east.way-from);fastest=Math.min(fastest,east.v)})
  assert.equal(east.state,'stuck')
  assert.ok(back<-.1&&back>-30&&fastest<0,`it ran back ${(-back).toFixed(1)} m`)
  assert.ok(events.includes('cableSnap'))
  const held=east.way
  run(20)
  assert.equal(east.way,held)
  assert.equal(line.halt,'broken')
})

test('whoever runs over the end of the ramp flies, and far beyond the edge of the mountain',()=>{
  const {arena,player,run,line}=small(),{glider}=line,ahead=vec(-Math.sin(SUMMIT.yaw+RAMP.turn),0,-Math.cos(SUMMIT.yaw+RAMP.turn))
  arena.structures={list:[{name:'Glider Ramp',ids:new Map([['deck',{standing:true}]])}]}
  // Walks along the boards, as the solver would let him.
  const foot=summitAt(RAMP.x,0,RAMP.z)
  player.yaw=SUMMIT.yaw+RAMP.turn
  for(let way=2;way<RAMP.long+1.4&&!glider.on;way+=.12){
    player.eye.copy(foot).addScaledVector(ahead,way)
    player.eye.y=foot.y+RAMP.high+(RAMP.low-RAMP.high)*way/RAMP.long+1.67
    player.velocity.copy(ahead).multiplyScalar(7)
    player.grounded=way<RAMP.long
    run(dt)
  }
  assert.ok(glider.on,'he has no wing')
  assert.ok(player.flying&&!player.grounded)
  const from=player.eye.clone()
  let most=0,none=keys()
  for(let i=0;i<60*40&&glider.on;i++){
    arena.time+=dt
    line.walk(player,dt,none)
    most=Math.max(most,glider.v)
  }
  const way=Math.hypot(player.eye.x-from.x,player.eye.z-from.z),lost=from.y-player.eye.y
  assert.ok(way>350,`he came ${way.toFixed()} m far`)
  assert.ok(lost>20&&way/lost>6,`and lost ${lost.toFixed()} m on ${way.toFixed()} m`)
  assert.ok(most<20)
  // The bar in gives speed for height, the bar out gives some of it back.
  const fly=(seconds,...down)=>{for(let i=0;i<seconds*60;i++)line.walk(player,dt,keys(...down))}
  player.eye.copy(from).add(vec(0,90,0))
  fly(3,'KeyW')
  const fast=glider.v,low=player.eye.y
  assert.ok(fast>22&&from.y+90-low>12,`${fast.toFixed()} m/s`)
  fly(1.6,'KeyS')
  assert.ok(player.eye.y>low&&glider.v<fast-4,`${(player.eye.y-low).toFixed(1)} m up again`)
  // It turns to where he looks.
  const before=glider.yaw
  player.yaw=before+1.2
  for(let i=0;i<240;i++)line.walk(player,dt,none)
  assert.ok(Math.abs(glider.yaw-before-1.2)<.25,`it turned by ${(glider.yaw-before).toFixed(2)}`)
  // The key for the way up lets go of it, and he flies on his own.
  assert.equal(line.walk(player,dt,keys('Space')),false)
  assert.ok(!glider.on&&player.flying)
})

test('at night the dome opens and turns, and by day it is a part of its building again',()=>{
  const {arena,run,line}=small({eye:summitAt(20,2,0)}),q=new Quaternion(),dome={id:'dome',standing:true,parts:[]},pier={id:'pier',standing:true,parts:[]}
  const building={name:OBSERVATORY,p:summitAt(3,0,-23),q,revision:0,def:{},members:[dome,pier],ids:new Map([['dome',dome],['pier',pier]])}
  arena.structures={list:[building]}
  const {summit}=createCableway(arena,line.player),{cabins}=line
  const nights=(seconds,night)=>{for(let i=0;i<seconds*60;i++){arena.time+=dt;if(i%15===0)summit.watch(arena.viewer,night);summit.step(dt)}}
  nights(70,true)
  assert.ok(summit.open>1&&dome.apart,'its shutter is closed at night')
  assert.ok(Math.abs(summit.yaw)>.1,'it always looks the same way')
  nights(20,false)
  assert.equal(summit.open,0)
  assert.ok(!dome.apart&&dome.parts.length===2)
  assert.ok(building.revision>=2&&cabins.length===2)
  assert.ok(run)
})

test('a blast on the cornice sends its snow down the gully to the edge of the village',()=>{
  const {arena,line}=small(),defs=[],felled=new Set(),struck=[],plain=()=>({p:vec(),s:vec(1,1,1),q:new Quaternion(),shape:'box',color:0,mat:0})
  cablewayBuildings({structure:d=>(defs.push(d),d),box(){},sign:plain})
  const building=buildStructure(defs.find(d=>d.name==='Snow Cornice')),{members}=building
  arena.structures={list:[building],dismount(m){m.standing=false;struck.push(m.id)},strike(){}}
  arena.forest={trees:{state:[0,0]},near(x,z,r,each){if(z>-1760&&z<-1700)each(0);if(x>40)each(1)},fell(i){felled.add(i)}}
  const snow=new Avalanche(line),run=seconds=>{
    let most=0
    for(let i=0;i<seconds*60;i++){
      arena.time+=dt
      if(i%15===0)snow.watch()
      snow.step(dt)
      for(let k=0;k<snow.count;k++)most=Math.max(most,snow.speed[k])
    }
    return most
  }
  snow.blast(members[3].p.clone().add(vec(0,0,60)),6)
  run(3)
  assert.equal(snow.count,0,'it came down by itself')
  snow.blast(members[3].p.clone().add(vec(4,2,0)),6)
  const most=run(95),all=Array.from({length:snow.count},(_,i)=>i)
  assert.equal(struck.length,members.length,'the rest of the cornice still hangs there')
  assert.ok(most>20&&most<60,`${most.toFixed()} m/s`)
  assert.equal(snow.running,0,`${snow.running} still run`)
  const low=all.filter(i=>snow.y[i]<30).length,end=Math.max(...all.map(i=>snow.z[i]))
  assert.ok(low>snow.count*.5,`${low} of ${snow.count} came down to the valley`)
  assert.ok(end>-1625&&end<-1530,`it ends at ${end.toFixed()}`)
  assert.ok(snow.heaps.length>snow.count)
  assert.deepEqual([...felled],[0])
})
