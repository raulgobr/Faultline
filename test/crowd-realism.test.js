import {test} from 'node:test'
import assert from 'node:assert/strict'
import {vec,ID,rot,seeded,H,TAU} from '../src/game/common.js'
import {makeTower} from '../src/game/district.js'
import {breakTile} from '../src/game/structure.js'
import {Crowd} from '../src/game/crowd.js'
import {planExit,floorPlan,shelterPath} from '../src/game/evacuation.js'
import {escapeTurn} from '../src/game/crowd-routing.js'
import {captureWalk,displayWalk} from '../src/game/crowd-motion.js'
import {exposeOffices} from '../src/game/interior.js'

const dt=1/60
const eye=vec()
const tower=()=>makeTower(28,28,5,5,14,0,seeded(916),6)
const pile=(x,z,w,d)=>({p:vec(x,0,z),s:vec(w,2,d),steps:[]})
function fixture(b,props=[],populated=false){
  const arena={city:{towers:Array.isArray(b)?b:b?[b]:[],props},cars:[],ruins:[],physics:{ray:()=>null},
    response:{units:[],hidden:true},fx:{fires:[]}}
  const c=arena.crowd=new Crowd(arena)
  if(!populated){
    while(c.people.length)c.remove(c.people.length-1)
    c.refreshBins()
  }
  return c
}

test('the 160 original walkers have four additional deterministic routes each, with room for evacuation and deployed crews',()=>{
  const c=fixture(null,[],true),other=fixture(null,[],true)
  assert.equal(c.people.length,800)
  const blocks=new Map()
  for(let i=0;i<800;i++){
    const a=c.people[i],b=other.people[i]
    assert.ok(a.role==='civilian'&&a.from&&a.dest&&a.from!==a.dest)
    assert.ok(a.p.equals(b.p)&&a.style.size===b.style.size&&a.pace===b.pace)
    const block=a.from.block
    blocks.set(block,(blocks.get(block)||0)+1)
  }
  assert.equal(blocks.size,64)
  for(const [block,n] of blocks)assert.equal(n,block.walkers*5)
  for(let i=0;i<6;i++)c.step(dt,eye)
  assert.ok(c.people.every(a=>a.speed>.1))
  const b={x:28,z:28,base:.22,nx:5,nz:5,w:26,d:26,dx:5.2,dz:5.2,rows:[{}]}
  for(let i=0;i<160;i++)c.schedule(b,eye,12,{place:'x',side:1})
  assert.equal(c.queue.length,128)
  c.arena.response.units.push({p:vec(2,1,2),q:ID,stopped:true,kind:'engine',hp:100})
  c.deploy()
  assert.equal(c.people.length,801)
  assert.ok(c.people.at(-1).role==='engine')
})

test('R009 queued departures check the original floor, surviving door and rubble again at release',()=>{
  const b=tower(),c=fixture(b)
  const job=c.schedule(b,eye,.2,{place:'x',side:1})
  const normal=planExit(c,job)
  assert.ok(normal&&normal.p.x>b.x+b.w*.5)
  c.arena.physics.ray=p=>p.x>40?{obj:{kind:'rubble'}}:null
  assert.ok(planExit(c,job)?.p.x<b.x-b.w*.5)
  c.arena.physics.ray=()=>null
  c.arena.ruins.push(pile(normal.p.x,normal.p.z,2,2))
  c.updatePiles()
  const rerouted=planExit(c,job)
  assert.ok(rerouted&&rerouted.p.x<b.x-b.w*.5)
  const row=b.rows[0]
  for(const k of [2,10,14,22])breakTile(row,row.tiles[k])
  assert.ok(!planExit(c,job))
  const late=c.schedule(b,eye,.3,{place:'z',side:-1})
  assert.ok(late&&late.floor>0)
  b.rows.length=late.floor
  c.time=late.at
  c.step(dt,eye)
  assert.equal(c.people.length,0)
  assert.equal(c.queue.length,0)
})

