// The two aircraft of the player: find one, get in, take off, fly, fire every
// weapon at something, and come down again alive.
import {quarterAt} from '../../src/game/navigation.js'
import {heading} from './pilot.mjs'

const machine=([kind,x,z])=>{
  const {arena:{garage}}=__tour.run(),wide=kind==='jet'?9:8
  const o=garage.map(a=>a.obj).filter(o=>o&&o.kind===(kind==='jet'?'fighter':'helicopter')&&o.hp>0&&o.body)
    .sort((a,b)=>Math.hypot(a.p.x-x,a.p.z-z)-Math.hypot(b.p.x-x,b.p.z-z))[0]
  if(!o)return null
  // Free ground beside it, abeam of the cockpit first.
  const [fx,fz]=__tour.forward(o),y=o.p.y-o.s.y/2,places=[]
  for(const along of [2,0,4,-2])for(const side of [1,-1])places.push([o.p.x+fx*along-fz*wide*side,o.p.z+fz*along+fx*wide*side])
  const beside=places.find(([u,v])=>!__tour.look([u,y+9,v],[u,y+.6,v])&&__tour.clear([u,y+1.6,v],[o.p.x,o.p.y,o.p.z],wide-.5))??places[0]
  return {p:[o.p.x,o.p.y,o.p.z],beside}
}
const flight=()=>{
  const {arena,player}=__tour.run(),c=player.craft
  return c?.wings?{kind:c.wings,p:[c.obj.p.x,c.obj.p.y,c.obj.p.z],speed:Math.hypot(c.v.x,c.v.y,c.v.z),down:c.flight.down??c.flight.ground,height:c.flight.height,
    power:c.flight.power,hp:c.hp,maxHp:c.maxHp,blades:c.flight.blades,warning:c.warning,weapons:c.weapons.map(w=>({name:w.name,left:w.left??null,heat:w.heat??null})),
    flares:arena.hangar.flares.length,time:arena.time}:null
}
// Something solid ahead of the player, within reach of the guns.
const prey=([near,far])=>{
  const {arena,player:{eye,yaw}}=__tour.run(),fx=-Math.sin(yaw),fz=-Math.cos(yaw)
  const list=arena.city.towers.filter(b=>b.rows.length>3).map(b=>{
    const dx=b.x-eye.x,dz=b.z-eye.z,d=Math.hypot(dx,dz)
    return {index:b.index,name:b.name??'',p:[b.x,b.base+(b.top-b.base)*.55,b.z],d,ahead:(dx*fx+dz*fz)/d,wide:Math.max(b.w,b.d)*.7}
  }).filter(b=>b.d>near&&b.d<far)
  return list.filter(b=>__tour.clear([eye.x,eye.y-3,eye.z],b.p,b.wide+3)).sort((a,b)=>b.ahead-a.ahead)[0]??null
}
const hits=([time,p,reach])=>__tour.since(time,'blast','impact','pierce','spark','glass').filter(e=>e.p&&Math.hypot(e.p[0]-p[0],e.p[2]-p[2])<reach)
  .reduce((sum,e)=>({...sum,[e.kind]:(sum[e.kind]??0)+1}),{})

async function board(stage,kind,x,z){
  const {hands}=stage,found=await stage.ask(machine,[kind,x,z])
  stage.must(found,'a '+kind+' stands ready')
  stage.check(quarterAt(found.p[0],found.p[2])?.id==='fort',kind+' at Fort Calder',found.p.map(Math.round))
  await hands.jumpTo(...found.beside)
  await stage.wait(1)
  await hands.aim(found.p,120)
  await stage.shoot('parked')
  const offer=()=>stage.until(s=>/Z/.test(s.ride),1,'',()=>__tour.screen())
  if(!await offer())await hands.walkTo(found.p,{near:kind==='jet'?5:3.4,seconds:5})
  const says=await offer()
  stage.check(says,'the display offers "'+says?.ride+'"')
  await hands.press('KeyZ')
  const craft=await stage.until(f=>f?.kind===kind,3,'',flight)
  stage.must(craft,'Z gets in')
  return craft
}
// After turning, line up the crosshair from the chase camera above the cockpit.
async function sight(stage,target){
  const eye=await stage.ask(()=>{
    const p=__tour.run().player.craft?.eye
    return p&&{x:p.x,y:p.y,z:p.z}
  })
  stage.must(eye,'still in the cockpit')
  const {yaw,pitch}=heading(eye,target)
  await stage.hands.face(yaw,pitch,0)
}
async function shots(stage,name,fire,target,reach){
  const {time}=await stage.state(),before=await stage.ask(flight)
  await fire()
  await stage.wait(2.2)
  const found=await stage.ask(hits,[time,target,reach]),after=await stage.ask(flight),count=Object.values(found).reduce((a,b)=>a+b,0)
  stage.check(count>0,name+' hit it ('+Object.entries(found).map(([k,n])=>n+' '+k).join(', ')+')','nothing hit within '+reach+' m')
  return {before,after}
}

