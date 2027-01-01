// Demolition charges: into a house on foot, one on each of several columns of the
// ground floor, out again, and Y sets them off one after the other.
import {openPlan,wayIn} from './tour-route.mjs'
import {columnWay,outlook} from './tour-spots.mjs'

// Houses near the plaza that are high enough to fall over and have an open lobby.
const houses=()=>{
  const {arena,player:{eye}}=__tour.run()
  return arena.city.towers.filter(b=>b.head&&b.rows.length>5&&b.rows.length<18&&Math.hypot(b.x-eye.x,b.z-eye.z)<190)
    .sort((a,b)=>Math.hypot(a.x-eye.x,a.z-eye.z)-Math.hypot(b.x-eye.x,b.z-eye.z)).slice(0,6)
    .map(({index,x,z,w,d,nx,nz,base,top,levels,floorsAtStart,residential,use,name})=>({index,x,z,w,d,nx,nz,base,top,levels,floorsAtStart,residential,use,name}))
}
const charges=()=>{
  const {list,plan}=__tour.run().arena.charges
  return {count:list.length,held:list.filter(a=>a.hold).length,share:Number(plan?.share??0),falls:!!plan?.joint}
}
async function enter(stage,house){
  const {hands}=stage,plan=await openPlan(house)
  if(!plan)return false
  const way=wayIn(plan)
  await hands.jumpTo(way[0][0],way[0][2])
  await stage.wait(1.2)
  // The last point lies in the stairwell. The columns stand before it.
  for(let round=0,rest=way.slice(1,-1);rest.length&&round<4;round++){
    const step=await hands.walk(rest,{near:.45,seconds:7})
    if(step.arrived)break
    rest=rest.slice(step.index)
    await hands.hold([round%2?'KeyA':'KeyD'],260)
  }
  return (await stage.state()).inside?.floor===0
}
async function place(stage,house){
  const {hands}=stage,used=[]
  let state=await stage.ask(charges)
  await hands.equip(10)
  for(let round=0;round<9&&state.count<6&&!(state.falls&&state.count>=4);round++){
    const next=await stage.ask(columnWay,[house.index,used])
    if(next.n===null){stage.note('no way to '+next.left+' more columns');break}
    used.push(next.n)
    if(next.path.length&&!(await hands.walk(next.path,{near:.4,seconds:8})).arrived){await hands.hold(['KeyS'],250);continue}
    await hands.aim(next.p,120)
    const {count}=state
    await hands.fire(60)
    state=await stage.until(c=>c.count>count,1.5,'',charges)??await stage.ask(charges)
    if(state.count===2)await stage.shoot('placed')
  }
  return state
}
export async function chargesChapter(stage){
  const {hands}=stage
  stage.need(await stage.ask(()=>!!__tour.run().arena.charges),'no charges')
  let house=null
  for(const h of await stage.ask(houses))if(await enter(stage,h)){house=h;break}
  stage.must(house,'into the lobby of a house')
  const laid=await place(stage,house)
  const {cards}=await stage.ask(()=>__tour.screen()),card=cards.find(c=>/charge/i.test(c.title+c.text))
  stage.check(laid.held>=3,laid.held+' charges stick to columns of the ground floor',laid.held+' of '+laid.count)
  stage.check(card,'the card says "'+card?.title+' '+card?.text+'"',JSON.stringify(cards))
  await stage.shoot('laid')
  await blow(stage,house,laid)
}
async function blow(stage,house,laid){
  const {hands}=stage,mark={p:[house.x,0,house.z],high:house.top,wide:house.w*.6}
  const spot=await stage.ask(outlook,mark)
  await hands.jumpTo(...(spot?.at??[house.x+70,house.z]))
  await hands.aim([house.x,Math.min(house.top*.45,30),house.z],120)
  const floors=await stage.ask(index=>__tour.floors(index),house.index),{time,counts}=await stage.state()
  // The right button sets them off as long as charges are in hand.
  await hands.equip(10)
  await hands.fire(60,null,'right')
  const blown=await stage.until(list=>list.length>=laid.count,laid.count*.5+3,'',time=>__tour.since(time,'chargeBlow'),time)??await stage.events(time,'chargeBlow')
  const gaps=blown.slice(1).map((e,i)=>e.t-blown[i].t)
  stage.check(blown.length===laid.count,blown.length+' go off, '+(gaps.reduce((a,b)=>a+b,0)/(gaps.length||1)).toFixed(2)+' s apart',blown.length+' of '+laid.count)
  stage.check(!gaps.length||Math.min(...gaps)>.2,'one after the other')
  await stage.wait(1.6)
  await stage.shoot('falling')
  await stage.until(n=>n<=1,14,'',index=>__tour.floors(index)||.5,house.index)
  await stage.wait(2)
  const left=await stage.ask(index=>__tour.floors(index),house.index),after=await stage.state()
  await stage.shoot('down')
  stage.check(left<=floors*.4,(house.name||'the house')+' fell, '+left+' of '+floors+' storeys left',left+' of '+floors+' storeys still stand')
  stage.note('counted: '+((after.counts.tower??0)-(counts.tower??0))+' towers, '+((after.counts.floors??0)-(counts.floors??0))+' floors')
}
