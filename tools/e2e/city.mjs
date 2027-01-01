// What the play test asks of the running city, and what it lets happen there, because nobody
// wants to wait a quarter of an hour for it. Every function runs in the page, so it may use
// nothing of this file, only window.__tour, and returns plain data.

// --- districts and their lines ---------------------------------------------------
export const districts=()=>{
  const {arena:{districts:d,response:r},player:{eye}}=__tour.run()
  return {down:d.down,here:d.at(eye.x,eye.z)?.id??null,hides:d.hides(eye),watched:r.watched,level:r.level,
    list:d.list.map(({id,name,down,needs,lines})=>({id,name,down,needs,lines:lines.map(({id,state})=>({id,state}))}))}
}
// Cuts lines of a district where the player stands, as if he had hit them.
export const cut=([id,...lines])=>{
  const {arena,player:{eye}}=__tour.run()
  return lines.filter(line=>arena.districts.cut(id,line,eye)).length
}
// One line after the other goes until so many districts are down.
export const fell=count=>{
  const d=__tour.run().arena.districts
  for(const {id,lines} of d.list)for(const line of lines)if(d.down<count)d.cut(id,line.id)
  return d.down
}
// What the card on the screen says, and whether it is on the screen.
export const card=()=>{
  const c=__tour.run().arena.goal?.card
  return c?{title:c.title,text:c.text??'',lamps:(c.lamps??[]).map(({id,state})=>({id,state})),shown:__e2e.says(c.title)}:null
}
// The places that the first lesson marks, while it is on.
export const lesson=()=>{
  const {firstTarget:f}=__tour.run().arena,marks=[]
  if(f?.active)f.marks?.(({x,y,z})=>marks.push([x,y,z]))
  return marks
}
// A van comes some four minutes after the cut. This lets the time pass for the cut lines.
export const later=seconds=>{
  for(const {lines} of __tour.run().arena.districts.list)for(const line of lines)if(line.state==='cut')line.since-=seconds
  return true
}
export const vans=()=>(__tour.run().arena.repairs?.vans??[]).map(({p,line,state})=>({p:[p.x,p.y,p.z],line:line?.id??line,state}))

// --- operations ---------------------------------------------------------------------
// The operation of each district that still stands, and where it should be offered: where the
// mission puts its scene, or else the middle of the district.
export const operations=()=>{
  const {arena}=__tour.run(),{missions,districts:{list}}=arena,known=missions.offers?.()??[]
  return list.filter(d=>!d.down&&d.operation).map(({operation,name,box:{left,right,top,bottom}})=>{
    const {mission,state}=known.find(o=>o.mission.id===operation)??{}
    const scene=state==='ready'?mission.scene?.(mission.find(arena),arena):null
    return {id:operation,district:name,p:scene?[scene.x,scene.z]:[(left+right)/2,(top+bottom)/2]}
  })
}
// What is offered here, and which one runs.
export const offered=()=>{
  const {missions}=__tour.run().arena,{offer,run}=missions
  return {text:offer?.text??'',run:run?.mission?.title??''}
}
// Nobody waits for its end.
export const drop=()=>{
  __tour.run().arena.missions.giveUp?.()
  return true
}

// --- the end of a run --------------------------------------------------------------
export const ending=()=>{
  const {arena,player}=__tour.run(),{ending:e,boss,score,response}=arena
  return {state:e?.state??'',goliath:boss?.state??'',hp:boss?.hp??0,level:response.level,ended:!!score.ended,result:e?.result??null,
    far:boss?.model?Math.hypot(boss.p.x-player.eye.x,boss.p.z-player.eye.z):Infinity}
}
// One last hit at Goliath, who has lost everything else before.
export const slay=()=>{
  const {arena:{boss},player:{dir}}=__tour.run(),{hull}=boss.model
  boss.hp=1
  boss.store=1e4
  boss.struck(hull,hull.p.clone(),900,dir.clone(),1,true)
  return boss.state
}
// What counts in a run, and nothing of it in the free sandbox.
export const books=()=>{
  const {arena}=__tour.run(),{score,haul,career}=arena
  return {mode:score.mode,tour:arena.tour??1,buildings:score.counts.tower??0,floors:score.counts.floors??0,points:(haul?.worth??0)+(haul?.safe??0),earned:career?.earned??0,
    down:arena.districts?.down??0}
}
