import test from 'node:test'
import assert from 'node:assert/strict'
import {Arena} from '../src/game/arena.js'
import {Physics} from '../src/game/physics.js'
import {createSystems,closeSystems,hearSystems} from '../src/game/systems.js'
import {vec} from '../src/game/common.js'
import {WATER,groundAt} from '../src/game/world.js'
import {ReservoirField} from '../src/game/reservoir-field.js'
import {Front} from '../src/game/reservoir-front.js'
import {LEVEL,ROWS} from '../src/game/reservoir-plan.js'
import {gateId} from '../src/game/reservoir-wall.js'

await Physics.ready()
const STEP=1/60

// The water alone: the wall is gone in the middle and the lake runs out.
function broken(){
  const field=new ReservoirField()
  field.open(k=>Math.abs(k)<=3?ROWS[1]:Infinity)
  field.wake()
  field.front=new Front(field,0).finish()
  const run=seconds=>{for(let i=0;i<seconds*60;i++){field.front.step(STEP);field.step(STEP)}}
  return {field,front:field.front,run}
}
function dam(t,eye,player=null){
  const heard=[]
  const a=new Arena('free',(kind,p,size,dir,obj)=>{
    heard.push({kind,obj})
    if(a?.listeners)hearSystems(a,kind,p,size,dir,obj)
  },false,{areas:['reservoir']})
  a.viewer=eye
  createSystems(a,player)
  t.after(()=>{closeSystems(a);a.dispose?.()})
  return {a,r:a.reservoir,heard,run:seconds=>{for(let i=0;i<seconds*60;i++)a.step(STEP,{origin:eye,dir:vec(0,0,-1)})}}
}

test('the wave runs down the valley, over the farm road and into the channel, lower and lower',()=>{
  const {field,front}=broken(),at=(x,z)=>({time:front.mixed(front.arrival,x,z),high:front.mixed(front.crest,x,z)-Math.max(groundAt(x,z),WATER)})
  const way=[[506,-1330],[508,-1280],[500,-1235],[483,-1180],[500,-1012],[610,-1008]].map(([x,z])=>at(x,z))
  for(let i=1;i<way.length;i++)assert.ok(way[i].time>way[i-1].time,`place ${i} after ${i-1}: ${way[i].time}`)
  for(const {high} of way.slice(1,4))assert.ok(high>7.5&&high<15.5,'a wall of water: '+high)
  assert.ok(way[5].high<way[3].high*.6&&way[5].high>.8,'lower at the edge of Goldfield: '+way[5].high)
  // 180 m of valley between the first two hundred.
  const speed=150/(way[3].time-way[0].time)
  assert.ok(speed>12&&speed<22,'metres a second: '+speed)
  const sea=at(445,-1060)
  assert.ok(sea.time<30&&sea.high>4,'in the channel')
  // The first houses of the hamlet stand knee-deep to waist-deep in what is left of it.
  const village=at(806,-915)
  assert.ok(village.high>.35&&village.high<1.8,'in the hamlet: '+village.high)
  assert.ok(village.time>30&&village.time<75,'after '+village.time)
  // Nothing of it climbs the hills.
  assert.ok(!front.order.some(n=>field.ground[n]>15))
})

test('the lake runs out within two minutes, and the valley falls dry behind the wave',()=>{
  const {field,run}=broken(),meadow=[478,-1232],lake=[505,-1480]
  assert.equal(field.levelAt(...meadow),-Infinity)
  run(9)
  assert.ok(field.depthAt(...meadow)>2,'under water: '+field.depthAt(...meadow))
  assert.ok(field.flowAt(...meadow,vec()).z>.5,'it runs south')
  run(51)
  assert.ok(field.left<.45,'after a minute: '+field.left)
  run(60)
  assert.ok(field.left<.15,'after two: '+field.left)
  assert.ok(field.levelAt(...lake)<LEVEL-14)
  assert.equal(field.depthAt(...meadow),0)
  // The brook is still there.
  assert.ok(field.depthAt(484,-1180)>.5)
})

