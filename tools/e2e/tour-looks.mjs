// Light and weather: the key G through all five looks, seen from the pavement at
// the plaza. Rain has to fall, night has to be dark but not black, and a storm
// brings lightning.
import {clarity} from './tour-image.mjs'

const NAMES=['day','gold','rain','night','storm']
export const corner=[10.5,101.5],view={yaw:-.335,pitch:.1}
const sky=()=>{
  const {arena}=__tour.run(),{look,weather:w}=arena
  return {look:typeof look==='string'?look:look?.id,rain:Number(w?.rain??0),wind:Number(w?.wind?.length?.()??w?.wind??0)}
}
async function see(stage,name){
  await stage.hands.face(view.yaw,view.pitch,120)
  await stage.wait(name==='rain'||name==='storm'?6:2.5)
  const {image}=await stage.shoot(name),{mean,contrast}=clarity(image,[0,.05,1,.8])
  return {...await stage.ask(sky),mean:Math.round(mean),contrast:Math.round(contrast)}
}
export async function looks(stage){
  const {hands}=stage,seen={}
  await hands.jumpTo(...corner)
  for(const name of NAMES){
    await hands.chooseLook(name)
    const now=await stage.until(s=>s.look===name,3,'',sky)
    if(!stage.check(now,'G shows '+name,(await stage.ask(sky)).look))continue
    seen[name]=await see(stage,name)
    if(name==='storm')await storm(stage)
  }
  await hands.chooseLook('day')
  stage.check(await stage.until(s=>s.look==='day',3,'',sky),'and comes back to the day')
  const {day,night,storm:wild,rain}=seen
  stage.note('brightness '+Object.entries(seen).map(([name,s])=>name+' '+s.mean).join(', '))
  if(day&&night)stage.check(night.mean<day.mean*.6&&night.mean>9,'night is dark but not black',night.mean+' against '+day.mean)
  if(wild)stage.check(wild.rain>.3,'the storm brings rain','rain '+wild.rain)
  if(day)stage.check(!day.rain,'a clear day is dry','rain '+day.rain)
  if(rain)stage.note('after rain: rain '+rain.rain.toFixed(1))
}
async function storm(stage){
  const {time}=await stage.state()
  const flash=await stage.until(list=>list.length,30,'',time=>__tour.since(time-6,'thunder','lightning'),time)
  if(stage.check(flash,'lightning in the storm','none for 30 s'))await stage.shoot('lightning')
}
