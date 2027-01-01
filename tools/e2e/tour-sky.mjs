// Time and weather that change by themselves. Every run begins in clear daylight. The chapter
// lets the clock of the day run ahead of the city, so that a change takes two seconds, and
// looks at what is drawn, told and flown meanwhile: nothing jumps, no frame stands out, no
// helicopter takes off in a storm, and a day leaves nothing behind in memory. Then the key G
// holds each look, and gives the light back to the clock.
import {CHANGE} from '../../src/game/daytime.js'
import {looks} from '../../src/game/looks.js'
import {phaseStats} from './report.mjs'
import {clarity} from './tour-image.mjs'
import {corner,view} from './tour-looks.mjs'
import {turn} from './tour-page.mjs'

const DAY=['gold','night','storm','rain','day']    // a whole round, if a storm comes in the night
const TOLD={night:/^Night falls: \S.{9}/,storm:/^A storm comes in: \S.{9}/}
const NUMBERS=['evening','clouds','wet','sun','night','storm']
const RATE=CHANGE/2       // times faster than the city,
const QUICK=CHANGE        // and where nobody looks at the frames
const HALF=[.49,.51]      // shares of a change right before and after one look gives way to the other
const STEEP=.15           // the most that a number may change in a second of the day
const LONGEST=70          // milliseconds for a frame of a change: one takes 66 when night comes, known since 0.16.0,
const WORSE=1.2           // or so many times the longest one right before it
const GROWTH=8            // MB that a round may leave behind
const JUMP=3              // brightness of 255 from one picture to the next, more than it usually is there
const SETTLES=5           // seconds until the light between the houses has caught up with the fast clock
const LOOKS=[96,48]       // points of the picture that are compared
const READ=8              // seconds that news may wait until the line before it has been read
const SOON=10             // seconds in which a helicopter comes at four stars,
const SURE=2              // for how much longer than that time nobody may see one in the storm,
const OTHERS=3            // and how many others are there by then,
const COMES=45            // in so many seconds at most
const PREFS='faultline.prefs.v1'

// --- asked inside the page ---------------------------------------------------------------

// Takes the clock of the day in hand. It stands still between two changes unless it is free.
// Writes down what each picture is drawn with and what the line says, and counts what the
// graphics card has to keep.
const takeClock=looks=>{
  const {arena}=__tour.run(),{daytime}=arena,{step}=daytime,{gl}=__e2e
  const sky=__tour.sky={rate:0,stop:2,free:false,seconds:0,rows:[],told:[],kept:{}}
  daytime.step=dt=>{
    for(let i=0;i<sky.rate&&(daytime.to||sky.free)&&!(daytime.light?.share>=sky.stop);i++,sky.seconds+=dt)step.call(daytime,dt)
  }
  for(const kind of ['Texture','Renderbuffer','Framebuffer','Program','Buffer'])for(const [verb,n] of [['create',1],['delete',-1]]){
    const own=gl[verb+kind]
    sky.kept[kind]=0
    gl[verb+kind]=function(...list){sky.kept[kind]+=n;return own.apply(this,list)}
  }
  const picture=()=>{
    if(__tour.run()?.arena!==arena)return
    const {climate,night,storm}=arena.light??looks.find(({id})=>id===arena.look)
    sky.rows.push([performance.now(),sky.seconds,...climate,night,storm])
    for(const {text} of __tour.news())if(!sky.told.includes(text))sky.told.push(text)
    __tour.raf(picture)
  }
  picture()
}
// Ends the look of this moment. The game throws dice for the storm at the end of the day.
// Here they always say that one comes in the night, so that every round has all five looks.
const begin=([rate,stop])=>{
  const {arena}=__tour.run(),{daytime,random}=arena
  Object.assign(__tour.sky,{rate,stop})
  arena.random=()=>.5
  daytime.left=0
  daytime.advance(0)
  arena.random=random
  return performance.now()
}
const now=()=>{
  const {look,light,daytime:{auto,left}}=__tour.run().arena
  return {at:performance.now(),look,share:light?.share??null,auto,left,told:__tour.news().map(n=>n.text)}
}
// At the pace of the city through the middle of a change. How much does each picture differ
// from the one before, and which one is the first of the other look?
const passMiddle=([stop,width,height])=>new Promise(done=>{
  const {arena}=__tour.run(),{sky}=__tour,game=document.getElementById('game'),from=arena.look
  const small=Object.assign(document.createElement('canvas'),{width,height}),pen=small.getContext('2d',{willReadFrequently:true})
  const steps=[]
  let last,turned=-1
  Object.assign(sky,{rate:1,stop})
  const picture=()=>{
    pen.drawImage(game,0,0,width,height)
    const {data}=pen.getImageData(0,0,width,height)
    if(last){
      let sum=0
      for(let i=0;i<data.length;i++)sum+=Math.abs(data[i]-last[i])
      if(turned<0&&arena.look!==from)turned=steps.length
      steps.push(sum/(width*height*3))
    }
    last=data
    if(arena.light?.share<stop&&steps.length<600)__tour.raf(picture)
    else done({steps,turned})
  }
  __tour.raf(picture)
})
const arrived=time=>__tour.firsts.filter(u=>u.t>=time).map(u=>u.kind)
// Those of the last time may still be around and are called back, so count who is there.
const since=time=>{
  const {time:t,response:{units}}=__tour.run().arena,rescue=['ambulance','engine']
  return {passed:t-time,came:__tour.firsts.filter(u=>u.t>=time).map(u=>u.kind),
    there:units.filter(u=>u.hp>0&&!u.leaving&&!u.offDuty&&!rescue.includes(u.kind)).map(u=>u.kind)}
}
const wild=()=>__tour.run().arena.weather.storm>.9

