// Missions, points and what they buy, and the switches of the sandbox.
import {closePage,openPage,pick,turn} from './tour-page.mjs'

const run=()=>{
  const {missions}=__tour.run().arena,r=missions.run,done=missions.result
  return {id:r?.mission?.id??null,goals:(r?.goals??[]).map(g=>String(g.text??'')),until:r?.until??null,
    result:done?{id:done.mission?.id??null,medal:Number(done.medal??0),seconds:Number(done.seconds??0),points:Number(done.points??0),why:String(done.why??'')}:null}
}
// Feet of what still stands of a structure, the nearest to the player first.
const feet=([area,name])=>{
  const {arena,player:{eye}}=__tour.run(),fits=new RegExp(name,'i')
  const s=arena.structures.list.filter(s=>s.area===area&&fits.test(s.name)&&!s.down).sort((a,b)=>a.p.distanceTo(eye)-b.p.distanceTo(eye))[0]
  return (s?.members??[]).filter(m=>m.standing&&m.p.y<14).sort((a,b)=>a.p.distanceTo(eye)-b.p.distanceTo(eye)).map(m=>[m.p.x,Math.max(.4,m.p.y*.6),m.p.z])
}
// Meteors as fast as they come, and bolts in between, at the feet nearest to us.
async function raze(stage,what,over,seconds){
  const {hands}=stage,{time}=await stage.state()
  for(let round=0;!await over()&&(await stage.state()).time<time+seconds;round++){
    const list=await stage.ask(feet,what)
    if(!list.length)break
    await hands.equip(4)
    await stage.until(()=>true,9,'',()=>__tour.run().arena.cooldowns[3]<=0)
    await hands.aim(list[Math.min(list.length-1,round*2%7)],80)
    await hands.fire(70)
    await hands.equip(1)
    for(let i=0;i<5&&!await over();i++){
      const target=(await stage.ask(feet,what))[i*2]
      if(target)await hands.aim(target)
      await hands.fire(70)
      await stage.wait(.55)
    }
  }
}
async function start(stage,id){
  await openPage(stage,'KeyO')
  await pick(stage,id)
  await closePage(stage)
  const now=await stage.until(r=>r.id===id,5,'',run)
  stage.must(now,'the button starts "'+id+'"')
  return now
}
export async function missions(stage){
  const {hands}=stage
  stage.need(await stage.ask(()=>!!__tour.run().arena.missions),'no missions')
  await openPage(stage,'KeyO')
  const offers=await stage.ask(()=>__tour.offers())
  await stage.shoot('page')
  stage.check(offers.length>=15,offers.length+' missions on offer')
  await closePage(stage,'KeyO')
  await win(stage)
  await lose(stage)
}
async function win(stage){
  const {hands}=stage,{goals}=await start(stage,'cooling'),{eye}=await stage.state()
  const [tower]=await stage.ask(()=>{
    const {eye}=__tour.run().player
    return __tour.structures('power','cooling').sort((a,b)=>Math.hypot(a.p[0]-eye.x,a.p[2]-eye.z)-Math.hypot(b.p[0]-eye.x,b.p[2]-eye.z))
  })
  const far=Math.hypot(tower.p[0]-eye[0],tower.p[2]-eye[2])
  stage.check(far<220,'it puts the player '+Math.round(far)+' m from the tower','at '+eye.map(Math.round))
  const card=(await stage.until(s=>s.cards.length,4,'',()=>__tour.screen()))?.cards.find(c=>/cool/i.test(c.title+c.text))
  stage.check(card?.clock,'the card says "'+card?.title+'", "'+card?.text+'", '+card?.clock,JSON.stringify(card??goals))
  await stage.shoot('begin')
  const {time}=await stage.state()
  await raze(stage,['power','cooling'],async()=>(await stage.ask(run)).result,150)
  const {result}=await stage.ask(run)
  await stage.shoot('result')
  stage.check(result?.medal>0,'won after '+Math.round((await stage.state()).time-time)+' s, medal '+result?.medal+', '+result?.points+' points',result?.why??'no result')
  const kept=await stage.ask(()=>({points:__tour.run().arena.career?.points??0,cards:__tour.screen().cards.map(c=>c.title+': '+c.text)}))
  stage.note(kept.points+' points in the career')
}
async function lose(stage){
  const {hands}=stage,{goals}=await start(stage,'neighbor')
  stage.note('second mission: '+goals.join(' / '))
  const hospital=()=>{
    const b=__tour.run().arena.city.towers.find(b=>/union hospital/i.test(b.name??''))
    return b?{p:[b.x,b.base+b.rows.length*3,b.z],floors:b.rows.length}:null
  }
  const target=await stage.ask(hospital)
  if(!stage.check(target,'the hospital is there'))return
  for(let i=0;i<5&&(await stage.ask(run)).id;i++){
    await hands.equip(4)
    await stage.until(()=>true,9,'',()=>__tour.run().arena.cooldowns[3]<=0)
    await hands.aim(target.p,100)
    await hands.fire(70)
    await stage.wait(3)
  }
  const {id,result}=await stage.ask(run)
  await stage.shoot('lost')
  stage.check(!id&&result&&!result.medal,'damage to the hospital loses it: "'+result?.why+'"',id?'it is still running':JSON.stringify(result))
  const {time}=await stage.state()
  await stage.wait(4)
  stage.check((await stage.state()).time>=time+4,'the city goes on')
}

