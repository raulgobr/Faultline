// The hunt lives on the lines of the city. Without the radar, the dome and the radio mast of
// Fort Calder no tank and no helicopter comes any more, and once most of its tanks are gone
// Cinder Point feeds only half as many. One line of news says so, and the line under
// the stars names the cause. The words here are those of the order, not those of the game.
import {DIFFICULTIES} from '../../src/game/difficulty.js'
import {corner} from './tour-looks.mjs'

const FORT={id:'command',place:'Fort Calder',news:'Fort Calder is silent: No more tanks or helicopters',cause:'No tanks: Fort Calder is down'}
// Half of a single tank is none, and then the line has to say so.
const ARMY=DIFFICULTIES.easy.waves,half=(stars,kind)=>Math.floor(ARMY[stars].counts[kind]/2)
const WORKS={id:'fuel',place:'Cinder Point',news:'Cinder Point burns: Half as many tanks come, and late',cause:(half(4,'tank')?'Few':'No')+' tanks: the refinery burns'}
// From here one sees all three of them. Each has a part that the fort cannot do without, and
// a place where a rock brings that down.
const overFort=[-715,-300]
const steel=[['Search radar','dish',[-752,.4,-377]],['Radome','ball',[-748,7.1,-262]],['Radio mast','m5',[-745,6,-212]]]
const overWorks=[-640,350]
const ALL=14              // seconds in which everybody has been called, one a second
const REASON=7            // seconds for which a star may first say why it came
const FALL=3.5            // seconds until the rocks are down and what they hit has fallen
const ROUNDS=14           // of meteors, more than the refinery ever needs

// --- asked inside the page ---------------------------------------------------------------

// What feeds the hunt, and the line under the stars.
export const hunt=()=>{
  const {lines,level}=__tour.run().arena.response
  return {level,hearts:lines.hearts.map(({id,name,dead,share})=>({id,name,dead:!!dead,share})),answer:__tour.screen().answer}
}
// Whom they have sent out since then, as the number of each kind.
export const called=time=>__tour.firsts.filter(u=>u.t>time).reduce((sum,{kind})=>({...sum,[kind]:(sum[kind]??0)+1}),{})
// Sends home every tank that came for an earlier star, as a lower difficulty does. By itself
// one that is still on its way comes first and looks round, and that takes over a minute.
export const sendHome=()=>{
  for(const u of __tour.run().arena.response.units)if(u.kind==='tank'&&!u.leaving)Object.assign(u,{leaving:true,recalled:true,fired:0})
}
// Whether that part of a structure at the fort is down.
export const fallen=([name,part])=>!__tour.run().arena.structures.list.find(s=>s.area==='fort'&&s.name===name).ids.get(part).standing
// How much of the refinery is gone, and the tank with most others around it that are still
// whole: a point on its wall.
export const fullest=()=>{
  const {vessels,gone}=__tour.run().arena.refinery,whole=v=>!v.state,around=v=>v.near.filter(n=>whole(n.to)).length
  const [v]=vessels.filter(whole).sort((a,b)=>around(b)-around(a))
  return {gone,of:vessels.length,p:v?[v.p.x,v.p.y+Math.min(6,v.top*.5),v.p.z]:null}
}

// --- the chapters ------------------------------------------------------------------------

export const list=sum=>Object.entries(sum).map(([kind,n])=>n+' '+kind).join(', ')||'nobody'
async function meteor(stage,p){
  const {hands}=stage
  await hands.equip(4)
  await stage.until(()=>true,8,'',()=>__tour.run().arena.cooldowns[3]<=0)
  await hands.aim(p,150)
  await hands.fire(70)
}
// The news that a heart is dead: word by word on the screen, and told only once.
async function report(stage,heart,since){
  const shown=await stage.until(news=>news.some(n=>n.text===heart.news),15,'',()=>__tour.news())
  await stage.shoot('news')
  const {hearts}=await stage.ask(hunt),it=hearts.find(h=>h.id===heart.id)
  stage.check(it?.dead&&it.name===heart.place,heart.place+' feeds the hunt no longer','the hearts are '+JSON.stringify(hearts))
  const told=(await stage.events(since,'notice')).map(e=>e.sub?e.text+': '+e.sub:e.text)
  stage.check(shown&&told.filter(text=>text===heart.news).length===1,'one line says "'+heart.news+'"','told was "'+told.join('", "')+'"')
}
// A star whose usual unit is missing names the cause in place of it, once nobody is left who
// came before. Everybody finds the player in the middle of the city, and without stars the
// way there costs nothing. Returns all who come for that star and for the next one.
async function hunted(stage,heart){
  await stage.stars(0)
  await stage.hands.jumpTo(...corner)
  await stage.ask(sendHome)
  const {time}=await stage.state()
  await stage.stars(4)
  const shown=await stage.until(h=>h.answer===heart.cause,REASON+3,'',hunt)
  await stage.shoot('cause')
  stage.check(shown,'under the stars stands "'+heart.cause+'"','it says "'+(await stage.ask(hunt)).answer+'"')
  await stage.stars(5)
  await stage.wait(ALL)
  return stage.ask(called,time)
}

export async function lines(stage){
  const {hands}=stage
  stage.need(await stage.ask(()=>!!__tour.run().arena.response.lines),'the hunt has no lines')
  const {time}=await stage.state()
  await stage.stars(4)
  const before=await stage.until(sum=>sum.tank&&sum.helicopter,ALL,'',called,time)
  stage.must(before,'four stars bring '+list(before??{}),list(await stage.ask(called,time)))
  await hands.jumpTo(...overFort,'air')
  await stage.shoot('fort')
  const since=(await stage.state()).time
  for(const [name,part,p] of steel){
    let down=false
    for(let round=0;round<3&&!down;round++){
      await meteor(stage,p)
      down=await stage.until(null,FALL,'',fallen,[name,part])
    }
    stage.must(down,'the '+name.toLowerCase()+' is down')
  }
  await report(stage,FORT,since)
  // The rocks may have hit parked trucks as well, and then fewer of those come.
  const after=await hunted(stage,FORT)
  stage.check(!after.tank&&!after.helicopter&&Object.keys(after).length,'five stars bring '+list(after)+', no tank and no helicopter','they bring '+list(after))
}

export async function fuel(stage){
  const {hands}=stage
  stage.need(await stage.ask(()=>!!__tour.run().arena.response.lines),'the hunt has no lines')
  // Nobody hunts yet, so nobody is called before the tanks burn.
  await hands.jumpTo(...overWorks,'air')
  const {time}=await stage.state(),left=()=>stage.ask(fullest)
  let works=await left()
  for(let round=0;round<ROUNDS&&works.p&&works.gone<works.of*.6;round++){
    await meteor(stage,works.p)
    if(round===3)await stage.shoot('fire')
    await stage.until(w=>w.gone>=w.of*.6,5,'',fullest)
    works=await left()
  }
  const burnt=(await stage.state()).time
  stage.must(works.gone>=works.of*.6,works.gone+' of '+works.of+' tanks are gone after '+Math.round(burnt-time)+' s')
  await report(stage,WORKS,time)
  const sent=await hunted(stage,WORKS),{counts}=ARMY[5],most=kind=>(sent[kind]??0)<=Math.ceil(counts[kind]/2)
  stage.check(sent.tank===half(5,'tank')&&most('apc')&&most('truck'),
    'five stars bring '+list(sent)+', half as many tanks as '+counts.tank,'they bring '+list(sent))
}