// --- what the record says ------------------------------------------------------------------

// The numbers before, in the middle and after a change, and the most that one of them moved
// from one picture to the next, for each second of the day between the two.
export function course(rows,[from,to]){
  const own=rows.filter(([at])=>at>=from&&at<=to),half=(own[0][1]+own.at(-1)[1])/2
  const middle=own.reduce((a,b)=>Math.abs(b[1]-half)<Math.abs(a[1]-half)?b:a)
  let steepest=0
  for(let i=1;i<own.length;i++)for(let k=2;k<own[i].length;k++)
    steepest=Math.max(steepest,Math.abs(own[i][k]-own[i-1][k])/Math.max(1/60,own[i][1]-own[i-1][1]))
  return {before:own[0].slice(2),middle:middle.slice(2),after:own.at(-1).slice(2),steepest}
}
const moved=({before,middle,after})=>NUMBERS.map((name,i)=>[name,before[i],middle[i],after[i]])
  .filter(([,...v])=>Math.max(...v)-Math.min(...v)>.01).map(([name,...v])=>name+' '+v.map(a=>+a.toFixed(2)).join(' ')).join(', ')
const bright=image=>Math.round(clarity(image,[0,.05,1,.8]).mean)
const one=v=>v.toFixed(1)

// --- the chapter ---------------------------------------------------------------------------

export async function sky(stage){
  stage.need(await stage.ask(()=>!!__tour.run().arena.daytime),'no clock of the day')
  await firstRun(stage)
  await stage.hands.jumpTo(...corner)
  await stage.ask(takeClock,looks)
  const tour={spans:[],soon:await helicopterComes(stage)}
  await firstRound(stage,tour)
  await secondRound(stage,tour)
  await thirdRound(stage,tour)
  await byHand(stage)
  await turn(stage,'invulnerable')
  await drawn(stage,tour)
}
// A player who has never chosen anything. The tour holds the day on every page that it opens,
// unless it cannot read what was saved. Neither can the game then, and begins with its defaults.
async function firstRun(stage){
  const {hands}=stage
  await stage.ask(key=>localStorage.setItem(key,'nothing'),PREFS)
  await hands.press('Escape')
  await hands.until(h=>h.screen==='pause',2500,'Escape did not pause')
  await hands.click('#pause-list [data-command="menu"]')
  await hands.until(h=>h.screen==='menu',2500,'Main menu did not open')
  await stage.fresh(await stage.ask(()=>location.href))
  const {look,share,auto}=await stage.ask(now)
  stage.check(auto&&look==='day'&&share===null,'a new player begins in daylight that changes by itself',JSON.stringify({look,share,auto}))
}
const face=stage=>stage.hands.face(view.yaw,view.pitch,60)
async function stars(stage,...ids){
  await turn(stage,...ids)
  await face(stage)
  return (await stage.state()).time
}

