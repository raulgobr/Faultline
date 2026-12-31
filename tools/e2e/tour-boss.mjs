// The seventh star: Goliath rises from the harbour, walks to the player, can be
// hurt at the place that the lock shows, and leaves the city again as a wreck.
import {writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {Sight,film} from './tour-boss-sight.mjs'
import {closePage,cost,openPage,pick,priced} from './tour-page.mjs'

const goliath=()=>{
  const {arena:{boss:b,response:r},player:{eye}}=__tour.run()
  return b&&{state:b.state,p:[b.p.x,b.p.y,b.p.z],hp:b.hp,maxHp:b.maxHp,far:Math.hypot(b.p.x-eye.x,b.p.z-eye.z),mark:b.target?[b.mark.p.x,b.mark.p.y,b.mark.p.z]:null,level:r.level}
}
export async function boss(stage){
  const {hands}=stage
  stage.need(await stage.ask(()=>!!__tour.run().arena.boss?.summon),'no seventh star')
  await hands.jumpTo(10.5,101.5)
  await stage.wait(1)
  const calm=await cost(stage,3),{time}=await stage.state()
  await openPage(stage,'KeyU')
  await pick(stage,'stars-8')
  await closePage(stage,'KeyU')
  stage.check(await stage.until(s=>s.level===7,14,''),'seven stars',(await stage.state()).level+' stars')
  const came=await stage.until(b=>b.state!=='away',20,'',goliath)
  stage.must(came,'Goliath comes')
  const notes=(await stage.events(time,'notice')).map(e=>e.text)
  stage.check(notes.includes('Goliath'),'and is announced',notes.join(', '))
  await hands.jumpTo(10.5,101.5,'roof')
  await meet(stage,{calm,time})
}
async function meet(stage,{calm,time}){
  const {hands}=stage,seen=await stage.ask(goliath)
  await stage.until(b=>b.state==='hunt',14,'',goliath)
  await hands.follow(()=>{const {boss:b}=__tour.run().arena;return [b.p.x,b.p.y,b.p.z]},null,150)
  await stage.shoot('rises')
  const sight=new Sight(stage)
  await sight.start()
  const near=await approach(stage,sight),now=await stage.ask(goliath)
  stage.check(near,'it walks up to the player, from '+Math.round(seen.far)+' to '+Math.round(now.far)+' m','still '+Math.round(now.far)+' m away')
  await hands.follow(()=>{const {boss:b}=__tour.run().arena;return [b.p.x,b.p.y+4,b.p.z]},null,150)
  await stage.shoot('near')
  const fought=await cost(stage,4)
  stage.note('calm '+priced(calm)+', with it '+priced(fought))
  await fight(stage,time,sight)
}
// The eyes stay on it while it comes.
async function approach(stage,sight){
  const {time}=await stage.state()
  for(;;){
    const b=await stage.ask(goliath),{time:now}=await stage.state()
    if(b.far<105)return true
    if(now>time+70)return false
    await stage.hands.aim(b.p,60).catch(()=>{})
    await sight.look()
    await stage.wait(.5)
  }
}
async function fight(stage,time,sight){
  const {hands}=stage,from=await stage.ask(goliath)
  await hands.equip(1)
  let low=from.hp
  for(let i=0;i<150;i++){
    const b=await stage.ask(goliath)
    if(b.state==='falling'||b.state==='wreck'||b.state==='away')break
    low=Math.min(low,b.hp)
    if(b.mark){
      await hands.aim(b.mark,30).catch(()=>{})
      await hands.fire(70)
    }
    if(i===30)await stage.shoot('fight')
    await sight.look()
    await stage.wait(.42)
  }
  stage.note(sight.report())
  if(film)writeFileSync(join(stage.out,'sight.json'),JSON.stringify(sight.looks))
  const b=await stage.ask(goliath),{armor}=await stage.state()
  stage.check(low<from.hp*.97,'bolts hurt it, '+Math.round(100*low/from.maxHp)+' % left','unhurt')
  stage.check(armor>0,'the player lives, armour '+Math.round(armor))
  const outs=(await stage.events(time,'disabled')).length
  if(outs)stage.note('knocked out '+outs+' times and set back over the plaza')
  const events=await stage.ask(time=>['bossStep','bossCharge','bossFire','bossFall'].map(kind=>kind+' '+__tour.since(time,kind).length).join(', '),time)
  stage.note(events)
  if(stage.check(b.state==='falling'||b.state==='wreck','it can be brought down','state '+b.state+', '+Math.round(b.hp)+' of '+b.maxHp)){
    await hands.aim([b.p[0],4,b.p[2]],100)
    await stage.wait(5)
    await stage.shoot('wreck')
    stage.note((await stage.state()).level+' stars afterwards')
  }
  await openPage(stage,'KeyU')
  await pick(stage,'normal')
  await closePage(stage,'KeyU')
}
