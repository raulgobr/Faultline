import test from 'node:test'
import assert from 'node:assert/strict'
import {district} from '../src/game/district.js'
import {AREAS,landAt} from '../src/game/world.js'
import {lotsOf} from '../src/game/areas/plots.js'
import {ID,vec,quat} from '../src/game/common.js'
import {SHELL} from '../src/game/areas/power-shapes.js'
import {courseAt,craftParts,vessels} from '../src/game/boats.js'
import {engulf} from '../src/game/burial.js'
import {Arena} from '../src/game/arena.js'
import {Physics} from '../src/game/physics.js'
import {createSystems,hearSystems} from '../src/game/systems.js'

const area=AREAS.find(a=>a.id==='power')
const count=(list,of)=>list.reduce((n,a)=>n+of(a),0)
// Milliseconds of work, whatever else keeps the machine busy.
const cpu=work=>{
  const before=process.cpuUsage()
  work()
  const {user,system}=process.cpuUsage(before)
  return (user+system)/1000
}
let plan
function build(){
  if(plan)return plan
  const before=district(),city=district({areas:['power']}),mine=key=>city[key].slice(before[key].length)
  return plan={towers:mine('towers'),props:mine('props'),fixed:mine('fixed'),structures:mine('structures'),parked:mine('parked'),places:mine('places')}
}
// The whole city with this one district, its structures and its current. The
// player is far away, over the water.
async function station(t){
  await Physics.ready()
  const heard=[]
  const a=new Arena('free',(kind,p,size,dir,obj)=>{
    heard.push(kind)
    if(a.listeners)hearSystems(a,kind,p,size,dir,obj)
  },false,{areas:['power']})
  const input={origin:vec(380,40,-330),dir:vec(0,1,0),weapon:0,fire:false}
  createSystems(a,{eye:input.origin,dir:input.dir})
  t.after(()=>a.dispose())
  return {a,heard,plant:a.plant,run(seconds){for(let i=0;i<Math.round(seconds*60);i++)a.step(1/60,input)}}
}
const legs=(s,list)=>list.map(k=>s.ids.get('leg'+k))
const plates=s=>s.members.filter(m=>m.id.startsWith('plate'))

test('the station keeps to the budget of a district and names its places',t=>{
  const {towers,props,fixed,structures,parked,places}=build()
  assert.ok(towers.length<=16&&count(towers,b=>b.nx*b.nz*b.levels)<=900,'bays '+count(towers,b=>b.nx*b.nz*b.levels))
  assert.ok(props.length<=350,'props '+props.length)
  assert.ok(fixed.length<=6000,'ground '+fixed.length)
  assert.ok(structures.length<=40&&count(structures,s=>s.members.length)<=500,structures.length+' with '+count(structures,s=>s.members.length))
  assert.ok(parked.length<=12)
  assert.deepEqual(places.map(p=>p.name).sort(),['Cooling pumps','Cooling towers','Reactors','Switchyard','Turbine hall'])
  // Everything is warm after the first round. The best of three counts.
  const least=work=>Math.min(...[0,1,2].map(()=>cpu(work)))
  const extra=least(()=>district({areas:['power']}))-least(()=>district())
  t.diagnostic('the district adds '+extra.toFixed()+' ms to the building of the city')
  assert.ok(extra<450,'ms '+extra.toFixed())
})

test('nothing stands in a street, and only pylons stand in the water',()=>{
  const {towers,props,structures}=build(),lots=lotsOf(area)
  // The kerbs of the lots are the kerbs of the streets.
  const roads=(x,z,r)=>area.streets.some(([axis,line,from,to])=>{
    const across=axis?z:x,along=axis?x:z
    return Math.abs(across-line*56)<7.5+r&&along>from*56-r&&along<to*56+r
  })
  assert.ok(lots.length>=3)
  for(const b of towers)assert.ok(!roads(b.x,b.z,Math.min(b.w,b.d)*.5),b.name)
  for(const o of props)if(o.kind!=='lamp')assert.ok(!roads(o.p.x,o.p.z,.3),o.kind+' at '+o.p.x.toFixed()+' '+o.p.z.toFixed())
  for(const s of structures)for(const m of s.members){
    for(const h of m.hulls??[]){
      const p=h.p.clone().applyAxisAngle(vec(0,1),s.yaw??0).add(vec(s.x,0,s.z)),low=h.p.y-h.s.y*.5
      if(low<5.2)assert.ok(!roads(p.x,p.z,0),s.name+' '+m.id+' at '+p.x.toFixed()+' '+p.z.toFixed())
      if(low<1&&s.role!=='pylon')assert.ok(landAt(p.x,p.z),s.name+' stands in the water')
    }
  }
})

