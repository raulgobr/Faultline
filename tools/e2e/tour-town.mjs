// New places and helpers in the city: the inside of a building, a petrol
// station that goes up, and an ambulance that comes for the injured.
import {flight,openPlan,wayAround,wayIn,wayOut} from './tour-route.mjs'

const flat=(a,b)=>Math.hypot(a[0]-b[0],a[2]-b[2])

// --- into a building, up the stairs and out on the roof -------------------------
// The lowest of the big towers around the plaza, as plain numbers.
const lowTower=()=>{
  const {arena,player:{eye}}=__tour.run()
  const b=arena.city.towers.filter(b=>b.rows.length>4&&b.rows.length<10&&Math.hypot(b.x-eye.x,b.z-eye.z)<150)
    .sort((a,b)=>Math.hypot(a.x-eye.x,a.z-eye.z)-Math.hypot(b.x-eye.x,b.z-eye.z))[0]
  const {index,x,z,w,d,nx,nz,base,levels,floorsAtStart,residential,use,name}=b
  return {index,x,z,w,d,nx,nz,base,levels,floorsAtStart,residential,use,name,exit:!!b.head}
}
// A chair in the way? Step aside and go on, as anybody would.
async function goThrough(stage,points,options){
  const {hands}=stage
  let rest=points
  for(let round=0;round<5;round++){
    const step=await hands.walk(rest,{near:.42,seconds:7,...options})
    if(step.arrived)return true
    rest=rest.slice(step.index)
    await hands.hold([round%2?'KeyA':'KeyD'],260)
  }
  return false
}
export async function building(stage){
  const {hands}=stage,tower=await stage.ask(lowTower),plan=tower.exit&&await openPlan(tower)
  stage.need(plan,'no way into a building')
  const way=wayIn(plan),{storeys}=plan.plan
  await hands.jumpTo(way[0][0],way[0][2])
  await stage.wait(1.3)
  await hands.aim([way[1][0],1.9,way[1][2]],150)
  await stage.shoot('door')
  if(!stage.check(await goThrough(stage,way.slice(1)),'walked through the lobby to the stairs'))
    stage.note('stopped at '+(await stage.state()).eye.map(v=>v.toFixed(1)))
  let now=await stage.state()
  stage.must(now.inside?.floor===0,'inside on the ground floor',JSON.stringify(now.inside))
  stage.check((await stage.events(0,'glassDoor')).length,'the glass door slid open')
  await stage.shoot('stairs')
  let climbed=0
  for(let f=0;f<storeys;f++){
    const there=await goThrough(stage,flight(plan,f),{near:.5})
    now=await stage.state()
    if(!there||f<storeys-1&&now.inside?.floor!==f+1)break
    climbed++
    if(climbed===3)await lookAround(stage,wayAround(plan,3))
  }
  stage.check(climbed>=3,'climbed '+climbed+' storeys',climbed+' of '+storeys+', at '+now.eye.map(v=>v.toFixed(1)))
  stage.check(climbed===storeys,'all '+storeys+' storeys up to the top')
  if(climbed<storeys)return
  const out=await goThrough(stage,wayOut(plan),{near:.5})
  await stage.wait(.4)
  now=await stage.state()
  const above=now.eye[1]-(tower.base+storeys*plan.height)
  stage.check(out&&!now.inside&&now.grounded&&above>1&&above<3,'out on the roof, '+Math.round(now.eye[1])+' m up',
    'eye '+above.toFixed(1)+' m above the roof, '+(now.inside?'still inside':'outside'))
  await hands.face(now.yaw,-.12,200)
  await stage.shoot('roof')
}
// Step out into the corridor of the storey, look along it, and back again.
async function lookAround(stage,way){
  const {hands}=stage
  if(!way||!await goThrough(stage,way))return stage.check(false,'a door from the stairs to the storey')
  const free=await stage.ask(()=>{
    const {eye}=__tour.run().player,list=[]
    for(let i=0;i<16;i++){
      const x=Math.sin(i*Math.PI/8),z=Math.cos(i*Math.PI/8),hit=__tour.look([eye.x,eye.y,eye.z],[eye.x+x*30,eye.y,eye.z+z*30])
      list.push({x,z,d:hit?.dist??30})
    }
    return list.sort((a,b)=>b.d-a.d)[0]
  })
  await hands.face(Math.atan2(-free.x,-free.z),-.1,150)
  await stage.wait(.5)
  await stage.shoot('storey')
  await goThrough(stage,[...way].reverse())
}

