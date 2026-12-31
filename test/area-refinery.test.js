import test from 'node:test'
import assert from 'node:assert/strict'
import {Physics} from '../src/game/physics.js'
import {Arena} from '../src/game/arena.js'
import {createSystems,hearSystems} from '../src/game/systems.js'
import {district} from '../src/game/district.js'
import {netOf} from '../src/game/areas/plots.js'
import {AREAS} from '../src/game/world.js'
import {rot,seeded,vec} from '../src/game/common.js'
import {buildStructure} from '../src/game/steelwork-model.js'
import {COLD,GONE,MOST,PAUSE,createRefinery} from '../src/game/areas/refinery-fire.js'
import {FARM} from '../src/game/areas/refinery-plan.js'
import {refinery} from '../src/game/areas/refinery.js'

const area=AREAS.find(a=>a.id==='refinery'),origin=vec(-440,40,560),dir=vec(-.6,-.1,-.7).normalize()
// Milliseconds of this thread. Those of the process would count the collector and
// the compiler, which work beside it, and a clock on the wall the other programs.
const spent=process.threadCpuUsage?.bind(process)??process.cpuUsage.bind(process)
const cpu=work=>{
  const before=spent()
  work()
  const {user,system}=spent(before)
  return (user+system)/1000
}
let plan
const works=()=>plan??=district({areas:['refinery']})

// The refinery without a solver, for everything that does not fall.
function standIn(){
  const random=seeded(5),arena={time:0,city:works(),unpaid:false,said:[],random,range:(a,b)=>a+(b-a)*random(),
    emit(kind){this.said.push(kind)},structures:{list:works().structures.map(buildStructure)}}
  const refinery=createRefinery(arena)
  return {arena,refinery,pass(seconds){for(let i=0;i<seconds*60;i++){arena.time+=1/60;refinery.step(1/60)}}}
}
await Physics.ready()
// The refinery with its systems and nobody else.
function city(){
  let arena
  const blasts=[]
  arena=new Arena('free',(...a)=>{
    if(arena?.listeners)hearSystems(arena,...a)
    if(a[0]==='tankRupture')blasts.push({time:arena.time,vessel:a[4]})
  },false,{areas:['refinery']})
  createSystems(arena,{eye:origin,dir})
  const run=seconds=>{for(let i=0;i<seconds*60;i++)arena.step(1/60,{origin,dir})}
  const vessel=name=>arena.refinery.vessels.find(v=>v.s.name===name)
  const pierce=v=>{const m=v.shell[0];arena.structures.strike(m,1e4,m.p.clone(),vec(0,0,1))}
  return {arena,blasts,run,vessel,pierce}
}

test('Cinder Point stays within the budget of a district and is built quickly',t=>{
  works()
  // The builder alone, on the ground that the city offers to tests.
  const own=[],whole=[]
  for(let i=0;i<4;i++)whole.push(cpu(()=>district({areas:[kit=>own.push(cpu(()=>refinery({...kit,area})))]})))
  const ms=Math.max(...own),rest=Math.min(...whole),empty=district({areas:[]})
  const towers=plan.towers.filter(b=>b.area==='refinery'),members=plan.structures.flatMap(s=>s.members)
  t.diagnostic(`built in ${Math.min(...own).toFixed(0)} to ${ms.toFixed(0)} ms, the whole city takes ${rest.toFixed(0)}, ${towers.length} towers, ${plan.structures.length} structures of ${members.length} members, ${plan.props.length-empty.props.length} props`)
  assert.ok(towers.length<=16&&towers.reduce((n,b)=>n+b.nx*b.nz*b.levels,0)<=900)
  assert.ok(plan.structures.length<=40&&members.length<=500)
  assert.ok(plan.props.length-empty.props.length<=350)
  assert.ok(plan.fixed.length-empty.fixed.length<=6000)
  // Beside the whole city, because a busy machine is slower at both.
  assert.ok(ms<rest*.4,`${ms} ms beside ${rest} ms`)
})

test('nothing of the refinery stands on a street or hangs low over one',()=>{
  const net=netOf(area.land),low=5.4,bad=[]
  // Metres that a box reaches into the roadway of any street of the district.
  const onStreet=(x,z,rx,rz)=>area.streets.some(([axis,line,from,to])=>{
    const across=axis?z:x,along=axis?x:z,r=axis?rz:rx,long=axis?rx:rz
    return Math.abs(across-line*56)<7.4+r&&along+long>from*56-7.4&&along-long<to*56+7.4
  })
  for(const s of works().structures)for(const m of s.members)for(const h of m.hulls??[]){
    const q=rot(0,s.yaw??0),p=h.p.clone().applyQuaternion(q),turned=q.multiply(h.q??rot(0,0))
    const reach=n=>[vec(h.s.x),vec(0,h.s.y),vec(0,0,h.s.z)].reduce((sum,a)=>sum+Math.abs(a.applyQuaternion(turned)[n]),0)*.5
    if(p.y-reach('y')<low&&onStreet(s.x+p.x,s.z+p.z,reach('x'),reach('z')))bad.push(s.name+'/'+m.id)
  }
  for(const b of works().towers)if(b.area==='refinery'&&onStreet(b.x,b.z,b.w*.5,b.d*.5))bad.push('tower '+b.x+' '+b.z)
  for(const o of works().props)if(o.p.x<-440&&o.kind!=='lamp'&&onStreet(o.p.x,o.p.z,.2,.2))bad.push(o.kind+' '+o.p.x.toFixed(0)+' '+o.p.z.toFixed(0))
  assert.ok(net)
  assert.deepEqual(bad,[])
})

