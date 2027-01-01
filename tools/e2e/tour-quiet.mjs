// A busy minute, and what the player has to read in it: a tower falls, a petrol station
// blows up and a house burns, a train leaves its track, stars come, the player travels and
// presses keys. One line tells one thing at a time, for long enough, and an answer to a key
// is there at once. What changes nothing for the player is not told at all. Older versions
// told the same in six places. The chapter plays them as well, to compare.
import {fires,light} from './tour-blaze.mjs'
import {goal,marked,prey} from './tour-haul.mjs'

const OLD=['banner','toast','place','tip','collapse-note','hints']
const NOTHING=/^(?:(?:House|Tower) on fire|Track broken|Train derailed|Petrol station destroyed)\b/i
const EARNEST=9           // burning bays from which a fire was news until 0.15.1,
const HASTE=5             // how many times faster than the city it grows here, so that nobody has to wait for it,
const GROWS=15            // and the seconds that it may take until then
// What a reader needs: a moment to notice the line, and then the time for each word.
const NOTICE=1.2,WORD=.25
const PROMPT=100          // milliseconds from a key to its answer
const FRAME=.05           // seconds that the last picture of a line may be off
// What may take the place of a line that nobody has read yet: the answer to a key at any
// time, everything else only if it matters more.
const RANK={answer:0,danger:0,news:1,chain:1,hint:2,place:3}
// Keys that say something whatever happens around the player. E and Q need the empty sky.
const ANSWERED=['KeyX','KeyE','KeyQ','ControlLeft','KeyR','KeyG']
// Boxes that only arrange others. Everything else with an id is one thing on the screen.
const BOXES=['hud','hud-score','rush-score','readings','hud-mode','mode','response','cards','prompts','player-state','flight','loadout','tool-caption','utilities']
const SKY=1.35,UP=72      // how steep the view goes up, and how high above a train the player appears

// --- asked inside the page ---------------------------------------------------------------

// Every thing on the screen by its id, and each card. The canvas for marks only counts while
// something is drawn on it.
const readDisplay=boxes=>{
  const marks=document.getElementById('targets')?.getContext('2d'),there=[]
  let marked=false
  for(const name of ['clearRect','fill','stroke','fillRect','strokeRect','fillText','drawImage']){
    const draw=marks[name]
    marks[name]=function(...list){marked=name!=='clearRect';return draw.apply(this,list)}
  }
  const shown=node=>!node.hidden&&node.checkVisibility({checkOpacity:true,checkVisibilityCSS:true})
  const drawn=node=>node.id==='targets'?marked:node.innerText?.trim()||[node,...node.querySelectorAll('canvas,svg,i')].some(a=>/^(canvas|svg|i)$/i.test(a.tagName)&&shown(a))
  const walk=node=>{
    if(node.id==='game'||!shown(node))return
    const own=node.id&&!boxes.includes(node.id)?node.id:node.classList.contains('card')?'card':''
    if(!own)for(const child of node.children)walk(child)
    else if(drawn(node))there.push(own)
  }
  __tour.display=()=>{
    there.length=0
    walk(document.body)
    return [...there]
  }
}
// Writes down in every picture what is told, when a key gets its answer, and ten times a
// second what is on the screen. Times are milliseconds of the page.
const record=answered=>{
  const seen=__tour.seen={lines:[],double:[],keys:[],screens:[]},{arena}=__tour.run()
  const toneOf=()=>document.querySelector('#news:not([hidden]),#banner:not([hidden])')?.dataset.tone??''
  let open=[],next=0
  window.addEventListener('keydown',({code,repeat,timeStamp})=>{
    if(!repeat&&answered.includes(code))
      seen.keys.push({code,at:timeStamp,before:__tour.news().find(n=>n.kind==='answer')?.text,pictures:0,ms:null,text:''})
  },true)
  const follow=(told,now)=>{
    // A chain that counts up is still the same line.
    const same=({kind,text})=>open.find(o=>o.kind===kind&&(o.text===text||kind==='chain'))
    const last=open
    // What the map has covered goes on behind it, and comes back only for the rest of its time.
    const covered=n=>seen.lines.some(o=>o.away&&o.text===n.text&&o.kind===n.kind)
    open=told.map(n=>same(n)??(seen.lines.push({...n,tone:/news|danger/.test(n.kind)?toneOf():'',at:arena.time,from:now,away:covered(n)}),seen.lines.at(-1)))
    // Whoever opens the map or a page does not want to read on.
    const away=document.body.dataset.screen!=='playing'||document.body.classList.contains('mapping')
    open.forEach((line,i)=>Object.assign(line,{text:told[i].text,to:now,away:away||!!line.away}))
    for(const line of last)if(!open.includes(line))Object.assign(line,{to:now,away:away||!!line.away})
    return away
  }
  const answer=(told,now)=>{
    const key=seen.keys.at(-1)
    if(!key||key.ms!==null||now-key.at>1500)return
    const line=told.find(n=>n.kind==='answer'&&n.text!==key.before)
    key.pictures++
    if(line)Object.assign(key,{ms:now-key.at,text:line.text})
  }
  const picture=()=>{
    if(__tour.seen!==seen||__tour.run()?.arena!==arena)return
    const now=performance.now(),told=__tour.news(),away=follow(told,now),both=told.map(n=>n.text).join(' + ')
    answer(told,now)
    if(told.length>1&&seen.double.at(-1)!==both)seen.double.push(both)
    if(now>=next&&!away){next=now+100;seen.screens.push(__tour.display())}
    seen.end=now
    __tour.raf(picture)
  }
  picture()
}
const fan=rate=>{
  const {blaze}=__tour.run().arena,{step}=blaze
  blaze.step=dt=>{for(let i=0;i<rate;i++)step.call(blaze,dt)}
}
// A car of a train on its track that can be hit from here, and a place beside one.
const carInSight=()=>{
  const {arena,player:{eye}}=__tour.run(),from=[eye.x,eye.y,eye.z]
  const cars=arena.train.rakes.flatMap(r=>r.cars).map(({p})=>({p:[p.x,p.y,p.z],d:p.distanceTo(eye)})).sort((a,b)=>a.d-b.d)
  return cars.find(({p,d})=>d<220&&__tour.clear(from,p,2.6))?.p??null
}
const besideTrain=seconds=>{
  const {arena:{train},player:{eye}}=__tour.run()
  const near=train.rakes.map(r=>train.at(r.s+r.v*seconds,{})).sort((a,b)=>Math.hypot(a.x-eye.x,a.z-eye.z)-Math.hypot(b.x-eye.x,b.z-eye.z))[0]
  return near?[near.x+(near.x>84?-16:16),near.z+(near.z>-20?-16:16)]:null
}