// --- petrol station ---------------------------------------------------------------
const station=()=>{
  const {arena,player:{eye}}=__tour.run()
  const s=arena.petrol.filter(s=>s.alive&&Math.abs(s.p.x)<230&&Math.abs(s.p.z)<230)
    .sort((a,b)=>a.p.distanceTo(eye)-b.p.distanceTo(eye))[0]
  return s&&{index:arena.petrol.indexOf(s),p:[s.p.x,s.p.y,s.p.z],tank:[s.tank.x,s.tank.y,s.tank.z]}
}
// Where somebody on foot has a free line to a pump, as far off as he can.
const viewpoint=index=>{
  const {arena}=__tour.run(),s=arena.petrol[index],pumps=s.pieces.filter(o=>o.role==='pump').map(o=>[o.p.x,o.p.y+.2,o.p.z])
  let best=null
  for(const r of [34,30,26,22,18])for(let i=0;i<24&&!best;i++){
    const x=s.p.x+Math.sin(i*Math.PI/12)*r,z=s.p.z+Math.cos(i*Math.PI/12)*r
    if(__tour.overWater(x,z)||__tour.look([x,30,z],[x,1.2,z],false))continue
    if(pumps.some(p=>__tour.clear([x,1.9,z],p,.8)))best=[x,z]
  }
  return best
}
// A pump that can be seen from here, and how the station is doing.
const pumpInSight=index=>{
  const {arena,player:{eye}}=__tour.run(),from=[eye.x,eye.y,eye.z]
  const list=arena.petrol[index].pieces.filter(o=>o.role==='pump'&&!o.active)
    .map(o=>({p:[o.p.x,o.p.y+.2,o.p.z],d:o.p.distanceTo(eye)})).sort((a,b)=>a.d-b.d)
  return list.find(o=>__tour.clear(from,o.p,.8))??null
}
const burning=index=>{
  const {arena}=__tour.run(),s=arena.petrol[index]
  return {alive:s.alive,jets:s.jets.length,cars:arena.cars.filter(c=>c.wrecked).length,
    stations:arena.petrol.filter(s=>!s.alive).length,craters:arena.craters?.list?.length??0}
}
export async function petrol(stage){
  const {hands}=stage
  stage.need(await stage.ask(()=>__tour.run().arena.petrol?.length),'no petrol stations')
  const at=await stage.ask(station)
  const spot=await stage.ask(viewpoint,at.index)
  stage.must(spot,'a place with a view of the pumps')
  await hands.jumpTo(...spot)
  await stage.wait(1.3)
  await hands.aim([at.p[0],2.5,at.p[2]],150)
  await stage.shoot('station')
  // A car may stop in between. Wait for it to go.
  const pump=await stage.until(p=>p,8,'',pumpInSight,at.index)
  stage.must(pump,'a pump in sight')
  const before=await stage.ask(burning,at.index),{time,counts,armor}=await stage.state()
  await hands.equip(5)
  await hands.aim(pump.p)
  for(let i=0;i<4&&!(await stage.ask(burning,at.index)).jets;i++){
    await hands.fire(260)
    await stage.wait(.3)
  }
  const [lit]=await stage.events(time,'petrolBurn')
  stage.must(lit,'the pump burns after a burst from '+Math.round(pump.d)+' m')
  await stage.wait(1.4)
  await stage.shoot('burning')
  const blast=await stage.until(list=>list.length,12,'',time=>__tour.since(time,'petrolBlast'),time)
  stage.must(blast,'the station blew up')
  stage.check(blast[0].size>=10&&blast[0].size<=25,'explosion of size '+blast[0].size+' after '+(blast[0].t-lit.t).toFixed(1)+' s')
  await stage.shoot('blast')
  await stage.wait(4)
  await hands.aim([at.tank[0],.5,at.tank[2]],150)
  await stage.shoot('after')
  const after=await stage.ask(burning,at.index),end=await stage.state()
  stage.check(!after.alive&&end.counts.petrol>(counts.petrol??0),'counted as destroyed')
  stage.check(after.craters>before.craters,'left a crater')
  stage.check(after.cars>before.cars||after.stations>1,'took '+(after.cars-before.cars)+' cars with it','nothing else exploded')
  stage.check(end.armor>armor*.3,'the player lives, armour '+Math.round(end.armor*100/armor)+' %')
}