test('towers, tanks and columns do not stand in each other',()=>{
  const boxes=works().towers.filter(b=>b.area==='refinery').map(b=>[b.name??'tower',b.x,b.z,b.w*.5,b.d*.5])
  for(const [i,j,tanks] of FARM)for(const [x,z,{d,name}] of tanks){
    const s=works().structures.find(s=>s.members.some(m=>m.vessel)&&Math.hypot(s.x-[-634.5,-581.5,-537.5][i],s.z-[370.5,417.5,469.5][j])<1)
    assert.ok(s,name)
    boxes.push([name,s.x+x,s.z+z,d*.5,d*.5])
  }
  for(let i=0;i<boxes.length;i++)for(let j=0;j<i;j++){
    const [a,ax,az,aw,ad]=boxes[i],[b,bx,bz,bw,bd]=boxes[j]
    assert.ok(Math.abs(ax-bx)>aw+bw||Math.abs(az-bz)>ad+bd,`${a} and ${b}`)
  }
})

test('the places of the refinery have names for the map and the missions',()=>{
  const names=works().places.filter(a=>a.area==='refinery').map(a=>a.name)
  for(const name of ['Tank farm','The flare','Distillation columns','Tidefuel jetty'])assert.ok(names.includes(name),name)
})

test('far fires leave a cold refinery alone, a fire at the shell does not',()=>{
  const {arena,refinery,pass}=standIn(),v=refinery.vessels.find(v=>v.s.name==='Tank 11')
  refinery.event('ignite',vec(-300,1,300),4)
  pass(.3)
  assert.equal(refinery.alight.length,0)
  for(let i=0;i<3;i++)refinery.event('ignite',vec(v.p.x+v.r+1,1,v.p.z),4)
  assert.ok(v.state!==COLD)
  assert.ok(arena.said.includes('notice')&&arena.said.includes('blazeRoar'))
})

test('the flare burns until its mast is broken',()=>{
  const {arena,refinery}=standIn(),{flare}=refinery
  assert.ok(flare.burning&&flare.tip.y>55)
  arena.structures.list.find(s=>s.name==='Flare').ids.get('mast4').standing=false
  assert.ok(!flare.burning)
})

test('a city without Cinder Point has no fire system for it',()=>{
  const {arena}=standIn()
  assert.equal(createRefinery({...arena,city:{areas:[]}}),null)
  assert.equal(createRefinery({city:arena.city}),null)
})

test('a broken tank burns first, then goes up and leaves torn plates in its bund',()=>{
  const {arena,blasts,run,vessel,pierce}=city(),tank=vessel('Tank 21')
  run(.5)
  assert.equal(blasts.length,0)
  pierce(tank)
  run(.4)
  assert.ok(tank.state!==COLD&&tank.state!==GONE,'it burns')
  for(let i=0;i<240&&tank.state!==GONE;i++)run(1/60)
  assert.equal(tank.state,GONE)
  run(.1)
  assert.ok(blasts[0].vessel===tank)
  assert.ok(tank.skin.every(m=>!m.standing),'nothing of the whole tank is left standing')
  const ruin=arena.structures.list.find(s=>s.name==='Burnt tank')
  assert.ok(ruin&&ruin.members.filter(m=>m.standing).length>=4,'its plates stand around the floor')
  const bright=p=>Math.max(p.color>>16,p.color>>8&255,p.color&255),roof=tank.skin.find(m=>m.id.endsWith('roof'))
  assert.ok(roof.wreck?.body.linvel().y>8,'the roof flies')
  assert.ok(Math.max(...roof.wreck.parts.map(bright))<130,'and it is black')
  assert.ok(Math.max(...roof.parts.map(bright))>150,'the parts of the plan keep their paint')
})

test('one tank sets off its neighbours one after another, at little cost for a step',t=>{
  const {arena,blasts,run,vessel,pierce}=city()
  run(2)
  const quiet=cpu(()=>{for(let i=0;i<6000;i++)arena.refinery.step(1/60)})/6000,cost=[]
  pierce(vessel('Tank 22'))
  run(6)
  assert.ok(blasts.length>=1&&blasts.length<=3,`${blasts.length} went up in the first seconds`)
  let burning=0
  for(let i=0;i<14;i++){
    cost.push(cpu(()=>run(2))/120)
    burning=Math.max(burning,arena.refinery.alight.length)
  }
  const gaps=blasts.slice(1).map((b,i)=>b.time-blasts[i].time),worst=Math.max(...cost)
  t.diagnostic(`${blasts.length} vessels in 34 s, at least ${Math.min(...gaps).toFixed(2)} s apart. The refinery takes ${(quiet*1000).toFixed(1)} microseconds a step while quiet, the whole city ${Math.min(...cost).toFixed(1)} to ${worst.toFixed(1)} ms during the chain`)
  assert.ok(blasts.length>=8,`${blasts.length} after 34 seconds`)
  assert.ok(Math.min(...gaps)>PAUSE[0]-.6)
  assert.ok(burning<=MOST+2,`${burning} burn at a time`)
  assert.ok(arena.refinery.vessels.some(v=>v.state===COLD),'the fire has not taken everything at once')
  assert.ok(quiet<.05&&worst<16)
  assert.ok(arena.structures.wrecks.size<90)
})