// --- what the record says ------------------------------------------------------------------

export const needed=text=>NOTICE+WORD*text.trim().split(/\s+/).length
const stood=line=>(line.to-line.from)/1000
const follower=(lines,line)=>lines.find(next=>next!==line&&next.from>=line.to-1000*FRAME&&next.from<line.to+1000*3*FRAME)
// Lines that went before anybody could read them. An answer to a key may take their place,
// a danger that of news, and news that of a hint or of a name. A hint goes with its reason,
// and a line that still stands at the end has not gone.
export function cutShort(lines,end){
  return lines.filter(line=>{
    if(line.away||stood(line)>=needed(line.text)-FRAME||end-line.to<1000*FRAME)return false
    const next=follower(lines,line)
    if(!next)return line.kind!=='hint'
    return !(next.kind==='answer'||RANK[next.kind]<RANK[line.kind]||line.kind==='hint'&&next.kind==='hint')
  })
}
// The answers that came late. A frame that took longer than the limit has no earlier picture.
export const late=keys=>keys.filter(({ms,pictures})=>ms===null||ms>PROMPT&&pictures>1)
const quote=list=>'"'+[...new Set(list)].join('", "')+'"'
const seconds=v=>v.toFixed(1).padStart(6)
// Every line with its time in the city, how long it stood and how long a reader needs.
export const listed=(lines,start)=>['    at s stood  need  kind    tone  line',...lines.map(line=>
  '  '+[seconds(line.at-start),seconds(stood(line)),seconds(needed(line.text)),' '+line.kind.padEnd(7),(line.tone||'-').padEnd(5),line.text].join(''))].join('\n')
// The screen with the most on it, and everything that was there at some time.
export function crowd(screens){
  const most=screens.reduce((a,b)=>b.length>a.length?b:a,[])
  return {most,least:Math.min(...screens.map(a=>a.length)),all:[...new Set(screens.flat())],mean:screens.reduce((sum,a)=>sum+a.length,0)/screens.length}
}

// --- the chapter ---------------------------------------------------------------------------

