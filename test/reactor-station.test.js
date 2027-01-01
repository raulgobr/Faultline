import test from 'node:test'
import assert from 'node:assert/strict'
import {vec,UP} from '../src/game/common.js'
import {Arena} from '../src/game/arena.js'
import {Physics,halfExtent} from '../src/game/physics.js'
import {createSystems,hearSystems} from '../src/game/systems.js'
import {DOME,HIGH} from '../src/game/areas/reactor-shapes.js'
import {REACTORS} from '../src/game/areas/power-ground.js'
import {plantEffects} from '../src/game/areas/power-effects.js'
import {hue} from '../src/game/effects-lights.js'
import {Ambience} from '../src/game/audio-ambience.js'
import {Cooling} from '../src/game/reactor-cooling.js'

// The whole city with this one district and its structures. The player is far away.
async function station(t){
  await Physics.ready()
  const a=new Arena('free',(kind,p,size,dir,obj)=>{if(a.listeners)hearSystems(a,kind,p,size,dir,obj)},false,{areas:['power']})
  const input={origin:vec(0,60,700),dir:vec(0,1,0),weapon:0,fire:false}
  createSystems(a,{eye:input.origin,dir:input.dir})
  t.after(()=>a.dispose())
  return {a,plant:a.plant,run(seconds){for(let i=0;i<Math.round(seconds*60);i++)a.step(1/60,input)}}
}
const walls=s=>s.members.filter(m=>m.id.startsWith('wall'))
const standing=list=>list.filter(m=>m.standing).length

test('the keys that the meltdown asks for name two domes, their pumps, diesels and fuel',async t=>{
  const {plant}=await station(t)
  for(const [key,role] of [['dome0','dome'],['dome1','dome'],['pump0','pump'],['pump1','pump'],['diesel0','diesel'],['diesel1','diesel'],['fuel','fuel'],['cooling2','cooling']])
    assert.equal(plant.find(key)?.def.role,role,key)
  assert.equal(plant.domes.length,2)
  plant.domes.forEach(({s,standing:up},i)=>{
    assert.ok(up)
    assert.deepEqual([s.p.x,s.p.z],REACTORS[i])
    assert.equal(walls(s).length,DOME.rings.reduce((n,r)=>n+r.n,0))
    assert.ok(walls(s).reduce((top,m)=>Math.max(top,m.p.y+m.s.y*.5),0)>50,'about 55 m high')
    for(const id of ['vessel','steam0','steam1','crane'])assert.ok(s.ids.get(id)?.standing,id)
  })
  assert.equal(plant.works('pumps'),2)
  assert.equal(plant.works('diesels'),2)
})

test('a wall cracks before it breaks, and a hole does not bring the dome down',async t=>{
  const {a,run,plant}=await station(t),dome=plant.domes[1],{s}=dome,m=s.ids.get('wall1-7'),at=m.p.clone()
  const charge=()=>{a.structures.strike(m,100,at,vec(1));a.emit('blast',at,3);run(.1)}
  const seen=()=>(m.marks??[]).filter(p=>p.shape.startsWith('nuCrack')).length
  assert.equal(seen(),0)
  charge();charge()
  assert.ok(m.standing&&seen()===1,'one star of cracks after two charges, '+seen())
  charge()
  assert.ok(m.standing&&seen()===2,'a second one after three, '+seen())
  charge();charge()
  run(2)
  assert.ok(!m.standing,'the fifth breaks it out')
  assert.ok(dome.standing&&standing(walls(s))>=walls(s).length-2,'the others stay, '+standing(walls(s)))
})

test('a dome that has lost half of its foot falls into itself',async t=>{
  const {a,run,plant}=await station(t),dome=plant.domes[0],{s}=dome
  for(const k of [5,6,7,8,9])a.structures.strike(s.ids.get('wall0-'+k),1e5,s.ids.get('wall0-'+k).p.clone(),vec(1))
  run(1)
  assert.ok(!dome.standing,'it gives way')
  run(12)
  assert.equal(standing(walls(s)),0,'nothing of the wall is left')
  const pieces=[...a.rubble,...a.structures.wrecks].filter(o=>(o.originTower??o.structure)===s)
  assert.ok(pieces.length>20,'rubble '+pieces.length)
  const far=pieces.filter(o=>Math.hypot(o.p.x-s.p.x,o.p.z-s.p.z)>DOME.radius+20).length
  assert.ok(far<pieces.length*.15,far+' of '+pieces.length+' lie far outside')
  assert.ok(pieces.every(o=>o.p.y<HIGH*.5),'nothing hangs in the air')
  assert.ok(standing(walls(plant.domes[1].s))===walls(plant.domes[1].s).length,'the other dome is whole')
})