test('R010 an exposed resident detours across neighboring support and avoids surviving interior columns',()=>{
  const b=tower(),c=fixture(b)
  const blocked=b.rows[1].tiles[11]
  breakTile(b.rows[1],blocked)
  const p=vec(28,8.22,17.6)
  const a=c.add(p)
  a.indoor=b
  c.indoors++
  a.cover=vec(28,8.22,28)
  let sideways=0
  for(let i=0;i<430;i++){
    c.step(dt,eye)
    assert.ok(Math.abs(p.y-8.22)<.0001)
    sideways=Math.max(sideways,Math.abs(p.x-28))
    assert.ok(Math.abs(p.x-blocked.p.x)>2.6||Math.abs(p.z-blocked.p.z)>2.6)
    for(const k of [6,8,16,18]){
      const col=b.rows[2].tiles[k].p
      assert.ok(Math.hypot(p.x-col.x,p.z-col.z)>.7)
    }
  }
  assert.ok(sideways>3&&p.distanceTo(a.cover)<2.4)
  const plan=a.plan
  breakTile(b.rows[1],b.rows[1].tiles[10])
  c.step(dt,eye)
  assert.ok(plan!==a.plan)
})

test('R011 a reserved room empties before door release, with longer stair time for higher floors and identical clothing',()=>{
  const b=tower(),c=fixture(b)
  const block=c.occupants.walls.get(b)
  for(const level of block.levels)for(const bay of level)for(const a of bay.people)a.away=true
  for(const f of [2,12])block.levels[f].find(bay=>bay.people.length).people[0].away=false
  const reserve=()=>c.schedule(b,eye,.15,{place:'z',side:1})
  const low=reserve(),high=reserve()
  assert.ok(low?.floor===2&&high?.floor===12&&!reserve())
  assert.ok(high.at>low.at+14&&low.at>low.leftAt)
  assert.ok(!low.resident.away&&low.resident.trip===low&&low.room.people.includes(low.resident))
  assert.ok(c.occupants.locate(low.resident,low.room,0,block.alarm,2).visibility>.99)
  c.time=low.leftAt
  c.step(dt,eye)
  assert.ok(low.resident.away&&c.people.length===0)
  c.time=low.at
  c.step(dt,eye)
  assert.ok(c.people.length===1&&c.people[0].style===low.style)
  c.people[0].p.x+=4
  c.time=high.at
  c.step(dt,eye)
  assert.ok(c.people.length===2&&c.people.at(-1).style===high.style)
})

test('R012 a viable short jump remains available but a high breach leads inward and a new landing obstruction cancels a jump',()=>{
  const b=tower(),c=fixture(b)
  const block=c.occupants.walls.get(b)
  const open=f=>{
    const bay=block.levels[f].find(bay=>bay.people.length&&bay.tile.i>0&&bay.tile.i<4)
    breakTile(b.rows[f],bay.tile)
    return bay.tile
  }
  const low=open(1),high=open(5)
  const jump=c.schedule(b,low.p,.1,{hole:low})
  assert.ok(jump&&planExit(c,jump)?.land.floor<.3)
  assert.ok(!c.schedule(b,high.p,.1,{hole:high}))
  c.uncover(b,[low,high])
  assert.ok(c.people.some(a=>a.indoor===b&&a.p.y>19))
  c.arena.physics.ray=()=>({obj:{kind:'vehicle'},p:vec(28,1,42)})
  c.time=.13
  c.step(dt,eye)
  // People from the room above can fall inside through the lost slab.
  // The resident whose outdoor jump was cancelled stays on their feet.
  assert.ok(c.people.every(a=>a.indoor===b&&!a.landing))
  assert.ok(c.people.some(a=>a.style===jump.style&&!a.airborne&&a.p.y<5))
})