test('every boat passes clear of what stands in the water, the tug with its lighter too',()=>{
  const up=vec(0,1,0),wet=[]
  for(const s of build().structures)for(const m of s.members)for(const h of m.hulls??[]){
    const p=h.p.clone().applyAxisAngle(up,s.yaw??0).add(vec(s.x,0,s.z))
    if(h.p.y-h.s.y*.5<1&&!landAt(p.x,p.z))wet.push({name:s.key??s.name,p,half:h.s.clone().multiplyScalar(.5),back:quat().setFromAxisAngle(up,s.yaw??0).multiply(h.q??quat()).invert()})
  }
  assert.ok(wet.length>=3)
  const at=[0,0,0,0]
  vessels.forEach((boat,i)=>{
    if(!boat.rate)return
    // The outline of the boat, and of what it pulls behind it.
    const hulls=craftParts(i).filter(a=>a.hull||a.solid),outline=[hulls.filter(a=>a.p.x>-boat.half[0]*1.4),hulls.filter(a=>a.p.x<=-boat.half[0]*1.4)].filter(l=>l.length).flatMap(l=>{
      const x0=Math.min(...l.map(a=>a.p.x-a.s.x/2)),x1=Math.max(...l.map(a=>a.p.x+a.s.x/2)),z=Math.max(...l.map(a=>Math.abs(a.p.z)+a.s.z/2))
      return Array.from({length:9},(_,k)=>x0+(x1-x0)*k/8).flatMap(x=>[[x,-z],[x,0],[x,z]])
    })
    for(let n=0;n<600;n++){
      courseAt(boat,n/600*2*Math.PI/boat.rate,at)
      const long=Math.hypot(at[2],at[3]),fx=at[2]/long,fz=at[3]/long
      for(const w of wet)if(Math.hypot(at[0]-w.p.x,at[1]-w.p.z)<100)for(const [x,z] of outline){
        const d=vec(at[0]+fx*x-fz*z-w.p.x,0,at[1]+fz*x+fx*z-w.p.z).applyQuaternion(w.back)
        const gap=Math.hypot(Math.max(0,Math.abs(d.x)-w.half.x),Math.max(0,Math.abs(d.z)-w.half.z))
        assert.ok(gap>4,boat.kind+' comes within '+gap.toFixed(1)+' m of '+w.name)
      }
    }
  })
})

test('no loose thing stands inside a machine or a building',()=>{
  const {towers,props,structures}=build(),up=vec(0,1,0),inside=[]
  const hulls=structures.flatMap(s=>s.members.flatMap(m=>(m.hulls??[]).filter(h=>h.p.y-h.s.y*.5<2.5).map(h=>({name:s.name+' '+m.id,s:h.s,
    p:h.p.clone().applyAxisAngle(up,s.yaw??0).add(vec(s.x,0,s.z)),back:quat().setFromAxisAngle(up,s.yaw??0).multiply(h.q??quat()).invert()}))))
  for(const o of props){
    const r=Math.min(o.s.x,o.s.z)*.4,name=o.kind+' at '+o.p.x.toFixed()+' '+o.p.z.toFixed()+' in '
    for(const h of hulls){
      if(h.p.y-h.s.y*.5>o.p.y+o.s.y*.5)continue
      const d=vec(o.p.x-h.p.x,Math.max(-h.s.y*.4,Math.min(h.s.y*.4,o.p.y-h.p.y)),o.p.z-h.p.z).applyQuaternion(h.back)
      if(Math.abs(d.x)<h.s.x*.5+r&&Math.abs(d.z)<h.s.z*.5+r&&Math.abs(d.y)<h.s.y*.5+.2)inside.push(name+h.name)
    }
    for(const b of towers)if(Math.abs(o.p.x-b.x)<b.w*.5+r&&Math.abs(o.p.z-b.z)<b.d*.5+r)inside.push(name+b.name)
  }
  assert.deepEqual(inside,[])
})