test('nothing of the wave is left over the land or the channel at the end',()=>{
  const {field,front}=broken()
  front.time=40
  assert.ok(field.levelAt(445,-1060)>WATER+1,'the channel stands high')
  // Before the lake can be called empty, or the water would jump away.
  front.time=94
  for(let z=-1330;z<-842;z+=6)for(let x=384;x<956;x+=6)assert.equal(front.levelAt(x,z,groundAt(x,z)),-Infinity,`at ${x},${z}`)
})

test('without its turbines the farms and the villages go dark, and the city does not',t=>{
  const {a,r,run}=dam(t,vec(560,8,-1240)),{power}=a
  run(1)
  assert.ok(power.lit(780,-1030)&&power.lit(80,-1450),'light from the dam')
  a.structures.strike(r.power.turbines[0],1e4)
  run(1)
  assert.ok(power.lit(780,-1030),'two turbines are enough')
  a.structures.strike(r.power.turbines[1],1e4)
  run(1)
  assert.equal(power.lit(780,-1030),false)
  assert.equal(power.lit(80,-1450),false)
  assert.equal(power.lit(0,0),true)
})

test('rain fills the lake, and the gates of the spillway open and close again',t=>{
  const {a,r}=dam(t,vec(560,8,-1240)),{gates}=r
  const rain=(much,seconds)=>{
    a.weather={rain:much}
    for(let i=0;i<seconds*10;i++)gates.step(.1)
  }
  rain(0,30)
  assert.equal(r.level,LEVEL)
  assert.equal(gates.lift,0)
  rain(1,70)
  assert.ok(r.level>LEVEL+.3,'higher: '+r.level)
  assert.equal(gates.lift,1)
  assert.ok(gates.pouring>.3)
  assert.ok(r.dam.ids.get(gateId(1)).parts[0].p.y>28.2,'the gate is up')
  rain(0,400)
  assert.equal(gates.lift,0)
  assert.ok(r.level<LEVEL+.12)
})

test('the wave takes the bridge and the pylons with it, and lifts who stands there',t=>{
  const {a,r,run,heard}=dam(t,vec(508,2.6,-1246))
  const named=name=>a.structures.list.find(s=>s.name===name),bridge=named('Brook bridge'),line=named('Stillwater line')
  for(const b of r.blocks)if(Math.abs(b.k)<3&&b.row>0&&b.row<5)b.m.hp*=.3
  run(.5)
  assert.equal(r.state,'cracked')
  assert.ok(bridge.members[0].standing)
  run(9.5)
  assert.ok(heard.some(h=>h.kind==='damBreak'))
  assert.ok(r.wave.ahead<15,'seconds on the card: '+r.wave.ahead)
  run(8)
  assert.equal(bridge.members[0].standing,false)
  assert.equal(line.ids.get('foot0').standing,false)
  assert.ok(r.depthAt(508,-1246)>3)
  assert.equal(r.broken,true)
  assert.ok(r.wave.things.some(o=>o.wet&&o.z>-1260),'trunks on the crest')
  // What swam on the lake goes down with it. Nothing stays in the air.
  run(60)
  for(const o of r.wave.things)assert.ok(o.y<Math.max(groundAt(o.x,o.z)+.6,r.field.levelAt(o.x,o.z)+.6),`kind ${o.kind} at ${o.x},${o.y},${o.z}`)
})

test('who falls into the lake comes up again, and the wave carries along who stands in its way',t=>{
  const player={eye:vec(505,15,-1450),dir:vec(0,0,-1),velocity:vec(),flying:false},{r,run,heard}=dam(t,player.eye,player)
  run(1.5)
  assert.ok(Math.abs(player.eye.y-LEVEL-.45)<.4,'on the lake: '+player.eye.y)
  assert.ok(heard.some(h=>h.kind==='splash'))
  player.eye.set(505,4,-1255)
  for(const b of r.blocks)if(Math.abs(b.k)<3&&b.row>0&&b.row<5)b.m.hp*=.3
  run(9)
  const before=player.eye.clone()
  run(9)
  assert.ok(player.eye.z>before.z+15,'down the valley: '+(player.eye.z-before.z))
  assert.ok(player.eye.y>r.field.levelAt(player.eye.x,player.eye.z),'and on top of it: '+player.eye.y)
})
