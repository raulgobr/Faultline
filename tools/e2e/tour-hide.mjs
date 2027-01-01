// Vanishing has a price as long as somebody looks: eight seconds, which come back in
// forty. A jump on the map takes all of them at once. Whom nobody sees, or nobody hunts,
// may stay away for as long as he likes.
import {corner,view} from './tour-looks.mjs'

const FULL=8,REFILL=40    // seconds
const LONG=FULL+1.5       // longer than anybody who is seen could stay away
const COMES=30            // seconds until the first of them sees the player
const DOUBT=3.5           // seconds after a return until he counts as out of their sight

// --- asked inside the page ---------------------------------------------------------------

// The charge, whether anybody looks, and what the player reads of it.
export const veil=()=>{
  const {arena,player}=__tour.run(),{cloak:c,response:r}=arena
  const read=id=>{
    const node=document.getElementById(id)
    return !node||node.hidden?'':node.textContent.replace(/\s+/g,' ').trim()
  }
  return {time:arena.time,gone:!!player.vanished,left:c.left,counting:!!c.counting,jumpIn:c.jumpIn,watched:!!r.watched,
    meter:read('cloak'),button:read('jump'),ready:!document.getElementById('jump').disabled,news:__tour.news().map(n=>n.text).join(' + ')}
}
// The first number of a text, in seconds.
export const seconds=text=>Number(text.match(/\d+(?:\.\d+)?/)?.[0]??NaN)
// The display in every look at it: down from the full charge to the last second, never up.
export const counts=list=>list.length>3&&list[0]>=FULL-1&&list.at(-1)<=1&&list.every((n,i)=>n<=FULL&&!(n>list[i-1]))

// --- the chapter -------------------------------------------------------------------------

async function press(stage,gone){
  await stage.hands.press('KeyV')
  return stage.until(v=>v.gone===gone,1.5,'',veil)
}
async function seen(stage){
  await stage.stars(2)
  return stage.until(v=>v.watched,COMES,'Nobody saw the player for '+COMES+' s',veil)
}

export async function hide(stage){
  stage.need(await stage.ask(()=>!!__tour.run().arena.cloak),'hiding costs nothing')
  await stage.hands.jumpTo(...corner)
  await stage.hands.face(view.yaw,view.pitch)
  await free(stage)
  await inSight(stage)
  await jump(stage)
  await outOfSight(stage)
}
// Away without stars for longer than the charge would last, and nothing of it is used.
async function free(stage){
  const away=await press(stage,true)
  stage.must(away,'V hides the player')
  const end=await stage.until(v=>!v.gone||v.time-away.time>LONG,LONG+1,'',veil)
  stage.check(end?.gone&&end.left===FULL&&!end.counting,'without stars it lasts longer than '+FULL+' s and costs nothing',JSON.stringify(end))
  await press(stage,false)
}
async function inSight(stage){
  await seen(stage)
  const away=await press(stage,true),meter=[]
  stage.must(away?.counting,'seen by them, V uses up the charge',JSON.stringify(away))
  await stage.shoot('counting')
  const back=await stage.until(v=>{
    if(v.gone)meter.push(seconds(v.meter))
    return !v.gone
  },LONG,'They did not see the player again',veil)
  const lasted=back.time-away.time
  stage.check(Math.abs(lasted-FULL)<.5,'after '+lasted.toFixed(1)+' s they see him again')
  stage.check(counts(meter),'the display counts from '+meter[0]+' to '+meter.at(-1),meter.filter((n,i)=>n!==meter[i-1]).join(' '))
  const told=await stage.until(v=>/visible again/i.test(v.news),2,'',veil)
  await stage.shoot('back')
  stage.check(told,'and he is told "'+told?.news+'"','"'+(await stage.ask(veil)).news+'"')
  const again=await press(stage,true),{news}=await stage.ask(veil)
  stage.check(!again&&seconds(news)>0,'a second V is refused with "'+news+'"',JSON.stringify(again??news))
  // The way back to the plaza is a jump as well.
  await stage.hands.press('KeyR')
  const home=await stage.ask(veil)
  stage.check(Math.abs(seconds(home.news)-home.jumpIn)<1.5,'and so is R, with "'+home.news+'"',JSON.stringify(home))
}
// To another district, seen and with an empty charge. A tree or a passing car can take the
// player out of their sight for a moment. Then the jump is free, so what the button does is
// compared with that in every look at it.
async function jump(stage){
  const {hands}=stage
  await seen(stage)
  await hands.openMap()
  await hands.click('[data-map-region="hills"]')
  const shut=await stage.ask(veil),looks=[]
  await stage.shoot('map')
  stage.check(!shut.ready&&Math.abs(seconds(shut.button)-shut.jumpIn)<1.5,'the map says "'+shut.button+'"',JSON.stringify(shut))
  const open=await stage.until(v=>{
    looks.push(v)
    return v.watched&&v.left===FULL&&v.ready
  },REFILL+FULL+2,'',veil)
  stage.must(open?.ready,'seen and with the full charge the jump works',JSON.stringify(looks.at(-1)))
  // The button follows a moment later than the charge, so one look says nothing.
  const waited=open.time-shut.time,free=looks.filter(v=>!v.watched)
  const wrong=looks.filter((v,i)=>v.watched&&looks[i-1]?.watched&&v.ready&&v.left<FULL)
  stage.check(Math.abs(waited-REFILL*(1-shut.left/FULL))<1.5,'after '+waited.toFixed(0)+' s',waited.toFixed(1)+' s, with '+shut.left+' left at first')
  stage.check(!wrong.length,'and never before, while they see him',wrong.length+' of '+looks.length+' looks, '+JSON.stringify(wrong[0]))
  stage.note(Math.round(100*free.length/looks.length)+' % of the time nobody saw him, and it would have been free')
  await hands.reappear('street')
  const there=await stage.ask(veil)
  stage.check(there.left<1,'the jump takes the whole charge','left '+there.left)
}
// Nobody knows where he is now. So he may vanish, although hardly anything is left.
async function outOfSight(stage){
  await stage.wait(DOUBT)
  const away=await press(stage,true)
  await stage.wait(FULL/2)
  const now=await stage.ask(veil)
  stage.check(away&&now.gone&&!now.counting,'out of their sight V still hides him',JSON.stringify(now))
}
