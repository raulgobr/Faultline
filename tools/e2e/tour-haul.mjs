// What the player can lose, as somebody new gets to know it: one marked tower, the first
// star and why it came, the haul under the stars, the way to make it safe, and what a
// broken armor costs. The game says where to shoot, no place in the city is fixed here.

// A field so far outside that no police car gets there before the last star is gone.
const refuge=[716,-1040]
const LASTS=20           // seconds that the first star stays before the second may come
const PATIENCE=75        // seconds to wait for the end of a hunt that the screen says nothing about

// The first number of a line and the first time of day. "No points" are none.
export const amount=text=>Number(text.match(/\d[\d,]*/)?.[0].replaceAll(',','')??0)
export const clock=text=>{
  const [,minutes,seconds]=text.match(/(\d+):(\d\d)/)??[]
  return minutes*60+Number(seconds)
}
// Fires go on paying while the tour looks at something else.
const near=(a,b)=>Math.abs(a-b)<=2+b*.02

// --- asked inside the page ---------------------------------------------------------------

// What the game knows, and what the screen says at the same moment.
export const facts=()=>{
  const {arena}=__tour.run(),{haul:{worth,safe,best,last},response:{level,reason}}=arena
  return {time:arena.time,level,reason:reason??'',worth,safe,best,last:last&&{...last},screen:__tour.screen()}
}
// The first target: its sentence, what the screen makes of it, and the places it marks.
export const goal=()=>{
  const {arena}=__tour.run(),{firstTarget:f}=arena,marks=[],hints=__tour.news().filter(n=>n.kind==='hint')
  if(f?.active)f.marks?.(({x,y,z})=>marks.push([x,y,z]))
  return {time:arena.time,active:!!f?.active,line:f?.line??'',says:hints.map(n=>n.text).join(' / '),marks}
}
// The house at a mark, and where to aim: at the mark itself if a bolt from here gets there.
export const marked=([x,y,z])=>{
  const {arena,player:{eye}}=__tour.run(),off=b=>Math.hypot(Math.max(0,Math.abs(b.x-x)-b.w/2),Math.max(0,Math.abs(b.z-z)-b.d/2))
  const b=arena.city.towers.filter(b=>b.rows.length).sort((a,b)=>off(a)-off(b))[0]
  const free=arena.physics.ray(eye,__tour.eye(x,y,z).sub(eye).normalize(),420,null,true)?.obj===b
  return {index:b.index,floors:b.rows.length,p:free?[x,y,z]:[b.x,(b.base+b.top)*.5,b.z]}
}
// The next house to shoot at, slim ones first and the nearest of those. Low and broad ones
// stand after nine bolts at one spot. `tried` are those that did.
export const prey=tried=>{
  const {arena,player:{eye}}=__tour.run(),far=b=>Math.hypot(b.x-eye.x,b.z-eye.z),fits=b=>b.rows.length>11&&far(b)>30&&far(b)<190
  const houses=arena.city.towers.filter(b=>fits(b)&&!tried.includes(b.index)).sort((a,b)=>a.w*a.d-b.w*b.d||far(a)-far(b))
  for(const b of houses)for(const share of [.35,.5,.7]){
    const p=[b.x,b.base+(b.top-b.base)*share,b.z]
    if(arena.physics.ray(eye,__tour.eye(...p).sub(eye).normalize(),260,null,true)?.obj===b)return {index:b.index,p}
  }
  return null
}
// A hit that the armor cannot take, as soon as the player can be hit at all. An army needs
// longer for that than the rest of the chapter takes.
export const strike=()=>{
  const {arena}=__tour.run(),{haul,response}=arena,{worth,safe}=haul,{hp}=response
  response.hp=.01
  response.hurt({power:20,v:{x:0,y:0,z:1}})
  if(response.disabled===arena.time)return {worth,level:response.level,kept:haul.safe-safe,last:{...haul.last}}
  response.hp=hp
  return null
}

// --- the chapter ---------------------------------------------------------------------------

export async function haul(stage){
  stage.need(await stage.ask(()=>!!__tour.run().arena.haul?.step),'no haul')
  await firstTarget(stage)
  const star=await nextStar(stage,1,21)
  const rich=await earn(stage)
  stage.check(rich,'what falls now is not safe yet: '+rich?.worth+' points')
  const {time}=await nextStar(stage,2,45)
  stage.check(time-star.time>LASTS-.5,'the first star lasted '+(time-star.time).toFixed(1)+' s')
  await escape(stage,await paused(stage,'hunted'))
  await stopped(stage)
  await leave(stage)
}

