// Fire that climbs, and what lies under the streets: a hydrant, the gas line, a
// substation at night.
import {share} from './tour-image.mjs'
import {closePage,openPage,pick} from './tour-page.mjs'
import {outlook} from './tour-spots.mjs'

// Every house on fire: how many bays, how high up, and which storeys.
export const fires=()=>__tour.run().arena.blaze.fires.map(f=>{
  const floors=new Set()
  f.stage.forEach((s,n)=>{if(s===2)floors.add(Math.floor(n/f.N))})
  const list=[...floors].sort((a,b)=>a-b)
  return {index:f.b.index,name:f.b.name??'',doomed:f.doomed,count:f.count,burning:list.length,top:list.at(-1)??-1,low:list[0]??-1,floors:f.b.rows.length,age:f.age,
    p:[f.b.x,f.b.base,f.b.z],high:f.b.top-f.b.base,wide:Math.max(f.b.w,f.b.d)/2}
})
// A petrol station with a high house close by, and a pump of it.
const pumps=()=>{
  const {arena}=__tour.run()
  return arena.petrol.filter(s=>s.alive).map(s=>{
    const near=arena.city.towers.filter(b=>b.rows.length>4&&Math.hypot(b.x-s.p.x,b.z-s.p.z)<45),pump=s.pieces.find(o=>o.role==='pump')
    return {p:[pump.p.x,pump.p.y+.3,pump.p.z],high:Math.max(0,...near.map(b=>b.rows.length)),near:near.length}
  }).filter(s=>s.near).sort((a,b)=>b.high-a.high)
}
export async function light(stage){
  const {hands}=stage
  for(const station of (await stage.ask(pumps)).slice(0,3)){
    const spot=await stage.ask(outlook,{p:[station.p[0],0,station.p[2]],high:3,wide:3})
    if(!spot)continue
    await hands.jumpTo(...spot.at)
    const {time}=await stage.state()
    await hands.equip(1)
    for(let i=0;i<3&&!(await stage.events(time,'petrolBlast')).length;i++){
      await hands.aim(station.p,80)
      await hands.shots(1)
      await stage.wait(2.5)
    }
    const found=await stage.until(list=>list.length,14,'',fires)
    if(found)return found
    stage.note('a station with '+station.near+' houses near set none on fire')
  }
  return null
}
export async function blaze(stage){
  const {hands}=stage
  stage.need(await stage.ask(()=>!!__tour.run().arena.blaze),'no fires in houses')
  const lit=await light(stage)
  if(!stage.check(lit,'the blast of a petrol station sets a house on fire'))return
  const first=lit.sort((a,b)=>b.floors-a.floors)[0],spot=await stage.ask(outlook,first)
  if(spot)await hands.jumpTo(...spot.at)
  const look=()=>hands.aim([first.p[0],first.p[1]+Math.min(first.high*.5,26),first.p[2]],100)
  const now=async()=>(await stage.ask(fires)).find(f=>f.index===first.index)
  await look()
  await stage.shoot('begin')
  await burn(stage,first,now,look)
}
// Follows a fire for up to three minutes, or until half of the house is down.
async function burn(stage,first,now,look){
  const story=[],{time}=await stage.state()
  let last=await now()??first,top=last.top,doomed=false
  for(let i=0;i<15&&last.floors>first.floors*.5;i++){
    story.push(Math.round(last.age)+' s: '+last.count+' bays, storeys '+(last.low+1)+' to '+(last.top+1))
    await stage.wait(12)
    if(i===3||i===8){await look();await stage.shoot(i===3?'middle':'high')}
    const next=await now()
    if(!next){story.push('out');break}
    last=next
    top=Math.max(top,last.top)
    doomed||=last.doomed
  }
  const left=await stage.ask(index=>__tour.floors(index),first.index)
  await look()
  await stage.shoot('late')
  stage.note((first.name||'a house')+' with '+first.floors+' storeys, '+story.filter((_,i)=>i%3===0).join('; ')+', '+left+' storeys left')
  const engines=await stage.ask(([x,,z])=>__tour.run().arena.response.units.filter(u=>u.kind==='engine').map(u=>Math.round(Math.hypot(u.p.x-x,u.p.z-z))),first.p)
  stage.note(engines.length?engines.length+' fire engines, '+engines.join(' and ')+' m away':'no fire engine by then')
  // Anybody sees that it burns. That its frame gives way in a moment nobody sees.
  const said=(await stage.events(time-20,'notice')).map(e=>e.text).filter(t=>/about to fall/i.test(t??''))
  stage.check(said.length||!doomed,said.length?'the display says "'+said.join('", "')+'"':'its frame holds, and nobody is warned','its frame gives way without a word')
  stage.check(top>first.top+1||left<first.floors,'the fire climbs from storey '+(first.top+1)+' to '+(top+1),'still at storey '+(top+1))
}

