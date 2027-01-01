// The elevated railway: ride along on a roof, then take the track away in front of
// a moving train.
const RAIL=7.16
const trains=()=>{
  const {train}=__tour.run().arena
  return train.rakes.map((r,k)=>({k,s:r.s,v:r.v,wait:r.wait??0,whole:!!r.whole,cars:r.cars.length,p:[r.cars[0].p.x,r.cars[0].p.y,r.cars[0].p.z],tall:r.cars[0].s.y}))
}
// The place on the track some metres in front of a train.
const ahead=([k,metres])=>{
  const {train}=__tour.run().arena,r=train.rakes[k]
  if(!r)return null
  const at=train.at(r.s+metres,{})
  return [at.x,6.4,at.z]
}
const roof=([k,car])=>{
  const c=__tour.run().arena.train.rakes[k]?.cars[car]
  return c?[c.p.x,c.p.y+c.s.y/2+1.9,c.p.z]:null
}
async function ride(stage){
  const {hands}=stage
  // One that stands at a platform is easier to get onto.
  const halted=await stage.until(list=>list.some(t=>t.wait>2.5&&t.v===0),45,'',trains),k=halted?.find(t=>t.wait>2.5)?.k??0
  const [x,,z]=await stage.ask(roof,[k,1])
  await hands.jumpTo(x>80?x-14:x+14,z,'air')
  const there=await hands.flyTo(()=>stage.ask(roof,[k,1]),{near:.9,seconds:22})
  if(!stage.check(there.arrived,'reached the roof of a car',Math.round(there.left??-1)+' m short'))return
  // Whoever comes down onto something stops flying by himself.
  if((await stage.state()).flying)await hands.press('KeyF')
  const stands=await stage.until(s=>s.grounded&&!s.flying,4,'')
  if(!stage.check(stands&&stands.eye[1]>RAIL+2,'stands on it, '+stands?.eye[1].toFixed(1)+' m up','eye at '+(await stage.state()).eye.map(v=>v.toFixed(1))))return
  await stage.until(list=>list[k]?.v>5,25,'',trains)
  const a=await stage.state()
  await stage.shoot('roof')
  await stage.wait(5)
  const b=await stage.state(),d=stage.distance(a.eye,b.eye)
  stage.check(d>20&&b.eye[1]>RAIL+2,'it takes the player along, '+Math.round(d)+' m in 5 s',d+' m, eye '+b.eye[1].toFixed(1)+' m up')
  const {cards}=await stage.ask(()=>__tour.screen())
  stage.note(cards.length?'card "'+cards[0].title+': '+cards[0].text+'"':'')
}
export async function train(stage){
  const {hands}=stage
  stage.need(await stage.ask(()=>!!__tour.run().arena.train?.rakes),'no railway')
  await ride(stage)
  await derail(stage)
}
export async function derail(stage){
  const {hands}=stage,{time}=await stage.state()
  await hands.jumpTo(28,56,'air')
  await hands.equip(4)
  let hit=null
  for(let round=0;round<5&&!hit;round++){
    // Fast, on a straight, and with time to aim.
    const t=await stage.until(list=>list.find(t=>t.v>9&&t.whole),50,'',trains)
    const fast=t?.find(t=>t.v>9&&t.whole)
    if(!fast)break
    const there=await stage.ask(ahead,[fast.k,95])
    await hands.flyTo([there[0]+(there[0]>84?-34:34),34,there[2]+(there[2]>-20?-20:20)],{near:9,seconds:9,fast:24})
    await stage.until(()=>true,8,'',()=>__tour.run().arena.cooldowns[3]<=0)
    const now=(await stage.ask(trains))[fast.k]
    if(!now||now.v<7)continue
    const spot=await stage.ask(ahead,[fast.k,now.v*1.7+24])
    await hands.aim(spot,60)
    await hands.fire(70)
    // Bolts at the same place until the rocks are there and a little longer.
    await hands.equip(1)
    for(let i=0;i<6&&!hit;i++){
      await hands.aim(spot,30)
      await hands.fire(70)
      hit=await stage.until(list=>list.length,.55,'',time=>__tour.since(time,'trackBreak'),time)
    }
    if(!hit)await hands.equip(4)
  }
  if(!stage.check(hit,'the track is broken in front of a moving train','no span came down'))return
  const off=await stage.until(list=>list.length,45,'',time=>__tour.since(time,'trainDerail'),time)
  if(off)await hands.aim(off[0].p,100)
  await stage.shoot('derail')
  const brakes=(await stage.events(time,'trainBrake')).length,{derailed}=await stage.ask(()=>({derailed:__tour.run().arena.train.derailed}))
  stage.check(off,'it leaves the rails, '+derailed+' cars','no car derailed, it braked '+brakes+' times')
  await stage.wait(5)
  const wreck=await stage.ask(()=>{
    const cars=__tour.run().arena.train.trains.flatMap(t=>t.cars).filter(c=>c.active)
    return cars.length?{p:[cars[0].p.x,cars[0].p.y,cars[0].p.z],lowest:Math.min(...cars.map(c=>c.p.y)),n:cars.length}:null
  })
  if(wreck)await hands.aim(wreck.p,100)
  await stage.shoot('wreck')
  if(wreck)stage.note(wreck.n+' cars off the rails, the lowest '+wreck.lowest.toFixed(1)+' m up')
  stage.note('trains counted: '+((await stage.state()).counts.train??0))
}