test('every member is carried by members of its own structure',()=>{
  for(const s of build().structures){
    const ids=new Set(s.members.map(m=>m.id))
    assert.equal(ids.size,s.members.length,s.name)
    for(const m of s.members)for(const id of m.on)assert.ok(ids.has(id),s.name+': '+m.id+' on '+id)
  }
})

test('a cooling tower stands on ten legs of fourteen, and crumbles into itself when more are gone',async t=>{
  const {a,run,plant}=await station(t),s=plant.find('cooling1'),shell=plant.shells.find(h=>h.s===s)
  const {structures}=a
  // Every third leg: the arches between them hold.
  for(const m of legs(s,[0,3,6,9]))structures.strike(m,1e4,m.p.clone(),vec(-1))
  run(2)
  assert.ok(shell.standing)
  assert.equal(plates(s).filter(m=>m.standing).length,70)
  for(const m of legs(s,[1,2]))structures.strike(m,1e4,m.p.clone(),vec(-1))
  run(1.2)
  assert.ok(!shell.standing,'it buckles')
  const halfway=plates(s).filter(m=>m.standing).length
  assert.ok(halfway<70&&halfway>30,'ring after ring, '+halfway)
  run(9)
  assert.equal(plates(s).filter(m=>m.standing).length,0)
  const rim=SHELL.narrow+18
  const pieces=[...a.rubble,...structures.wrecks].filter(o=>(o.originTower??o.structure)===s)
  assert.ok(pieces.length>30,'rubble '+pieces.length)
  const far=pieces.filter(o=>Math.hypot(o.p.x-s.p.x,o.p.z-s.p.z)>rim+14).length
  assert.ok(far<pieces.length*.12,'it falls into its own basin, '+far+' of '+pieces.length+' lie outside')
  assert.ok(pieces.every(o=>o.p.y<14),'nothing hangs in the air')
  assert.equal(a.score.counts.structure,1)
  assert.ok(plant.find('cooling0').members.every(m=>m.standing),'its neighbour stands')
})

test('a plate that loses its body on the way down does not stop the collapse',async t=>{
  const {a,run,plant}=await station(t),s=plant.find('cooling1'),shell=plant.shells.find(h=>h.s===s),{structures}=a
  for(const m of legs(s,[0,1,2,3,4]))structures.strike(m,1e4,m.p.clone(),vec(-1))
  // The heap grows over the plate that is just landing: deposit() asks for the
  // number of the tower, and in that moment the plate is wedged in the pile.
  const {land,origin}=shell,{index}=origin
  let landing=null,buried=0,thrown=0
  shell.land=function(arena,f){
    landing=f.w
    land.call(this,arena,f)
    landing=null
  }
  Object.defineProperty(origin,'index',{get(){
    if(landing?.body&&buried<12){
      landing.speedBefore=0
      engulf(a,a.ruins[0]??{},{p:landing.p.clone(),s:vec(3,60,3)})
      if(!landing.body)buried++
    }
    return index
  }})
  for(let i=0;i<12*60;i++){
    run(1/60)
    if(i%30||!shell.flying.length)continue
    // One goes while it is still in the air.
    structures.discard(shell.flying.reduce((high,f)=>f.w.p.y>high.w.p.y?f:high).w)
    thrown++
  }
  assert.ok(buried>3&&thrown>3,buried+' buried, '+thrown+' thrown out')
  assert.ok(!shell.busy&&!plates(s).some(m=>m.standing))
})