export async function quiet(stage){
  const left=await stage.ask(ids=>ids.filter(id=>document.getElementById(id)),OLD)
  stage.check(!left.length,'none of the six old places is left','still there: '+left.join(', '))
  await stage.ask(readDisplay,BOXES)
  await stage.wait(1.5)
  const calm=await stage.ask(()=>__tour.display())
  await stage.shoot('calm')
  await stage.ask(record,ANSWERED)
  const {time}=await stage.state()
  // What was told until then is worth reading even if the minute breaks off.
  const broken=await minute(stage,time).then(()=>null,error=>error)
  const seen=await stage.ask(()=>{const {seen}=__tour;__tour.seen=null;return seen})
  judge(stage,seen,await stage.events(time,'notice'))
  const {most,least,all,mean}=crowd(seen.screens)
  stage.note('on the screen in a calm moment '+calm.length+' things: '+calm.join(' '))
  stage.note('in this minute '+least+' to '+most.length+', '+mean.toFixed(1)+' on average. The most: '+most.join(' '))
  stage.note('at other times also '+all.filter(id=>!most.includes(id)).join(' '))
  stage.note('all that was told:\n'+listed(seen.lines,time)+'\n')
  if(broken)throw broken
}
function judge(stage,{lines,double,keys,end},notices){
  const short=cutShort(lines,end),slow=late(keys),empty=[...lines,...notices].map(n=>n.text).filter(text=>NOTHING.test(text))
  stage.check(!double.length,'never two things at once',double.length+' times, '+quote(double.slice(0,4)))
  stage.check(!short.length,'every line stood long enough to be read',short.map(line=>{
    const again=lines.find(a=>a.text===line.text&&a.from>line.to)
    return quote([line.text])+' '+stood(line).toFixed(1)+' s of '+needed(line.text).toFixed(1)+', then '+(follower(lines,line)?.kind??'nothing')+
      (again?', once more for '+stood(again).toFixed(1)+' s':'')
  }).join('; '))
  const timed=list=>list.map(({code,ms})=>code.replace('Key','')+' '+(ms===null?'none':Math.round(ms)+' ms')).join(', ')
  stage.check(!slow.length&&keys.length>=ANSWERED.length,'each key has its answer within '+PROMPT+' ms or in the very next picture: '+timed(keys),
    timed(slow)||'only '+keys.length+' keys')
  stage.check(!empty.length,'the fire, the station and the train are not news',quote(empty))
  const places=lines.filter(line=>line.kind==='place').map(line=>line.text)
  stage.check(places.length,'whoever comes to another district reads its name: '+places.join(', '))
}

async function sayKey(stage,code){
  await stage.hands.press(code)
  await stage.wait(.5)
}
// The same minute for every version. Each part has to happen, or the lines prove nothing.
async function minute(stage,time){
  await stage.ask(fan,HASTE)
  await sayKey(stage,'KeyX')
  await tower(stage)
  await intoTheSky(stage)
  const lit=await light(stage)
  stage.check(lit&&(await stage.events(time,'petrolBlast')).length,'a petrol station blows up and a house burns')
  await stage.shoot('fire')
  stage.check(await derail(stage),'a train leaves its track')
  await stage.shoot('train')
  await sayKey(stage,'ControlLeft')
  const count=await burning(stage)
  stage.check(count>=EARNEST,'the fire grows to '+count+' bays','that is less than '+EARNEST)
  const star=await stage.until(s=>s.level,10,'')
  stage.check(star,'the police are after the player')
  await sayKey(stage,'KeyR')
  await stage.wait(1)
  await sayKey(stage,'KeyG')
  await stage.wait(2.5)
}
// The marked tower. Two bolts bring it down.
async function tower(stage){
  const {hands}=stage,{counts}=await stage.state(),first=await stage.until(f=>f.active&&f.marks.length,8,'',goal)
  if(first){
    await hands.equip(1)
    await hands.aim((await stage.ask(marked,first.marks[0])).p,150)
    await hands.shots(1)
    const second=await stage.until(f=>f.line!==first.line,3,'',goal)
    if(second?.active)await hands.aim((await stage.ask(marked,second.marks[0])).p,100)
    await hands.shots(1)
  }
  const fell=await stage.until(s=>s.counts.tower>counts.tower,9,'')
  stage.check(fell,'a tower falls',first?'it still stands':'none was marked')
}
// Goes on with the next houses until the first fire is large. Returns how large it got.
async function burning(stage){
  const most=async()=>Math.max(0,...(await stage.ask(fires)).map(f=>f.count)),tried=[],{time}=await stage.state()
  for(let count=await most();;count=await most()){
    const house=count<EARNEST&&(await stage.state()).time<time+GROWS&&await stage.ask(prey,tried)
    if(!house)return count
    tried.push(house.index)
    await stage.fell(house.p,{seconds:5})
    await stage.wait(1)
  }
}
async function intoTheSky(stage){
  const {hands}=stage
  await hands.face((await stage.state()).yaw,SKY)
  await sayKey(stage,'KeyE')
  await sayKey(stage,'KeyQ')
}
// A gravity well beside a train plucks its cars off the rails.
async function derail(stage){
  const {hands}=stage
  for(let i=0;i<3;i++){
    const at=await stage.ask(besideTrain,3)
    if(!at)return false
    await hands.jumpTo(...at,'air')
    await hands.equip(3)
    if(!await stage.until(p=>p,3,'',carInSight))continue
    await hands.follow(carInSight,null,60)
    await hands.follow(carInSight)
    const {time}=await stage.state(),heard=(kind,seconds)=>stage.until(list=>list.length,seconds,'',([time,kind])=>__tour.since(time,kind),[time,kind])
    await hands.fire(0,()=>heard('well',1))
    if(await heard('trainDerail',2.5))return true
  }
  return false
}