// --- ambulance ----------------------------------------------------------------------
const casualties=()=>{
  const {people}=__tour.run().arena.crowd
  return {dead:people.filter(a=>a.dead).length,injured:people.filter(a=>!a.dead&&a.injury).length}
}
const ambulanceNow=()=>{
  const u=[...__tour.run().arena.response.units,...__tour.run().arena.response.parked].find(u=>u.kind==='ambulance')
  return u?{...__tour.unit(u),medics:__tour.run().arena.crowd.people.filter(a=>a.role==='ambulance'&&!a.dead).length}:null
}
export async function ambulance(stage){
  const {hands}=stage
  // Casualties without stars: a blast among people, and the wanted level is
  // held at zero. The rescue has to come all the same.
  const spot=await stage.ask(()=>{
    const {people}=__tour.run().arena.crowd,open=people.filter(a=>!a.dead&&!a.indoor&&a.role==='civilian'&&Math.abs(a.p.x)<150&&Math.abs(a.p.z)<150)
    let best=null,most=0
    for(const a of open){
      const near=open.filter(b=>a.p.distanceTo(b.p)<8).length
      if(near>most){most=near;best=[a.p.x,a.p.y,a.p.z]}
    }
    return best
  })
  await hands.jumpTo(spot[0]+3,spot[2]+3,'roof')
  await stage.wait(1)
  await hands.equip(1)
  for(let i=0;i<3;i++){
    const {dead,injured}=await stage.ask(casualties)
    if(dead+injured>=3)break
    await hands.follow(()=>{
      const {arena,player:{eye}}=__tour.run(),a=arena.crowd.people.filter(a=>!a.dead&&!a.indoor&&a.p.distanceTo(eye)<60)
        .sort((a,b)=>a.p.distanceTo(eye)-b.p.distanceTo(eye)).find(a=>__tour.clear([eye.x,eye.y,eye.z],[a.p.x,a.p.y+1,a.p.z]))
      return a?[a.p.x,a.p.y+.4,a.p.z]:null
    })
    await hands.fire(60)
    await stage.wait(.8)
    await stage.stars(0)
  }
  const hurt=await stage.ask(casualties),{time}=await stage.state()
  stage.must(hurt.dead+hurt.injured,'there are casualties')
  stage.note(hurt.dead+' dead, '+hurt.injured+' injured')
  await stage.stars(0)
  const sent=await stage.until(u=>u,25,'',ambulanceNow)
  stage.need(sent,'no ambulance came within 25 s')
  stage.check((await stage.state()).level===0,'an ambulance came at zero stars')
  const there=await stage.until(u=>u?.stopped||u?.medics>0,30,'',ambulanceNow)
  if(!stage.check(there,'it stopped at the scene',JSON.stringify((await stage.ask(ambulanceNow))?.p?.map(Math.round))))return
  await hands.follow(()=>{const u=__tour.run().arena.response.units.find(u=>u.kind==='ambulance');return u&&[u.p.x,u.p.y,u.p.z]},null,200)
  await stage.shoot('arrived')
  const medics=await stage.until(u=>u?.medics>0,8,'',ambulanceNow)
  stage.check(medics,'paramedics got out')
  const bed=await stage.until(list=>list.length,14,'',time=>__tour.since(time,'stretcher'),time)
  stage.check(bed,'they carry somebody to it')
  await stage.shoot('stretcher')
  const gone=await stage.until(u=>!u||u.leaving,20,'',ambulanceNow)
  stage.check(gone||!(await stage.ask(ambulanceNow)),'it drove away')
}
