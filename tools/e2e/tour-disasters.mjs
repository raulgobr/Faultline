// Earthquake, tornado and flood, each started from the sandbox page. What it says,
// what it does to houses, cars and people, that it ends, and what it costs.
import {closePage,cost,openPage,pick,priced} from './tour-page.mjs'

// `peak`: seconds after the start at which it is at its worst for the player.
const kinds={
  quake:{sign:'quakeStart',peak:8,over:50,rest:32},
  tornado:{sign:'tornadoStart',peak:24,over:110,rest:4},
  flood:{sign:'floodWarning',peak:36,over:175,rest:6}
}
const now=()=>{
  const {arena}=__tour.run(),a=arena.disasters?.active
  return a?{kind:a.kind,left:Number(a.left??0),power:Number(a.power??0),p:a.p?[a.p.x,a.p.y,a.p.z]:null}:{kind:null}
}
const water=()=>{
  const {arena:{flood:f},player:{eye}}=__tour.run()
  return f?{active:!!f.active,phase:String(f.phase??''),deep:Number(f.depthAt?.(eye.x,eye.z)??0)}:null
}
// Where to look: at the funnel, towards the sea that the wave comes from, else ahead.
async function face(stage,kind){
  const {hands}=stage
  if(kind==='tornado')return hands.follow(()=>{
    const p=__tour.run().arena.disasters.active?.p
    return p?[p.x,34,p.z]:null
  },null,150)
  if(kind==='flood')return hands.follow(()=>{
    const {arena:{flood},player:{eye}}=__tour.run(),f=flood?.field
    return f&&(f.dx||f.dz)?[eye.x-f.dx*60,3,eye.z-f.dz*60]:null
  },null,150)
}
const change=(a,b)=>({storeys:a.storeys-b.storeys,houses:a.houses-b.houses,wrecks:b.wrecks-a.wrecks,hurt:b.hurt+b.dead-a.hurt-a.dead,
  afraid:b.afraid-a.afraid,structures:b.structures-a.structures})
const told=c=>c.storeys+' storeys and '+c.houses+' whole houses gone, '+c.wrecks+' cars wrecked, '+c.hurt+' people hurt'