test('the switchyard reports its loss, and the city goes dark',async t=>{
  const {a,plant,run,heard}=await station(t),{structures,power}=a,bank=plant.find('bank')
  assert.ok(plant.live&&power.lit(0,0)&&power.lit(640,0))
  assert.equal(power.sources.filter(o=>o.kind==='station').length,1)
  // A broken tank stands on until its oil catches, see FUSE in steelwork-fire.js.
  const lose=i=>{
    const m=bank.ids.get('tank#'+i)
    structures.strike(m,1e4,m.p.clone(),vec(-1))
    for(let k=0;k<40&&m.standing;k++)run(1/60)
    assert.ok(!m.standing,'the transformer is gone within .7 s')
    run(1/60)
  }
  lose(0)
  assert.ok(heard.includes('transformerBlow'))
  assert.deepEqual(plant.lost,[true,false,false,false],'whom it fed is in districts-lines.js')
  assert.ok(power.lit(0,0)&&plant.live)
  lose(1)
  lose(2)
  assert.ok(!plant.live&&!plant.source.alive)
  let dark=0
  for(let i=0;i<power.cells.length;i++)dark+=!power.cells[i]
  assert.ok(dark>power.cells.length*.9,'only generators are left')
})

test('without two of its three halls the station stops',async t=>{
  const {a,plant,run,heard}=await station(t)
  plant.halls[0].rows.length=2
  run(.05)
  assert.ok(plant.live)
  plant.halls[2].rows.length=2
  run(.6)
  assert.ok(!plant.live&&!a.power.lit(0,0))
  // The city goes dark once, with one bang. Its own district falls with it, see districts-lines.js.
  assert.equal(a.power.outages.filter(o=>o.cells.length>1000).length,1)
  assert.equal(heard.filter(kind=>kind==='transformerBlow').length,1)
  // What it means for the city is told by districts-news.js, and the reactor names its own next step.
  assert.ok(heard.filter(kind=>kind==='notice').length<=1)
})

test('a station that somebody else cuts off stops as well',async t=>{
  const {a,plant,run,heard}=await station(t)
  run(.05)
  a.power.cut(0,0,Infinity)
  run(.05)
  assert.ok(!plant.live)
  assert.equal(a.power.outages.length,1)
  assert.equal(heard.filter(kind=>kind==='notice').length,0,'what it means is told by districts-news.js')
})

test('a falling pylon takes its wires down, and they come to rest',async t=>{
  const {a,plant,run}=await station(t),pylon=plant.find('slip'),{spans}=plant.lines
  const own=spans.filter(s=>s.ends.some(m=>m.structure===pylon))
  assert.equal(own.length,2)
  assert.equal(plant.lines.moving,0)
  a.structures.fell(pylon,vec(1))
  run(.1)
  assert.equal(plant.lines.moving,2)
  run(1.4)
  for(const s of own)for(const w of s.wires){
    const links=w.shape(),end=(o,k)=>vec(0,k*o.s.y*.5,0).applyQuaternion(o.q).add(o.p)
    for(let i=1;i<links.length;i++)assert.ok(end(links[i-1],1).distanceTo(end(links[i],-1))<.1,'the links of a wire meet')
  }
  assert.ok(ID.x===0&&ID.y===0&&ID.z===0&&ID.w===1,'nobody writes into the turn that all parts share')
  run(11.1)
  assert.equal(plant.lines.moving,0)
  for(const s of own)for(const w of s.wires){
    const low=Math.min(...w.points.map(p=>p.y))
    assert.ok(low<1.2,'a wire hangs on the ground, '+low.toFixed(1))
    assert.ok(w.points.every(p=>Number.isFinite(p.x+p.y+p.z)&&p.y>-3.7))
  }
  assert.ok(spans.filter(s=>!own.includes(s)).every(s=>s.state===0),'the other spans still hang')
})

test('while nothing is broken the station does no work',async t=>{
  const {a,plant,run}=await station(t)
  run(.2)
  const awake=a.active.size,each=cpu(()=>{for(let i=0;i<6000;i++)plant.step(1/60)})/6000
  t.diagnostic((each*1000).toFixed(1)+' microseconds a step')
  assert.ok(each<.02,'ms per step '+each.toFixed(4))
  assert.equal(a.active.size,awake)
  assert.equal(plant.lines.moving,0)
})
