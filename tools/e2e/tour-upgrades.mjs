// Points of the career: destroy something, buy better cooling for the machine gun,
// fire it, and find points and purchase again after the page was loaded anew.
import {closePage,openPage,pick} from './tour-page.mjs'

// `open` is the haul, which can be spent only once the last star is gone.
const career=()=>{
  const {career,perks,haul}=__tour.run().arena
  return {points:Math.floor(career?.points??0),open:haul?.worth??0,level:career?.level('barrel')??0,heat:perks?.heat??1}
}
const price=()=>{
  const card=document.querySelector('#console-body [data-id="buy-barrel"]')?.closest('.tab-card')
  const node=[...card?.querySelectorAll('.tab-note b')??[]][0]
  return {price:Number(node?.textContent.replace(/\D/g,'')??0),words:card?.textContent.replace(/\s+/g,' ').trim()??''}
}
// The highest house in sight that still stands, not too close.
const prey=()=>{
  const {arena,player:{eye}}=__tour.run()
  const b=arena.city.towers.filter(b=>b.rows.length>5&&!b.front).map(b=>({b,d:Math.hypot(b.x-eye.x,b.z-eye.z)}))
    .filter(({d})=>d>45&&d<170).sort((a,b)=>b.b.rows.length-a.b.rows.length)[0]?.b
  return b?{index:b.index,p:[b.x,b.base+Math.min(b.top-b.base,14),b.z],top:[b.x,b.top-1,b.z]}:null
}
async function earn(stage,wanted,seconds){
  const {hands}=stage,{time}=await stage.state(),enough=({points,open})=>points+open>=wanted
  for(let i=0;!enough(await stage.ask(career))&&(await stage.state()).time<time+seconds;i++){
    const target=await stage.ask(prey)
    if(!target)break
    await hands.equip(4)
    await stage.until(()=>true,9,'',()=>__tour.run().arena.cooldowns[3]<=0)
    await hands.aim(i%2?target.top:target.p,80)
    await hands.fire(70)
    await hands.equip(1)
    await hands.aim(target.p)
    await hands.fire(0,()=>stage.wait(1.4))
  }
  // The chapter about the haul shakes the stars off as a player does.
  await stage.stars(0)
  return await stage.until(c=>!c.open&&c.points>=wanted,4,'',career)??stage.ask(career)
}
// Rounds until the barrel is too hot, with the trigger held down.
async function burst(stage){
  const {hands}=stage
  await hands.equip(5)
  await hands.face((await stage.state()).yaw,.35)
  await stage.until(cold=>cold,9,'',()=>__tour.run().arena.heat<.01)
  const {time}=await stage.state()
  await hands.fire(0,()=>stage.until(hot=>hot,20,'',()=>__tour.run().arena.overheat>0))
  return (await stage.events(time,'auto')).length
}
async function reload(stage){
  await stage.driver.open(await stage.ask(()=>location.href))
  await stage.wall(()=>stage.ask(()=>window.__e2e?.menuAt).catch(()=>0),25,'The title screen did not appear')
  await stage.hands.click('[data-command="free"]')
  await stage.wall(()=>stage.ask(()=>window.__e2e.playAt&&window.__tour.state()?.time>0),60,'No city after loading again')
  await stage.hands.capture(-.1)
}
export async function upgrades(stage){
  stage.need(await stage.ask(()=>!!__tour.run().arena.career?.buy),'no upgrades')
  const from=await stage.ask(career)
  await openPage(stage,'KeyI')
  const offer=await stage.ask(price)
  await closePage(stage,'KeyI',-.2)
  const rich=await earn(stage,offer.price,75)
  stage.check(rich.points>from.points,'destruction earned '+(rich.points-from.points)+' points','still '+rich.points)
  if(!stage.check(rich.points>=offer.price,'enough for the '+offer.price+' of the first upgrade',rich.points+' points after 75 s'))return
  const plain=await burst(stage)
  await openPage(stage,'KeyI')
  await stage.shoot('page')
  await pick(stage,'buy-barrel')
  const bought=await stage.ask(career)
  await stage.shoot('bought')
  await closePage(stage,'KeyI')
  stage.must(bought.level===from.level+1,'bought: level '+bought.level+', '+bought.points+' points left','level '+bought.level)
  const cooler=await burst(stage)
  stage.check(cooler>plain,'the barrel now lasts '+cooler+' rounds instead of '+plain,cooler+' rounds, before '+plain)
  // What burns goes on paying, so the points are those of the last moment.
  const {points}=await stage.ask(career)
  await reload(stage)
  const again=await stage.ask(career)
  stage.check(again.level===bought.level&&Math.abs(again.points-points)<400,'level '+again.level+' and '+again.points+' points are still there after loading',
    'level '+again.level+' and '+again.points+' points')
  stage.check(again.heat<1,'and the upgrade works in the new city','heat '+again.heat)
}