// --- sandbox -------------------------------------------------------------------------
const facts=()=>{
  const {arena}=__tour.run(),{response:r,cars,crowd,rules}=arena
  return {level:r.level,units:r.units.length,driving:cars.filter(c=>c.speed&&!c.active&&!c.abandoned&&c.body).length,
    people:crowd.people.filter(a=>!a.dead).length,time:arena.time,changed:!!rules.choices.changed}
}
// How fast a fall gathers speed, in metres per second squared, from the height it takes:
// the player falls by the clock on the wall, also when the city is slower than that.
// Space takes off, and whoever flies weighs nothing: only after F does the player drop.
async function pull(stage){
  const {hands}=stage
  const drop=()=>{
    const {player}=__tour.run()
    return player.flying||player.grounded?null:{y:player.eye.y,speed:-player.velocity.y}
  }
  await stage.reachGround()
  // High enough that a slow machine still sees two metres of the fall.
  await hands.hold(['Space'],1800)
  // F keeps the upward speed. On the moon that climb alone can take five seconds.
  await hands.reach(s=>s.flying&&!s.grounded&&Math.abs(s.velocity[1])<.5,3000,'The player did not hover')
  await hands.press('KeyF')
  const from=await stage.until(null,2,'F did not end the flight',drop)
  const to=await stage.until(s=>from.y-s.y>2,3,'The player landed too early',drop)
  await stage.reachGround()
  return (to.speed**2-from.speed**2)/(2*(from.y-to.y))
}
export async function sandbox(stage){
  const {hands}=stage
  stage.need(await stage.ask(()=>!!__tour.run().arena.rules?.choices),'no switches')
  await hands.jumpTo(10.5,101.5)
  await stage.wait(1)
  const usual=await stage.ask(facts)
  await turn(stage,'stars-4')
  const three=await stage.until(f=>f.level===3&&f.units>0,25,'',facts)
  stage.check(three,'three stars bring '+three?.units+' units',JSON.stringify(await stage.ask(facts)))
  await turn(stage,'stars-1')
  stage.check(await stage.until(f=>!f.level,12,'',facts),'no stars any more')
  await turn(stage,'traffic-0')
  const empty=await stage.until(f=>!f.driving,8,'',facts)
  stage.check(empty,'the streets are empty of '+usual.driving+' cars',(await stage.ask(facts)).driving+' still drive')
  await stage.shoot('empty')
  await turn(stage,'traffic-2')
  const dense=await stage.until(f=>f.driving>usual.driving*1.15,40,'',facts),later=await stage.ask(facts)
  stage.check(dense,'dense traffic: '+later.driving+' cars instead of '+usual.driving,later.driving+' instead of '+usual.driving)
  const plain=await pull(stage)
  await turn(stage,'gravity-0')
  const moon=await pull(stage)
  stage.check(moon<plain*.3,'on the moon a fall gathers '+moon.toFixed(1)+' m/s in a second instead of '+plain.toFixed(1),
    moon.toFixed(1)+' and '+plain.toFixed(1)+' m/s')
  await openPage(stage,'KeyU')
  await stage.shoot('page')
  await pick(stage,'normal')
  await closePage(stage,'KeyU')
  const back=await stage.until(f=>!f.changed&&Math.abs(f.driving-usual.driving)<usual.driving*.25,30,'',facts),end=await stage.ask(facts)
  stage.check(back,'back to normal, '+end.driving+' cars',JSON.stringify(end))
  stage.check(await pull(stage)>plain*.7,'and with ordinary weight')
}