async function disaster(stage,kind){
  const {hands}=stage,{sign,peak,over,rest}=kinds[kind]
  stage.need(await stage.ask(()=>!!__tour.run().arena.disasters?.start),'no disasters')
  // On the pavement at the plaza, where the owner would stand.
  await hands.jumpTo(10.5,101.5)
  await stage.wait(1.5)
  const calm=await cost(stage,4),before=await stage.ask(()=>__tour.tally()),was=await stage.state(),{time}=was
  await openPage(stage,'KeyU')
  await pick(stage,kind)
  await closePage(stage)
  const first=await stage.until(list=>list.length,8,'',([time,sign])=>__tour.since(time,sign),[time,sign])
  stage.must(first,'it begins')
  const says=await stage.until(s=>s.cards.length,4,'',()=>__tour.screen())
  const notes=(await stage.events(time,'notice')).map(e=>e.text).filter(Boolean)
  stage.check(notes.length||says?.news.length,'warning: '+[...notes,...(says?.cards??[]).map(c=>c.title+' '+c.clock+' '+c.text)].join(' / '),'no words on the screen')
  await stage.until(()=>false,Math.max(.5,peak-5-((await stage.state()).time-first[0].t)),'')
  await face(stage,kind)
  await stage.shoot('coming')
  const wild=await cost(stage,5,async()=>{
    await stage.wait(2.5)
    await face(stage,kind)
    await stage.wait(2.5)
  })
  await stage.shoot('height')
  await worst(stage,kind,before)
  stage.note('calm '+priced(calm)+', during '+priced(wild))
  stage.check(wild.cpu<calm.cpu*2.6+6,'it stays playable',wild.cpu+' ms a picture against '+calm.cpu)
  await ending(stage,kind,{before,over,rest,start:first[0].t})
  await blameless(stage,was)
}
// Nobody has fired a shot, so nothing of this may count for the player.
async function blameless(stage,was){
  const {score,level,counts,alarm}=await stage.state()
  const paid=Object.entries(counts).map(([kind,n])=>[kind,n-(was.counts[kind]??0)]).filter(([,n])=>n>0).map(([kind,n])=>n+' '+kind)
  stage.check(score-was.score<1&&!level,'nobody blames the player for it',Math.round(score-was.score)+' damage points and '+level+' stars for the player: '+paid.join(', ')+
    (alarm?'; first report after '+alarm.t.toFixed()+' s, '+alarm.amount+' from '+alarm.from:''))
}
async function worst(stage,kind,before){
  if(kind==='flood'){
    const w=await stage.until(w=>w?.deep>1,14,'',water)
    stage.check(w,'the water stands '+(w?.deep.toFixed(1)??0)+' m deep where the player is')
    await stage.wait(5)
    await stage.shoot('water')
  }
  if(kind==='tornado')await funnel(stage)
  const c=change(before,await stage.ask(()=>__tour.tally()))
  stage.note('at its height: '+told(c)+', '+c.afraid+' more are afraid')
}
// The whole of it, from a place in the air where no house stands before it.
async function funnel(stage){
  const {hands}=stage,held=await stage.ask(()=>__tour.run().arena.disasters.run?.catch?.count??null)
  if(held!==null)stage.note(held+' things in the air')
  const from=await stage.ask(()=>{
    const p=__tour.run().arena.disasters.active?.p
    if(!p)return null
    for(const r of [140,110,180])for(let i=0;i<16;i++){
      const x=p.x+Math.sin(i*Math.PI/8)*r,z=p.z+Math.cos(i*Math.PI/8)*r
      if([12,30,60].every(y=>__tour.clear([x,70,z],[p.x,y,p.z],16)))return [x,z]
    }
    return null
  })
  if(!from)return stage.note('no free view of the funnel')
  await hands.jumpTo(...from,'air')
  await face(stage,'tornado')
  await stage.shoot('funnel')
}
async function ending(stage,kind,{before,over,rest,start}){
  const {hands}=stage
  const ended=await stage.until(a=>!a.kind,over,'',now)
  const {time,armor}=await stage.state()
  stage.check(ended,'it ends after '+Math.round(time-start)+' s','still going after '+Math.round(time-start)+' s')
  await stage.wait(rest)
  const c=change(before,await stage.ask(()=>__tour.tally()))
  stage.check(c.storeys>0||kind==='flood','damage: '+told(c),told(c))
  stage.check(c.wrecks>0||c.hurt>0||c.storeys>0,'it leaves traces')
  if(kind==='flood'){
    const w=await stage.ask(water)
    stage.check(!(w?.deep>.15),'the water is gone','still '+w?.deep.toFixed(1)+' m')
  }
  stage.check(armor>0,'the player lives')
  await hands.jumpTo(3,96,'air')
  await hands.face(-.335,-.35,150)
  await stage.shoot('after')
  const life=await lifeAround(stage)
  // Walkers return as soon as the street dries. The first cars may still be waiting.
  const active=life.walking&&(kind==='flood'||life.driving)
  stage.check(active,'the city goes on, '+life.driving+' of '+life.cars+' cars drive, '+life.walking+' of '+life.people+' people walk')
  if(kind!=='flood')return
  // The water takes every car around the player. They are towed, and the drivers come
  // back within two and a half minutes, see flood-tow.js.
  await stage.wait(90)
  const later=await lifeAround(stage),count=later.driving+' of '+later.cars+' cars drive'
  stage.check(later.driving>Math.max(8,later.cars*.12),'the traffic comes back, '+count,'only '+count+' long after the flood')
}
// Who gets on within eight seconds, among those around the player.
async function lifeAround(stage){
  await stage.ask(()=>__tour.mark(160))
  await stage.wait(8)
  return stage.ask(()=>__tour.moved())
}
export const disasterChapters=Object.fromEntries(Object.keys(kinds).map(kind=>[kind,stage=>disaster(stage,kind)]))