// One change of the light from its first moment to its last. `half` is what happens where one
// look gives way to the other.
async function change(stage,tour,to,name,{rate=RATE,half}={}){
  const from=await stage.ask(begin,[rate,half?HALF[0]:2])
  await half?.()
  const end=await stage.until(s=>s.look===to&&s.share===null,10,'The light never got to '+to,now)
  tour.spans.push([name,from,end.at])
}
const reach=(stage,share)=>stage.until(s=>s.share>=share,8,'The light did not get half way',now)
// Cars drive on meanwhile, so each picture differs a little from the one before. The first
// two with the other look differ no more than that.
async function middle(stage,name){
  await reach(stage,HALF[0])
  await stage.wait(SETTLES)
  await stage.shoot(name)
  const {steps,turned}=await stage.ask(passMiddle,[HALF[1],...LOOKS])
  const usual=[...steps].sort((a,b)=>a-b)[steps.length>>1],there=Math.max(...steps.slice(turned,turned+2))
  stage.check(turned>0&&there<usual+JUMP,name+': no jump in the middle, '+one(there)+' beside '+one(usual),
    turned>0?'the picture jumps by '+one(there)+', from one to the next it is '+one(usual):'the look never changed in '+steps.length+' pictures')
  await stage.ask(rate=>{Object.assign(__tour.sky,{rate,stop:2})},RATE)
}
async function firstRound(stage,tour){
  const light=[]
  await face(stage)
  light.push('day '+bright((await stage.shoot('day')).image))
  let from='day'
  for(const to of DAY){
    const name=from+'-to-'+to
    await change(stage,tour,to,name,{half:()=>middle(stage,name)})
    if(TOLD[to])await news(stage,to)
    if(to==='rain')await takesOffAgain(stage,tour.storm)
    if(to!=='day')light.push(to+' '+bright((await stage.shoot(to)).image))
    if(to==='storm')tour.storm=await staysDown(stage,tour.soon+SURE)
    from=to
  }
  stage.note('all five looks come in turn, brightness '+light.join(', '))
}
async function news(stage,to){
  await stage.until(told=>told.some(text=>TOLD[to].test(text)),READ,'',()=>__tour.sky.told)
  const told=await stage.ask(()=>__tour.sky.told),line=told.find(text=>TOLD[to].test(text))
  stage.check(line,line?'the line says "'+line+'"':'a word about '+to,'only "'+told.join('", "')+'"')
}

// --- helicopters ---------------------------------------------------------------------------

async function helicopterComes(stage){
  const time=await stars(stage,'invulnerable','stars-5'),came=await stage.until(list=>list.includes('helicopter'),SOON,'',arrived,time)
  const soon=(await stage.state()).time-time
  stage.check(came,'four held stars bring a helicopter by day after '+one(soon)+' s','only '+(await stage.ask(arrived,time)).join(' '))
  await stars(stage,'stars-0')
  return soon
}
async function staysDown(stage,seconds){
  // The weather needs a moment longer than the light.
  await stage.until(v=>v,15,'The storm does not get up',wild)
  const time=await stars(stage,'stars-5'),flew=list=>list.includes('helicopter')
  await stage.until(({passed,came,there})=>flew(came)||passed>seconds&&there.length>=OTHERS,COMES,'',since,time)
  const {passed,came,there}=await stage.ask(since,time)
  stage.check(!flew(came)&&there.length>=OTHERS,'in the storm '+there.length+' are after the player within '+one(passed)+' s and no helicopter comes',
    'new '+came.join(' ')+', there '+there.join(' '))
  return time
}
// The same four stars as since `time`, now that the storm is over.
async function takesOffAgain(stage,time){
  const came=await stage.until(list=>list.includes('helicopter'),SOON,'',arrived,time)
  stage.check(came,'after the storm one takes off','none within '+SOON+' s')
  await stars(stage,'stars-0')
}