// --- helicopter: from the fort over the harbour to the airfield -----------------------
export async function helicopter(stage){
  const {hands}=stage
  stage.need(await stage.ask(()=>!!__tour.run().arena.hangar),'no aircraft')
  const start=await board(stage,'helicopter',-657,-378)
  stage.check(start.hp===start.maxHp&&start.blades===4,'undamaged on boarding',start.hp+' HP, '+start.blades+' blades')
  await stage.shoot('seat')
  await hands.hold(['Space'],0,()=>stage.until(f=>!f||f.p[1]>105,24,'',flight))
  const up=await stage.ask(flight)
  if(!stage.check(up?.p[1]>90,'Space lifts it to '+Math.round(up?.p[1]??0)+' m','it is at '+Math.round(up?.p[1]??0)+' m, '+(up?.warning??'gone')))return
  stage.check(up.hp===start.maxHp&&up.blades===4,'undamaged after takeoff',up.hp+' HP, '+up.blades+' blades')
  const target=await stage.ask(prey,[90,300])
  if(stage.check(target,'something to fire at')){
    await hands.aim(target.p,200)
    await stage.wait(1.4)
    await sight(stage,target.p)
    await stage.shoot('aim')
    await shots(stage,'rockets',()=>hands.fire(500),target.p,30)
    await sight(stage,target.p)
    await shots(stage,'nose gun',()=>hands.hold(['KeyE'],0,()=>stage.wait(1.6)),target.p,30)
  }
  await hands.press('KeyF')
  stage.check(await stage.until(f=>f?.flares>0,2,'',flight),'F throws flares')
  await cross(stage,start)
}
async function cross(stage,start){
  const {hands}=stage,goal=[-40,0,745],from=(await stage.ask(flight))?.p
  if(!from)return stage.check(false,'still in the helicopter')
  const way=async()=>{
    const {eye}=await stage.state()
    return Math.atan2(eye[0]-goal[0],eye[2]-goal[2])
  }
  await hands.face(await way(),-.08,200)
  let shot=false
  await hands.hold(['KeyW','ShiftLeft'],0,async()=>{
    for(let i=0;i<60;i++){
      const f=await stage.ask(flight)
      // It rolls on for a good while after W is let go.
      if(!f||Math.hypot(f.p[0]-goal[0],f.p[2]-goal[2])<f.speed**2/15+15)return
      const state=await stage.state()
      await hands.lean(await way()-state.yaw,-.08-state.pitch)
      if(!shot&&f.p[2]>300){shot=true;await stage.shoot('flight')}
      await stage.wait(.4)
    }
  })
  const f=await stage.ask(flight)
  if(!stage.check(f,'arrived in one piece','it was lost on the way'))return
  stage.check(stage.distance(f.p,start.p)>300,'flew '+Math.round(stage.distance(f.p,start.p))+' m')
  await land(stage)
}
async function land(stage){
  const {hands}=stage
  await stage.until(f=>!f||f.speed<5,14,'',flight)
  await hands.hold(['KeyC'],0,()=>stage.until(f=>!f||f.height<6,26,'',flight))
  await stage.shoot('landing')
  // The last metres without the key held down all the time.
  for(let i=0;i<14;i++){
    const f=await stage.ask(flight)
    if(!f||f.down)break
    await hands.hold(['KeyC'],0,()=>stage.wait(.35))
    await stage.wait(.2)
  }
  const f=await stage.ask(flight)
  stage.check(f?.down&&f.hp>f.maxHp*.6,'landed, '+Math.round(100*(f?.hp??0)/(f?.maxHp??1))+' % of its strength left',JSON.stringify(f&&{down:f.down,height:f.height,hp:f.hp}))
  await hands.press('KeyZ')
  await stage.wait(1.2)
  const {craft,armor,eye}=await stage.state()
  stage.check(!craft&&armor>0,'got out beside it, eye '+eye[1].toFixed(1)+' m up')
  await stage.shoot('out')
}