test('R012 a high opening can reach a neighboring roof and route between intact parapets and equipment',()=>{
  const b=tower(),roof=makeTower(54.7,28,5,5,4,0,seeded(71),12)
  roof.kind='tower'
  const c=fixture([b,roof])
  const bay=c.occupants.walls.get(b).levels[5].find(bay=>
    bay.side===1&&bay.tile.j>0&&bay.tile.j<4&&bay.people.length)
  const hole=bay.tile
  breakTile(b.rows[5],hole)
  c.arena.physics.ray=(p,d)=>d.y<-.999?{obj:roof,p:vec(p.x,roof.top,p.z)}:null
  const job=c.schedule(b,hole.p,.1,{hole})
  assert.ok(job&&planExit(c,job)?.land.roof===roof)
  assert.ok(!planExit(c,{...job,velocity:vec(.52,job.velocity.y,0)}))
  for(let i=0;i<116;i++)c.step(dt,eye)
  const a=c.people[0]
  assert.ok(a?.indoor===roof&&!a.dead&&!a.airborne&&Math.abs(a.p.y-roof.top)<.01)
  const plan=a.plan
  assert.ok(plan&&floorPlan(roof,3)!==plan&&floorPlan(roof,4)===plan)
  assert.ok(a.path.length>0&&plan.nodes.some(n=>n?.links.length))
  const start=vec(roof.x-11.7,roof.top,roof.z-11.7)
  const goal=vec(roof.x+11.7,roof.top,roof.z+11.7)
  const edge=vec(roof.x-12.8,roof.top,roof.z)
  assert.ok(!plan.clear(start,goal)&&!plan.clear(edge,edge))
  const route=shelterPath(plan,start,goal)
  assert.ok(route.length>2&&route.at(-1).distanceTo(goal)<.01)
  for(let i=1;i<route.length;i++)assert.ok(plan.clear(route[i-1],route[i]))
})

test('R010 losing the final storey transfers grounded residents to free fall with normal landing damage',()=>{
  const b=tower(),c=fixture(b)
  const add=f=>{
    const a=c.add(vec(b.x,b.base+H*f,b.z))
    a.indoor=b
    c.indoors++
    a.cover=a.p.clone()
    return a
  }
  const low=add(1),high=add(5)
  c.step(dt,eye)
  assert.ok(!low.airborne&&!high.airborne)
  b.rows.length=0
  b.crown=[]
  b.top=b.base
  c.step(dt,eye)
  assert.ok(!c.indoors&&!low.indoor&&!high.indoor)
  assert.ok(low.airborne&&low.v.y<0&&low.p.y>4)
  assert.ok(high.airborne&&high.v.y<0&&high.p.y>20)
  for(let i=0;i<145;i++)c.step(dt,eye)
  assert.ok(!low.dead&&!low.airborne&&high.dead)
  assert.ok(Math.abs(high.p.y-b.base)<.01)
})

test('whoever falls to their death while a disaster rages is its victim',()=>{
  for(const upsets of [true,false]){
    const b=tower(),c=fixture(b),{arena}=c,counted=[]
    Object.assign(arena,{disasters:{upsets},score:{casualty(){counted.push(!arena.unpaid)}}})
    const a=c.add(vec(b.x,b.base+H*5,b.z))
    a.indoor=b
    c.indoors++
    a.cover=a.p.clone()
    c.step(dt,eye)
    b.rows.length=0
    b.crown=[]
    b.top=b.base
    for(let i=0;i<146;i++)c.step(dt,eye)
    assert.ok(a.dead)
    assert.deepEqual(counted,[!upsets])
  }
})

test('R041 an intact window loses its resident, desk and chair when only the supporting slab breaks',()=>{
  const b=tower(),c=fixture(b)
  const block=c.occupants.walls.get(b)
  const bay=block.levels.slice(2).flat().find(bay=>
    bay.side===0&&bay.tile.i>0&&bay.tile.i<4&&bay.people.some(a=>a.station))
  const owner=bay.people.find(a=>a.station)
  const station=owner.station
  const f=Math.floor((bay.p.y-b.base)/H)
  const row=b.rows[f-1],slab=row.tiles[bay.tile.i*b.nz+bay.tile.j]
  for(const room of block.levels[f-1])if(room.tile===slab)for(const a of room.people)a.away=true
  const view={eye:bay.p.clone().add(vec(0,0,6)),quality:'high',q:ID}
  c.build(view)
  assert.ok(c.occupants.visible.some(entry=>entry.station===station))
  breakTile(row,slab)
  c.build(view)
  assert.ok(bay.tile.alive&&!c.occupants.visible.some(entry=>entry.bay===bay))
  const parts=exposeOffices(b,[slab])
  assert.ok(station.released&&parts.some(o=>o.kind==='chair'&&
    Math.hypot(o.p.x-station.p.x,o.p.z-station.p.z)<.001))
  assert.ok(!exposeOffices(b,[slab]).length)
  c.uncover(b,[slab])
  const person=c.people.find(a=>a.style===owner.style&&a.p.distanceTo(station.p)<.001)
  assert.ok(owner.away&&person?.indoor===b)
  const count=c.indoors
  c.uncover(b,[slab])
  assert.ok(c.indoors===count)
  for(let i=0;i<15;i++)c.step(dt,eye)
  assert.ok(person.airborne&&person.p.y<station.p.y-.2)
  for(let i=0;i<55;i++)c.step(dt,eye)
  assert.ok(!person.dead&&!person.airborne&&Math.abs(person.p.y-(b.base+(f-1)*H))<.01)
})