// --- under the street -----------------------------------------------------------------
const net=()=>{
  const {utilities:u,power}=__tour.run().arena
  return {jets:u.jets.length,pools:u.pools.length,leaks:u.leaks.length,flames:u.flames,dark:power.cells.reduce((n,c)=>n+(c?0:1),0),outages:power.outages.length}
}
const hydrant=()=>{
  const {arena}=__tour.run()
  const o=arena.objects.filter(o=>o.kind==='hydrant'&&!o.active).sort((a,b)=>Math.hypot(a.p.x-10,a.p.z-100)-Math.hypot(b.p.x-10,b.p.z-100))[0]
  return o?[o.p.x,o.p.y+.1,o.p.z]:null
}
const yard=()=>{
  const s=__tour.run().arena.power.sources.filter(s=>s.alive&&s.kind!=='cabinet'&&s.kind!=='station'&&Math.abs(s.p.x)<240&&Math.abs(s.p.z)<240)[0]
  return s?{p:[s.p.x,Math.max(1.6,s.p.y),s.p.z],blocks:s.cells?.length??0}:null
}
export async function streets(stage){
  const {hands}=stage
  stage.need(await stage.ask(()=>!!(__tour.run().arena.utilities&&__tour.run().arena.power)),'nothing under the streets')
  await openHydrant(stage)
  await digGas(stage)
  await cutPower(stage)
}
async function openHydrant(stage){
  const {hands}=stage,at=await stage.ask(hydrant),spot=await stage.ask(outlook,{p:[at[0],0,at[2]],high:1.2,wide:-4})
  await hands.jumpTo(...(spot?.at??[at[0]+12,at[2]]))
  // Closer, as somebody on foot would go.
  await hands.walkTo(at,{near:13,seconds:9})
  await hands.equip(1)
  for(let i=0;i<4&&!(await stage.ask(net)).jets;i++){
    await hands.aim(at,80)
    await hands.shots(1)
    await stage.wait(.9)
  }
  const n=await stage.ask(net)
  stage.check(n.jets,'a hydrant that was shot off spouts water')
  await stage.wait(1.5)
  await hands.aim([at[0],3.4,at[2]],80)
  await stage.shoot('hydrant')
}
async function digGas(stage){
  const {hands}=stage
  await hands.jumpTo(-28,-56,'air')
  const {eye}=await stage.state()
  for(let i=0;i<5&&!(await stage.ask(net)).leaks;i++){
    await hands.equip(4)
    await stage.until(()=>true,9,'',()=>__tour.run().arena.cooldowns[3]<=0)
    await hands.aim([eye[0]-40+i*20,0,-56],80)
    await hands.fire(70)
    await stage.wait(2.6)
  }
  const n=await stage.ask(net)
  stage.note(n.leaks?'meteors opened the gas line, '+n.flames+' flames':'five meteors into the street opened no gas line')
  if(!n.leaks)return
  await stage.wait(5)
  const leak=await stage.ask(()=>{const l=__tour.run().arena.utilities.leaks[0];return l?[l.p.x,2,l.p.z]:null})
  if(leak){await hands.aim(leak,80);await stage.shoot('gas')}
}
// Points in a thousand that shine yellow, left of the tool in hand. The eye gets
// used to the dark, so the picture as a whole does not tell.
const lamps=image=>1000*share(image,(r,g,b)=>r>150&&r-b>50,[.2,.2,.33,.5])
async function cutPower(stage){
  const {hands}=stage
  await hands.chooseLook('night')
  const at=await stage.ask(yard)
  if(!stage.check(at,'a substation'))return
  const side=at.p[0]>0?-1:1
  await hands.jumpTo(at.p[0]+side*48,at.p[2],'air')
  // From above the roofs, over the quarter that hangs on it.
  await hands.flyTo([at.p[0]+side*30,62,at.p[2]+42],{near:4,seconds:10})
  const view=[at.p[0]+side*120,12,at.p[2]-70]
  await hands.aim(view,120)
  await stage.wait(2)
  const before=lamps((await stage.shoot('lights')).image),lights=await stage.ask(net),{time}=await stage.state()
  await hands.equip(1)
  for(let i=0;i<8&&(await stage.ask(net)).dark<=lights.dark+4;i++){
    await hands.aim([at.p[0]+(i%3-1)*3,at.p[1],at.p[2]+(i%2?3:-3)],80)
    await hands.shots(1)
    await stage.wait(.8)
  }
  await stage.wait(3)
  const n=await stage.ask(net)
  stage.check(n.dark>lights.dark+4,'the substation takes '+(n.dark-lights.dark)+' blocks off the net','only '+(n.dark-lights.dark)+' dark, '+(await stage.events(time,'transformerBlow')).length+' transformers blew')
  // A rocket of the army may cross the picture, so the darkest of a few counts.
  let after=Infinity
  for(let i=0;i<4&&!(after<before*.6);i++){
    await hands.aim(view,120)
    await stage.wait(1.5)
    after=Math.min(after,lamps((await stage.shoot('dark')).image))
  }
  stage.check(after<before*.6,'and the windows go dark, '+before.toFixed(1)+' to '+after.toFixed(1)+' in a thousand points shine',before.toFixed(1)+' to '+after.toFixed(1))
  await openPage(stage,'KeyU')
  await pick(stage,'look-0')
  await closePage(stage,'KeyU')
}
