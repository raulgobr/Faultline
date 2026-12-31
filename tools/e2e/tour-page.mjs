// The pages behind O, I and U, used as a player does: a key opens them, the mouse
// clicks a button, the key again leads back. And what a while in the city costs.
import {findPage,mainThreadMs} from './cpu.mjs'

const open=()=>!!document.getElementById('console')?.open
const button=id=>'#console-body [data-id="'+id+'"]'

export async function openPage(stage,key){
  await stage.hands.press(key)
  await stage.wall(()=>stage.ask(open),5,'The key '+key.at(-1)+' opened no page')
}
export async function pick(stage,id){
  const ready=await stage.ask(selector=>{
    const node=document.querySelector(selector)
    return node?!node.disabled:null
  },button(id))
  if(ready===null)throw Error('The page has no button '+id)
  if(!ready)throw Error('The button '+id+' cannot be pressed')
  await stage.hands.click(button(id))
}
// Back in the city, with the mouse caught again. A button may have closed the page.
export async function closePage(stage,key=null,pitch=0){
  if(key)await stage.hands.press(key)
  await stage.wall(async()=>!await stage.ask(open),5,'The page did not close')
  await stage.hands.capture(pitch)
}
// Some switches of the sandbox, one after the other on the same page.
export async function turn(stage,...ids){
  await openPage(stage,'KeyU')
  for(const id of ids)await pick(stage,id)
  await closePage(stage,'KeyU')
}

// Milliseconds on the processor for each picture, while `during` runs or for some
// seconds of the city. Other programs hardly change that. `fps` they do.
export async function cost(stage,seconds,during){
  stage.page??=findPage(stage.driver.pid)
  const read=async()=>{
    const [frames,now,time]=await stage.ask(()=>[__tour.frames,performance.now(),__tour.run().arena.time])
    return {frames,now,time,ms:mainThreadMs(stage.page)}
  }
  const a=await read()
  await (during?during():stage.wait(seconds))
  const b=await read(),frames=Math.max(1,b.frames-a.frames)
  return {cpu:Math.round((b.ms-a.ms)/frames*10)/10,fps:Math.round(frames*1000/(b.now-a.now)),
    speed:Math.round((b.time-a.time)*100000/(b.now-a.now))}
}
export const priced=c=>c.cpu+' ms a picture ('+c.fps+' fps, city at '+c.speed+' %)'