test('R013 escape routing accepts an initial turn toward the incident to reach a connected sidewalk',()=>{
  const node=(x,z=0)=>({p:vec(x,0,z),links:[]})
  const link=(a,b)=>{a.links.push(b);b.links.push(a)}
  const start=node(0),closer=node(13),further=node(-24)
  const turn=node(13,25),end=node(13,60),safe=node(13,90)
  link(start,closer);link(start,further);link(closer,turn);link(turn,end);link(end,safe)
  assert.ok(escapeTurn(start,vec(20,0,0),null)===closer)
  turn.open=[closer]
  assert.ok(escapeTurn(start,vec(20,0,0),null)===further)
})

test('R013 a group clears a junction with three blocked directions using its single remaining exit',()=>{
  const c=fixture()
  const start=c.nodes.find(n=>Math.abs(n.p.x-10.74)<.01&&Math.abs(n.p.z-10.74)<.01)
  for(const n of start.links)if(n.p.x>0){
    const p=n.p.clone().lerp(start.p,.5)
    c.arena.ruins.push(pile(p.x,p.z,5,5))
  }
  c.updatePiles()
  assert.ok(start.open.length===1)
  for(const offset of [-.8,0,.8]){
    const a=c.add(start.p.clone().add(vec(0,0,offset)))
    c.alarm(a,vec(5,.02,10))
  }
  for(let i=0;i<305;i++)c.step(dt,eye)
  assert.ok(c.people.every(a=>a.p.x< -6&&!c.buried(a.p)))
})

test('R014 a calm walker waits for enough clear signal time then completes a committed crossing',()=>{
  const c=fixture()
  const from=c.nodes.find(n=>Math.abs(n.p.x+10.74)<.01&&Math.abs(n.p.z-10.74)<.01)
  const dest=from.links.find(n=>n.p.x>0)
  const a=c.add(vec(-8,.22,9.05))
  a.from=from
  a.dest=dest
  a.lane=0
  a.pace=1.45
  c.time=15
  for(let i=0;i<955;i++){
    c.step(dt,eye)
    assert.ok(a.p.x< -7.5&&!a.crossing)
  }
  for(let i=0;i<120&&!a.crossing;i++)c.step(dt,eye)
  assert.ok(a.crossing&&c.time>31.5)
  c.time=44
  const before=a.p.x
  for(let i=0;i<580;i++)c.step(dt,eye)
  assert.ok(a.p.x-before>15)
})

test('R036 spray hitting thin cover does not suppress the vehicle immediately behind it',()=>{
  const c=fixture()
  const unit={kind:'engine',p:vec(0,1,0)}
  const crew=c.add(vec(0,.02,0),'engine',unit)
  const fire={obj:{kind:'van'},p:vec(0,1.3,12),life:7,r:2}
  c.arena.fx.fires.push(fire)
  const p=vec(0,1.3,11.94)
  c.arena.physics.ray=()=>({p,obj:{kind:'wall'}})
  crew.cooldown=0
  c.firefight(crew,dt)
  assert.ok(crew.jet.end.equals(p)&&fire.life===7)
  c.arena.physics.ray=()=>({p,obj:fire.obj})
  crew.cooldown=0
  c.firefight(crew,dt)
  assert.ok(fire.life<6.8)
})