async function firstTarget(stage){
  const {hands}=stage,first=await stage.until(f=>f.active&&f.says.includes(f.line),6,'',goal)
  // Without one the rest of the chapter can still be played, with a house of its own.
  if(!stage.check(first?.marks.length===1,'one tower is marked',JSON.stringify(await stage.ask(goal)))){
    stage.must(await anyHouse(stage),'a house comes down')
    return
  }
  stage.check(first.time<10,'after '+first.time.toFixed(1)+' s the screen says "'+first.says+'"')
  const house=await stage.ask(marked,first.marks[0])
  await hands.equip(1)
  await hands.aim(house.p,200)
  await stage.shoot('target')
  const {time}=await stage.state()
  await hands.shots(1)
  // The first hole moves the mark and changes the sentence. The second bolt follows them.
  const second=await stage.until(f=>f.line!==first.line&&f.says.includes(f.line),3,'',goal)
  stage.check(second,'then "'+second?.says+'"',JSON.stringify(await stage.ask(goal)))
  if(second?.active)await hands.aim((await stage.ask(marked,second.marks[0])).p,150)
  await hands.shots(1)
  const down=await stage.until(f=>!f.active,9,'',goal)
  await stage.wait(4)
  const left=await stage.ask(index=>__tour.floors(index),house.index)
  stage.check(down&&left<house.floors,'the second bolt brings it down, '+((down?.time??NaN)-time).toFixed(1)+' s after the first, '+left+' of '+house.floors+' floors stand')
  stage.check(!(await stage.ask(goal)).says.includes(second?.line??first.line),'the sentence is gone')
  await stage.shoot('down')
}
// The star, the reason that stands under it, and the factor that it brings.
async function nextStar(stage,level,seconds){
  const star=await stage.until(f=>f.level>=level,seconds,'',facts),factor='×'+(1+.25*(level-1)).toFixed(2)
  stage.must(star,'star '+level+' came','none within '+seconds+' s')
  const shown=await stage.until(f=>f.screen.haul?.factor===factor&&f.screen.answer.includes(f.reason),2,'',facts)
  const {reason,screen}=shown??await stage.ask(facts)
  stage.check(shown&&reason,'star '+level+' says why it came: "'+screen.answer+'", the haul counts '+factor,JSON.stringify([reason,screen.answer,screen.haul]))
  await stage.shoot('star-'+level)
  return star
}
// Whoever sees a house withstand his bolts takes the next one.
async function anyHouse(stage){
  const tried=[]
  let floors=0
  for(let house;!floors&&tried.length<3&&(house=await stage.ask(prey,tried));){
    tried.push(house.index)
    floors=await stage.fell(house.p)
  }
  return floors
}
// Brings down one more house. The number on the screen counts up to what it was worth.
async function earn(stage){
  const floors=await anyHouse(stage)
  stage.check(floors,'one more house comes down','no house in sight fell')
  const rich=await stage.until(f=>f.worth&&amount(f.screen.haul?.worth??'')===f.worth,6,'',facts)
  await stage.shoot('haul')
  return rich
}

// The pause page with what it says about the points of this run.
async function paused(stage,label){
  const {hands}=stage
  await hands.press('Escape')
  await hands.until(h=>h.screen==='pause',2500,'Escape did not pause')
  const page=await stage.ask(facts),{safe,open}=page.screen.paused
  await stage.shoot(label)
  stage.check(safe&&amount(safe)===page.safe&&!!open===!!page.worth&&amount(open)===page.worth,
    'the pause page says "'+[safe,open].filter(Boolean).join(' ')+'"','the game counts '+page.safe+' and '+page.worth)
  return page
}
async function resume(stage){
  const {hands}=stage
  await hands.click('#pause-list [data-command="resume"]')
  await hands.until(h=>h.screen==='playing',2500,'Resume did not continue')
  await hands.capture(-.1)
}
// The piece of news with these words in it, as it stands on the screen.
const readNews=async(stage,words)=>(await stage.until(list=>list.some(n=>words.test(n.text)),8,'',()=>__tour.news()))?.find(n=>words.test(n.text)).text??''

async function escape(stage,before){
  await resume(stage)
  await stage.hands.jumpTo(...refuge,'air')
  const hidden=await stage.until(f=>/safe in \d/.test(f.screen.answer),8,'',facts),from=hidden??await stage.ask(facts)
  stage.check(hidden,'out of sight the screen says "'+from.screen.answer+'"')
  await stage.shoot('unseen')
  const told=clock(from.screen.answer),patience=hidden?told+12:PATIENCE
  let stood=from.worth
  const safe=await stage.until(f=>{
    if(f.level)stood=amount(f.screen.haul?.worth??'')
    return f.last?.kind==='safe'
  },patience,'',facts)
  stage.must(safe,'the stars went out','still hunted after '+patience+' s')
  const took=safe.time-from.time
  stage.check(Math.abs(took-told)<2,'they took '+Math.round(took)+' s, as the screen had said','it said '+told)
  const says=await readNews(stage,/haul safe/i),{points}=safe.last
  await stage.shoot('safe')
  stage.check(amount(says)===points&&near(points,stood),'the news says "'+says+'"',points+' points, '+stood+' stood there')
  const {safe:sum}=await paused(stage,'counted')
  stage.check(near(sum,before.safe+points),'and they are counted',before.safe+' and '+points+' make '+sum)
  await resume(stage)
}
async function stopped(stage){
  await stage.hands.returnToPlaza()
  await stage.stars(3)
  const rich=await earn(stage)
  stage.must(rich,'hunted again, with three stars')
  const hit=await stage.until(null,6,'The armor did not break',strike),{points,kind}=hit.last
  stage.check(!hit.level&&kind==='half'&&near(points,hit.worth/2)&&near(hit.kept,hit.worth/2),
    'a broken armor costs '+points+' of '+hit.worth+' points',JSON.stringify(hit))
  const says=await readNews(stage,/half the haul/i)
  await stage.shoot('stopped')
  stage.check(amount(says)===points,'the news says "'+says+'"')
}
async function leave(stage){
  const {hands}=stage,{safe,best}=await paused(stage,'end'),{counts}=await stage.state(),run=[safe,best,counts.tower].join()
  await hands.click('#pause-list [data-command="menu"]')
  await hands.until(h=>h.screen==='menu',2500,'Main menu did not open')
  const {last}=await stage.ask(()=>__tour.screen())
  await stage.shoot('title')
  stage.check((last.match(/\d[\d,]*/g)??[]).map(amount).join()===run,'the title page remembers "'+last+'"',run)
}