// --- jet: east from the fort across the channel towards Northbank ---------------------
export async function jet(stage){
  const {hands}=stage
  stage.need(await stage.ask(()=>!!__tour.run().arena.hangar),'no aircraft')
  await board(stage,'jet',-755,-519)
  await stage.shoot('seat')
  const from=await stage.ask(flight)
  await hands.face((await stage.state()).yaw,0)
  await hands.hold(['KeyW','ShiftLeft','Space'],0,()=>stage.until(f=>!f||!f.down,14,'',flight))
  const off=await stage.ask(flight)
  if(!stage.check(off&&!off.down,'took off after '+Math.round(stage.distance(off?.p??from.p,from.p))+' m at '+Math.round(off?.speed??0)+' m/s',JSON.stringify(off&&{speed:off.speed,p:off.p.map(Math.round),warning:off.warning})))return
  await climb(stage)
  await attack(stage)
  await hands.face((await stage.state()).yaw,.35,200)
  await stage.until(f=>!f||f.height>120||f.p[1]>150,8,'',flight)
  const before=await stage.state()
  await hands.press('KeyZ')
  await stage.wait(1)
  const out=await stage.state()
  stage.check(!out.craft&&out.flying&&out.eye[1]>20,'bailed out '+Math.round(before.eye[1])+' m up',JSON.stringify({craft:!!out.craft,eye:out.eye.map(Math.round)}))
  await stage.shoot('out')
  await stage.wait(8)
  const end=await stage.state()
  stage.check(end.armor>before.armor*.5,'alive, armour '+Math.round(end.armor)+', '+Math.round(end.eye[1])+' m up')
}
async function climb(stage){
  const {hands}=stage
  // The runway already points at the city. Leave time to line up a shot before
  // reaching the first row of buildings across the channel.
  await hands.face(-Math.PI/2,.64,120)
  await stage.until(f=>f.p[1]>110,10,'The jet did not climb',flight)
  await hands.face(-Math.PI/2,0,60)
  await hands.hold(['KeyS'],0,()=>stage.wait(.7))
  await stage.shoot('flight')
  const f=await stage.ask(flight)
  stage.check(f&&f.p[1]>80,'flies at '+Math.round(f?.speed??0)+' m/s, '+Math.round(f?.p[1]??0)+' m up','it crashed')
}
// A burst from far off, then up and away before the house is there, and bombs from
// level flight over whatever lies below.
async function hunt(stage){
  for(let i=0;i<6;i++){
    const target=await stage.ask(prey,[300,850])
    if(target?.ahead>.85)return target
    // Round to the middle of the city.
    const {eye}=await stage.state()
    await stage.hands.face(Math.atan2(eye[0],eye[2]),0,60)
    await stage.wait(2)
  }
  return null
}
async function attack(stage){
  const {hands}=stage,target=await hunt(stage)
  if(!stage.check(target,'a house ahead'))return
  await hands.aim(target.p,60)
  await stage.shoot('attack')
  // The cannon follows the nose. Give the jet time to pitch down and keep the
  // target under the crosshair through the turn.
  await stage.wait(.45)
  await sight(stage,target.p)
  await shots(stage,'cannon',async()=>{
    await hands.fire(0,async()=>{
      await stage.wait(.35)
      await sight(stage,target.p)
      await stage.wait(.35)
    })
    await hands.face((await stage.state()).yaw,.55,60)
  },target.p,60)
  await stage.until(f=>!f||f.p[1]>190,6,'',flight)
  await hands.face((await stage.state()).yaw,0,60)
  const land=()=>{
    const {eye}=__tour.run().player
    return !__tour.overWater(eye.x,eye.z)
  }
  await stage.until(()=>true,6,'',land)
  const {time}=await stage.state()
  await hands.hold(['KeyE'],0,()=>stage.wait(.9))
  const bombs=await stage.events(time,'bombDrop')
  if(!stage.check(bombs.length,bombs.length+' bombs fall','no bomb fell, '+JSON.stringify((await stage.ask(flight))?.weapons??'out of the jet')))return
  const blast=await stage.until(list=>list.length,14,'',time=>__tour.since(time,'blast').filter(e=>e.size>=9),time)
  stage.check(blast,'and go off')
}
