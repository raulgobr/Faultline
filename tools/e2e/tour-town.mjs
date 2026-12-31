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
// Where somebody on foot sees most pumps and no tree hides the station. Crowns
// are not solid, so count the trees beside the line.
const viewpoint=index=>{
  const {arena}=__tour.run(),s=arena.petrol[index],pumps=s.pieces.filter(o=>o.role==='pump').map(o=>[o.p.x,o.p.y+.2,o.p.z])
  const trees=arena.objects.filter(o=>o.kind==='tree'&&o.p.distanceTo(s.p)<40)
  const hides=(o,x,z,r)=>{
    const dx=(s.p.x-x)/r,dz=(s.p.z-z)/r,along=(o.p.x-x)*dx+(o.p.z-z)*dz
    return along>-2&&along<r&&Math.abs((o.p.x-x)*dz-(o.p.z-z)*dx)<4.2
  }
  let best=null
  for(const r of [30,26,22,34,18])for(let i=0;i<24;i++){
    const x=s.p.x+Math.sin(i*Math.PI/12)*r,z=s.p.z+Math.cos(i*Math.PI/12)*r
    if(__tour.overWater(x,z)||__tour.look([x,30,z],[x,1.2,z],false))continue
    const free=pumps.filter(p=>__tour.clear([x,1.9,z],p,.8)).length
    const worth=free-1.5*trees.filter(o=>hides(o,x,z,r)).length
    if(free&&(!best||worth>best.worth))best={worth,at:[x,z]}
  }
  return best?.at??null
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
  return {dead:people.filter(a=>a.dead).length,injured:people.filter(a=>!a.dead&&(a.injury||a.down>1||a.limp>.4)).length}
}
// The ambulance that has come furthest with its work, and what its crew is about.
const ambulanceNow=()=>{
  const {arena:{response:r,crowd}}=__tour.run(),order=u=>u.care?(u.care.phase===u.care.leaving?3:u.care.phase===u.care.working?2:1):0
  const u=r.units.filter(u=>u.kind==='ambulance'&&u.hp>0).sort((a,b)=>order(b)-order(a))[0]
  if(!u)return null
  const c=u.care,patient=c?.patient??c?.rider??c?.guest
  return {...__tour.unit(u),medics:crowd.people.filter(a=>a.role==='ambulance'&&a.unit===u&&!a.dead&&a!==c?.guest).length,
    bed:!!c?.litter,patient:patient?.p?[patient.p.x,patient.p.y,patient.p.z]:null,treated:!!c?.lead?.partner,
    loaded:c?c.aboard.length+(c.full&&c.rider?.shroud?1:0):0,leaving:order(u)===3||!!u.leaving}
}
// People close together, near the street that the western bridge leads into.
const company=()=>{
  const open=__tour.run().arena.crowd.people.filter(a=>!a.dead&&!a.indoor&&a.role==='civilian'&&a.p.x<-105&&a.p.x>-215&&Math.abs(a.p.z-56)<16)
  const near=a=>open.filter(b=>a.p.distanceTo(b.p)<7).length
  const best=open.sort((a,b)=>near(b)-near(a))[0]
  return best?[best.p.x,best.p.y,best.p.z]:null
}
const standing=()=>{
  const {arena,player:{eye}}=__tour.run(),d=a=>a.p.distanceTo(eye)
  const a=arena.crowd.people.filter(a=>!a.dead&&!a.indoor&&!a.injury&&d(a)<40).sort((a,b)=>d(a)-d(b))
    .find(a=>__tour.clear([eye.x,eye.y,eye.z],[a.p.x,a.p.y+1,a.p.z]))
  return a?[a.p.x,a.p.y+.9,a.p.z]:null
}
export async function ambulance(stage){
  const {hands}=stage
  stage.need(await stage.ask(()=>!!__tour.run().arena.response.medics),'no medics')
  await hands.jumpTo(-160,56)
  await stage.wait(.6)
  const spot=await stage.ask(company)
  stage.must(spot,'people near the western bridge')
  await hands.jumpTo(spot[0]+(spot[0]>-160?-9:9),56)
  // Shot from some way off, some are killed and others only hurt.
  await hands.equip(9)
  for(let shots=0;shots<8;shots++){
    const {dead,injured}=await stage.ask(casualties)
    if(injured>=1&&dead+injured>=2)break
    if(await hands.follow(standing))await hands.fire(60)
    await stage.wait(.9)
    await stage.stars(0)
  }
  await stage.stars(0)
  const hurt=await stage.ask(casualties),{time}=await stage.state(),times=[]
  stage.must(hurt.dead+hurt.injured,'there are casualties, '+hurt.dead+' dead and '+hurt.injured+' hurt')
  const step=async(name,seconds,test)=>{
    const found=await stage.until(u=>u&&test(u),seconds,'',ambulanceNow)
    if(found)times.push(name+' +'+Math.round((await stage.state()).time-time)+' s')
    return found
  }
  const look=()=>hands.follow(()=>{
    const u=__tour.run().arena.response.units.find(u=>u.kind==='ambulance'&&u.care?.lead),p=u?.care.patient?.p??u?.care.rider?.p??u?.p
    return p?[p.x,p.y+.3,p.z]:null
  },null,200)
  const sent=await step('called',14,()=>true)
  if(!stage.check(sent,'an ambulance is on its way at zero stars'))return
  // The probe writes that down with the next picture.
  const first=await stage.until(Boolean,3,'',()=>__tour.firsts.find(u=>u.kind==='ambulance')??null)
  stage.check(first&&(Math.abs(first.p[0])>236||Math.abs(first.p[2])>236),'it comes in from outside the city','first seen at '+(first?.p.map(Math.round)??'no place'))
  // The free road takes 18 seconds, a way round something that blocks it up to a
  // minute.
  const there=await step('there',75,u=>u.stopped),now=await stage.ask(ambulanceNow)
  if(!stage.check(there,'it stopped '+(there?Math.round(flat(there.p,spot)):'a few')+' m from them',
    now?'still at '+now.p.map(Math.round)+', '+Math.round(now.speed??0)+' m/s':'it is gone'))return stage.note(times.join(', '))
  stage.check(await step('crew out',8,u=>u.medics===2),'two paramedics got out')
  await step('with a patient',14,u=>u.treated||u.bed)
  await look()
  await stage.shoot('treating')
  if(await step('stretcher',16,u=>u.bed)){
    await stage.wait(2)
    await look()
    await stage.shoot('stretcher')
  }
  // They treat, carry and roll for half a minute before the doors close.
  const taken=await step('loaded',45,u=>u.loaded||u.leaving)
  stage.check(taken?.loaded,'somebody is taken aboard',taken?'it leaves empty':'not within 45 s')
  stage.check(await step('leaves',30,u=>u.leaving),'it drives away')
  await look()
  await stage.shoot('leaving')
  stage.note(times.join(', '))
}