// --- frames and memory --------------------------------------------------------------------

// The same round once more. By now the graphics card has seen every look, and nobody hunts.
async function secondRound(stage,tour){
  let from='day'
  for(const to of DAY){
    const name=from+' to '+to,start=await stage.ask(now)
    await stage.wait(CHANGE/RATE)
    tour.spans.push(['before '+name,start.at,(await stage.ask(now)).at])
    await change(stage,tour,to,name)
    from=to
  }
}
// And a third one in a hurry. What the city needs for all looks is there by now. Shapes of
// things that come along for the first time are no leak, so buffers are only told.
async function thirdRound(stage,tour){
  const weigh=async()=>({heap:await stage.driver.heap(),...await stage.ask(()=>__tour.sky.kept)}),before=await weigh()
  for(const to of DAY)await change(stage,tour,to,'quick',{rate:QUICK})
  const after=await weigh(),{heap,Buffer:shapes,...kept}=Object.fromEntries(Object.keys(after).map(key=>[key,after[key]-before[key]]))
  stage.check(heap<GROWTH,'a round leaves '+one(heap)+' MB behind','it was '+one(before.heap)+' and is '+one(after.heap)+' MB')
  stage.check(Object.values(kept).every(n=>n<=0),'and nothing on the graphics card but '+shapes+' buffers',JSON.stringify(kept))
}
async function drawn(stage,{spans}){
  const {rows,...frames}=await stage.ask(()=>{const {frames,long,longTasks}=__e2e;return {rows:__tour.sky.rows,frames,long,longTasks}})
  const worst=Object.entries(phaseStats({...frames,spans,holds:stage.holds})),of=name=>worst.find(([key])=>key===name)[1].worst
  const list=spans.filter(([name])=>name.includes('-to-')).map(([name,...span])=>({name:name.replaceAll('-',' '),first:of(name),...course(rows,span)}))
  const steep=list.filter(a=>a.steepest>STEEP),slow=list.filter(({name})=>of(name)>Math.max(LONGEST,WORSE*of('before '+name)))
  stage.check(!steep.length,'all numbers of the light move in small steps, at most '+Math.max(...list.map(a=>a.steepest)).toFixed(2)+' in a second of the day',
    steep.map(a=>a.name+' '+a.steepest.toFixed(1)).join(', '))
  stage.check(!slow.length,'no frame stands out','longest frame '+slow.map(({name})=>name+' '+of(name)+' ms after '+of('before '+name)).join(', '))
  stage.note('each change, longest frame (right before it, the first time) and numbers before, in the middle and after:\n'+
    list.map(a=>'  '+a.name.padEnd(14)+(of(a.name)+' ms').padStart(8)+(' ('+of('before '+a.name)+', '+a.first+')').padEnd(16)+moved(a)).join('\n')+'\n')
}

// --- the key G ------------------------------------------------------------------------------

// The next change is due at once if the clock still runs.
async function byHand(stage){
  const {hands}=stage,held=[],wrong=[]
  await stage.ask(()=>{__tour.run().arena.daytime.left=1})
  for(const {name} of looks){
    await hands.press('KeyG')
    await hands.frame(3)
    await stage.ask(()=>{__tour.sky.free=true})
    const a=await stage.ask(now)
    await stage.wait(.3)
    const b=await stage.ask(now)
    held.push(b.look)
    if(b.auto||b.share!==null||b.left!==a.left||b.look!==a.look||!a.told.includes(name))wrong.push(name+': '+JSON.stringify([a,b]))
  }
  stage.check(!wrong.length&&new Set(held).size===looks.length,'each press of G holds a look and says its name: '+held.join(', '),wrong.join('; ')||'only '+held.join(', '))
  await hands.press('KeyG')
  const back=await stage.until(s=>s.auto&&s.share>0,2,'',now)
  stage.check(back,'the sixth press gives the light back to the clock',JSON.stringify(await stage.ask(now)))
}