test('R038 a stopped armored carrier deploys three people in sequence on the unobstructed side',()=>{
  const c=fixture()
  const apc={kind:'apc',hp:90,stopped:true,s:vec(2.88,2.95,7.15),p:vec(0,1,0),q:ID,military:true}
  c.arena.response.units.push(apc)
  c.arena.ruins.push(pile(-2.3,0,2,8))
  const times=[]
  for(let i=0;i<90;i++){
    c.step(dt,eye)
    if(c.people.length===times.length)continue
    assert.ok(c.people.length===times.length+1)
    const a=c.people.at(-1)
    assert.ok(a.p.x>1.8&&a.p.x<2.8)
    for(const other of c.people)if(other!==a)assert.ok(a.p.distanceTo(other.p)>.76)
    times.push(c.time)
  }
  assert.equal(times.length,3)
  assert.ok(times[2]-times[1]>.32&&times[1]-times[0]>.32)
})

test('R039 witnesses react at individual times, with sound delay behind cover and a separate nearby warning relay',()=>{
  const wall={x:8,z:0,w:4,d:8,base:0,top:8,rows:[{},{}]}
  const c=fixture(wall)
  const direct=c.add(vec(-15,.02,0)),hidden=c.add(vec(15,.02,0))
  const second=c.add(vec(-13.8,.02,1.2))
  c.event('shoot',vec(0,1,0))
  assert.ok(!direct.panic&&hidden.heardAt>direct.heardAt+.28&&direct.heardAt!==second.heardAt)
  for(let i=0;i<24;i++)c.step(dt,eye)
  assert.ok(direct.panic&&second.panic&&!hidden.panic)
  const bystander=c.add(direct.p.clone().add(vec(.57,0,0)))
  c.refreshBins()
  c.step(dt,eye)
  assert.ok(bystander.indirect&&bystander.heardAt>c.time)
  for(let i=0;i<32;i++)c.step(dt,eye)
  assert.ok(bystander.panic&&hidden.panic&&!bystander.warnUntil)
})

test('R040 a fallen lamp redirects walkers at the shaft and clears its original footprint',()=>{
  const lamp={kind:'lamp',p:vec(32,3,10),q:ID,s:vec(.25,7,.25)}
  const c=fixture(null,[lamp])
  const walker=c.add(vec(32,.22,10))
  const was=walker.p.clone()
  lamp.active=lamp.resting=true
  lamp.p.set(2,.37,5)
  lamp.q=rot(0,0,Math.PI*.5)
  c.refreshBins()
  assert.ok(!c.occupied(was.clone().add(vec(.8,0,0)),.36))
  walker.p.set(4.5,.02,4.2)
  const wish=vec(0,0,1.7)
  c.avoid(walker,wish,false)
  assert.ok(wish.x>1&&wish.z<.3)
  lamp.resting=false
  c.refreshBins()
  wish.set(0,0,1.7)
  c.avoid(walker,wish,false)
  assert.ok(wish.z===1.7&&wish.x===0)
})

test('R040 walking around a long displaced shaft clears its end and rejoins the route',()=>{
  const lamp={kind:'lamp',p:vec(2,.37,4),active:true,resting:true,
    q:rot(0,0,Math.PI*.5),s:vec(.25,7,.25)}
  const c=fixture(null,[lamp])
  const walker=c.add(vec(2,.02,-2))
  walker.exit=vec(2,.02,10)
  let lateral=0
  for(let i=0;i<960&&walker.exit;i++){
    c.step(dt,eye)
    lateral=Math.max(lateral,Math.abs(walker.p.x-2))
    assert.ok(Math.abs(walker.p.x-2)>3.72||Math.abs(walker.p.z-4)>.36)
  }
  assert.ok(lateral>3.74&&walker.p.z>9.2,`offset ${lateral.toFixed(2)}, final z ${walker.p.z.toFixed(2)}`)
})

