// The switches of the free sandbox, on the page behind U.
import {closePage,openPage,pick,turn} from './tour-page.mjs'

const facts=()=>{
  const {arena}=__tour.run(),{response:r,cars,crowd,rules}=arena
  return {level:r.level,units:r.units.length,driving:cars.filter(c=>c.speed&&!c.active&&!c.abandoned&&c.body).length,
    people:crowd.people.filter(a=>!a.dead).length,time:arena.time,changed:!!rules.choices.changed}
}
// Seconds that a jump lasts. A short press of Space jumps, only a longer one takes off.
async function hop(stage){
  const {hands}=stage
  await stage.reachGround()
  const {time}=await stage.state()
  await hands.press('Space',60)
  await stage.until(s=>!s.grounded,2,'Space did not jump')
  return (await stage.until(s=>s.grounded,20,'The player never came down')).time-time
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
  const plain=await hop(stage)
  await turn(stage,'gravity-0')
  const moon=await hop(stage)
  stage.check(moon>plain*2,'on the moon a jump lasts '+moon.toFixed(1)+' s instead of '+plain.toFixed(1),moon.toFixed(1)+' and '+plain.toFixed(1)+' s')
  await openPage(stage,'KeyU')
  await stage.shoot('page')
  await pick(stage,'normal')
  await closePage(stage,'KeyU')
  const back=await stage.until(f=>!f.changed&&Math.abs(f.driving-usual.driving)<usual.driving*.25,30,'',facts),end=await stage.ask(facts)
  stage.check(back,'back to normal, '+end.driving+' cars',JSON.stringify(end))
  stage.check(await hop(stage)<plain*1.5,'and with ordinary weight')
}