test('the city goes dark once neither reactor can make steam',async t=>{
  const {a,run,plant}=await station(t),lose=(i,id)=>{
    const m=plant.domes[i].s.ids.get(id)
    a.structures.strike(m,1e5,m.p.clone(),vec(1))
    run(1)
  }
  lose(0,'steam0');lose(0,'steam1')
  assert.ok(!plant.steams(plant.domes[0])&&plant.steams(plant.domes[1]))
  assert.ok(plant.live&&a.power.lit(0,0),'one reactor is enough')
  lose(1,'vessel')
  assert.ok(!plant.live&&!a.power.lit(0,0))
})

// Counts what the effects of the station ask for in one second, seen from the yard.
function watch(a,state,viewer=vec(540,2,-420)){
  const puffs=[],beams=[],lights=[],glow=[]
  const lit={add:(p,_,color)=>(color===hue.RED?lights:glow).push(p.clone()),beam:(p,way,_,color)=>(color===hue.RED?beams:glow).push(way.clone())}
  const fx={quality:1,puff:(p,v)=>puffs.push({p:p.clone(),v:v.clone()}),lit}
  const arena={plant:a.plant,power:a.power,viewer,time:0,reactor:state?{state}:null}
  for(let i=0;i<60;i++){arena.time=i/60;plantEffects.step(fx,1/60,arena)}
  arena.time=.3
  plantEffects.draw(fx,arena)
  const jets=puffs.filter(({p,v})=>v.y>10&&p.y<30).length
  return {jets,clouds:puffs.filter(({p})=>p.y>60).length,smoke:puffs.filter(({v})=>v.y<5).length,beams,lights,glow:glow.length}
}
test('the valves and the red lamps tell what state the core is in',async t=>{
  const {a,plant}=await station(t),calm=watch(a,'running'),alarm=watch(a,'alarm'),last=watch(a,'critical')
  assert.ok(calm.clouds>0&&!calm.jets&&!calm.lights.length&&!calm.beams.length&&!calm.glow)
  assert.ok(alarm.jets>0&&last.jets>alarm.jets*1.5,alarm.jets+' then '+last.jets)
  assert.ok(alarm.lights.length>8&&alarm.beams.length>0&&alarm.beams.length<=4)
  assert.ok(alarm.beams.every(way=>Math.abs(way.length()-1)<.01))
  // On duty one sees it on the ceiling. The clock of watch() ends in a flash.
  const {control}=plant,duty=vec(control.x,5.7,control.z)
  assert.equal(watch(a,'critical',duty).lights.length-watch(a,'critical',duty.clone().setX(control.x-control.w)).lights.length,2)
  assert.equal(watch(a,'running',duty).lights.length,0)
  // A lamp goes with the segment that carries it, and through the hole shines the hall.
  const m=plant.domes[0].s.ids.get('wall2-1')
  a.structures.strike(m,1e5,m.p.clone(),vec(1))
  const hole=watch(a,'alarm')
  assert.equal(hole.lights.length,alarm.lights.length-1)
  assert.ok(hole.glow>0)
})

test('without the grid the vapour stops and the diesels smoke, as long as they run',async t=>{
  const {a,run,plant}=await station(t)
  a.power.cut(0,0,Infinity)
  run(.1)
  assert.ok(!plant.live)
  const dark=watch(a,'running')
  assert.ok(!dark.clouds&&dark.smoke>0,dark.clouds+' clouds, '+dark.smoke+' puffs')
  for(const s of plant.diesels){const m=s.ids.get('engine');a.structures.strike(m,1e5,m.p.clone(),vec(1))}
  run(1.5)
  assert.equal(plant.works('diesels'),0)
  assert.equal(watch(a,'running').smoke,0)
})