test('R041 a desk and chair persist after stand-up and become rigid bodies at the identical room positions',()=>{
  const b=tower(),c=fixture(b)
  const occ=c.occupants
  const bay=occ.walls.get(b).levels.flat().find(b=>b.side===0&&b.people.some(a=>a.seated))
  const a=bay.people.find(a=>a.seated)
  const view={eye:bay.p.clone().add(vec(0,0,6)),quality:'high',q:ID}
  const tabletop=()=>{
    c.build(view)
    const entry=occ.visible.find(e=>e.station===a.station)
    assert.ok(entry)
    return occ.rig.parts.slice(entry.start,entry.end).find(m=>m.color===0x917456).p.clone()
  }
  const before=tabletop()
  occ.alarm(b,0)
  c.time=11
  assert.ok(before.equals(tabletop()))
  const row=b.rows[Math.floor((bay.p.y-b.base)/H)]
  breakTile(row,bay.tile)
  const bodies=exposeOffices(b,[bay.tile])
  const desk=bodies.find(o=>o.kind==='desk'&&o.parts.some(m=>m.color===0x917456&&
    m.p.clone().applyQuaternion(o.q).add(o.p).distanceTo(before)<.0001))
  assert.ok(desk&&a.station.released&&bodies.some(o=>o.kind==='chair'))
  assert.ok(!exposeOffices(b,[bay.tile]).length)
  c.build(view)
  assert.ok(!occ.visible.some(e=>e.station===a.station))
})

test('R042 stance locks a shoe in world space while the body eases off a curb',()=>{
  const c=fixture()
  const a=c.add(vec(7.5,.22,10))
  a.face.set(-1,0,0)
  a.phase=Math.PI
  a.speed=1.42
  let contact,previous=.22
  for(let i=0;i<26;i++){
    captureWalk(a,dt)
    a.phase+=TAU*dt
    a.p.x-=a.speed*dt
    a.p.y=a.p.x<7.1?.02:.22
    const pose=displayWalk(a,{},dt,0)
    const foot=pose.feet[0]
    const x=pose.p.x-foot.along*a.style.size
    const height=pose.p.y+foot.height*a.style.size
    if(!contact)contact={x,height}
    assert.ok(Math.abs(contact.x-x)<.0001&&Math.abs(contact.height-height)<.0001)
    assert.ok(Math.abs(pose.p.y-previous)<.012)
    previous=pose.p.y
  }
  assert.ok(previous<.1&&contact.height>.2)
})

test('R043 render interpolation smooths both staggered rates and a discontinuity uses the live pose',()=>{
  const c=fixture()
  const a=c.add(vec(0,.02,-65))
  a.speed=4.2
  for(const period of [2,6]){
    a.p.z=period===2?-65:-125
    a.pending=0
    const start=a.p.z,phase=a.phase
    captureWalk(a,period*dt)
    a.p.z-=a.speed*dt*period
    a.phase+=.16*period
    const fixed=a.p.z
    for(let i=0;i<period;i++){
      a.pending=i*dt
      const pose=displayWalk(a,{alpha:.5},dt,2)
      assert.ok(Math.abs(pose.p.z-start+(i+.5)*a.speed*dt)<.0001)
      assert.ok(Math.abs(pose.phase-phase-(i+.5)*.16)<.0001)
      assert.ok(a.p.z===fixed)
    }
    const pose=displayWalk(a,{alpha:.4,resetMotion:true},dt,2)
    assert.ok(pose.p.equals(a.p))
  }
  const start=displayWalk(a,{alpha:0},dt,2).p.clone()
  captureWalk(a,2*dt)
  a.pending=0
  a.p.z-=a.speed*2*dt
  assert.ok(start.distanceTo(displayWalk(a,{alpha:0},dt,2).p)<.00001)
})

test('R013 rooftop rubble leaves the ground-level sidewalk graph intact',()=>{
  const c=fixture()
  const r=pile(10.74,28,4,6)
  r.elevated=true
  r.p.y=14
  c.arena.ruins.push(r)
  c.updatePiles()
  assert.ok(!c.buried(r.p)&&c.pileCount===0)
  r.elevated=false
  c.arena.ruinRevision=1
  c.updatePiles()
  assert.ok(c.buried(r.p)&&c.pileCount===1)
})