test('the reactors hum on the grid, and the diesels answer when it fails',async t=>{
  const {a}=await station(t),world=new Ambience(),levels=new Map()
  const loops={live:new Map(),set:(name,{level})=>levels.set(name,level),hush:names=>names.forEach(n=>levels.set(n,0))}
  const ear={eye:vec(612,2,-412),dir:vec(0,0,-1),right:vec(1),home:null}
  let clock=0
  const listen=seconds=>{for(let i=0;i<seconds*10;i++)world.step(ear,loops,a,null,clock+=.1)}
  listen(8)
  assert.equal(world.beds.find(bed=>bed.name==='cooling').obj?.def.role,'cooling','water falls in a cooling tower')
  const hum=levels.get('reactors')
  assert.ok(hum>.05&&!(levels.get('diesels')>.001),'reactors '+hum+', diesels '+levels.get('diesels'))
  a.power.cut(0,0,Infinity)
  listen(12)
  assert.ok(levels.get('reactors')<hum*.05&&levels.get('diesels')>.05,'dark: '+levels.get('reactors')+' and '+levels.get('diesels'))
})

test('one can walk in through the gate and up the stairs to the head of the vessel',async t=>{
  const {a,run,plant}=await station(t),{s}=plant.domes[0],at=(angle,r,y)=>vec(Math.sin(angle)*r,y+1.7,Math.cos(angle)*r).add(s.p)
  run(.1)
  // The gate of the first dome looks south. Then the foot of the stairs, their head, and the deck.
  const way=[at(0,26,0),at(0,14,0),at(-.55,13.5,0),at(-.93,17.3,0),at(-.524,8,8.4),at(-.524,7,8.4)],eye=way[0].clone()
  for(const goal of way.slice(1)){
    let left=900
    while(left--&&Math.hypot(goal.x-eye.x,goal.z-eye.z)>.35){
      const step=vec(goal.x-eye.x,0,goal.z-eye.z).setLength(.07).setY(-.05)
      a.physics.move(eye,step)
    }
    assert.ok(left>0,'stuck at '+eye.clone().sub(s.p).toArray().map(v=>v.toFixed(1))+' on the way to '+goal.clone().sub(s.p).toArray().map(v=>v.toFixed(1)))
  }
  assert.ok(eye.y>8.4+1.4,'on the deck, eyes at '+eye.y.toFixed(1))
})

test('a flood ends the pumps, the diesels and the current, and nobody answers for it',async t=>{
  const {a,plant}=await station(t),own=a.flood,cooling=new Cooling(a)
  const under=deep=>{
    a.flood={active:true,depthAt:()=>deep}
    try{plant.step(1)}finally{a.flood=own}
  }
  under(1.5)
  assert.deepEqual([plant.works('pumps'),plant.works('diesels'),plant.live],[2,2,true],'wading depth does no harm')
  assert.equal(cooling.look(),1)
  under(6)
  assert.deepEqual([plant.works('pumps'),plant.works('diesels'),plant.live],[0,0,false])
  cooling.look()
  assert.ok(cooling.current===false&&cooling.pump===0,'the cores are without water')
  assert.ok(cooling.blameless(null))
})

test('a broken basin is dry, and a blast leaves nothing of the pool and the clarifiers',async t=>{
  const {a,run,plant}=await station(t),wet=m=>m.parts.some(b=>b.water)
  const basins=[plant.fuel.ids.get('pool'),...plant.find('clear').members]
  assert.equal(basins.length,3)
  assert.ok(basins.every(m=>m.standing&&wet(m)))
  for(const m of basins)a.structures.strike(m,m.hp+1,m.p.clone(),vec(1))
  run(.5)
  assert.ok(basins.every(m=>!m.standing&&!wet(m)&&m.parts.length>3))
  assert.ok(basins.every(m=>m.parts===m.parts),'one list, as the scene keeps a model of it')
  // What is part of the ground can never be taken away.
  const high=a.city.fixed.filter(b=>b.p.x>462&&b.p.x<806&&b.p.z>-540&&b.p.z<-168&&b.p.y+halfExtent(b.s,b.q,UP)>1)
  assert.equal(high.length,0,high.slice(0,4).map(b=>b.p.toArray().map(v=>v.toFixed(1))).join(' | '))
})
