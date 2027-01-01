// Lets the whole city run under a player without a plan and looks for freezes, errors,
// broken numbers, lists that only grow and slow steps. No browser is needed.
//   node --max-old-space-size=1500 tools/sim/soak.mjs [seed=1] [seconds=300] [--trace] [--city=40] [--areas=1] [--profile=<step>[-<step>]]
// The first process only watches. It starts the city as a second one, and when a step
// of that takes longer than ten seconds of processor time it asks the debugger where.
// The same seed does the same things again. --city: seconds until a new city begins, --areas: how many
// districts it has, 8 for the whole world. --trace: a line for all that the player does. --profile: what the time of these steps goes into.
// --hang=<step>: stands still there on purpose, to see that the watcher works.
// Exit: 0 clean, 1 something was found, 3 it hung.
import {spawn} from 'node:child_process'
import {readFileSync,writeSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {holders} from './holders.mjs'

const HANGS=10,LOADING=150            // seconds of processor time without a sign of life
const PATIENCE=/opens a city|looks for the holder$/
const say=text=>writeSync(1,text+'\n')
if(process.env.SOAK_CITY)await city()
else watch()

// --- The watcher -------------------------------------------------------------
function watch(){
  const child=spawn(process.execPath,[...process.execArgv,'--expose-gc','--inspect-port=0',fileURLToPath(import.meta.url),...process.argv.slice(2)],
    {env:{...process.env,SOAK_CITY:'1'},stdio:['ignore','inherit','pipe','pipe']})
  let beat='',seen='',from=0,url=null,asked=false
  child.stdio[3].on('data',text=>{beat=String(text).trimEnd().split('\n').at(-1)})
  child.stderr.on('data',text=>{
    url??=String(text).match(/ws:\/\/\S+/)?.[0]
    if(!/Debugger|inspector/.test(text))process.stderr.write(text)
  })
  // Only time that it really had counts. On a busy machine it waits for its turn.
  const used=()=>{const f=readFileSync(`/proc/${child.pid}/stat`,'utf8').split(') ')[1].split(' ');return (Number(f[11])+Number(f[12]))/100}
  const timer=setInterval(async()=>{
    let now
    try{now=used()}catch{return}
    if(beat!==seen){seen=beat;from=now}
    if(asked||now-from<(beat&&!PATIENCE.test(beat)?HANGS:LOADING))return
    asked=true
    say(`HANGS in step ${beat||'0, while loading'}`)
    child.kill('SIGUSR1')
    for(let i=0;i<40&&!url;i++)await nap(250)
    try{url?await where(url):say('  the debugger does not answer')}catch(error){say('  no stack: '+error.message)}
    child.kill('SIGKILL')
  },500)
  child.on('exit',code=>{clearInterval(timer);process.exit(asked?3:code??1)})
  for(const signal of ['SIGINT','SIGTERM'])process.on(signal,()=>{child.kill('SIGKILL');process.exit(1)})
}
const nap=ms=>new Promise(done=>setTimeout(done,ms))
// Stops it three times and prints the stack, the first time with what is in the variables.
async function where(url){
  const socket=new WebSocket(url),files=new Map(),answers=new Map()
  await new Promise((done,failed)=>{socket.onopen=done;socket.onerror=()=>failed(Error('no connection'))})
  let id=0,stopped=null
  const send=(method,params={})=>new Promise(done=>{answers.set(++id,done);socket.send(JSON.stringify({id,method,params}))})
  socket.onmessage=({data})=>{
    const m=JSON.parse(data)
    if(m.id)answers.get(m.id)?.(m.result)
    else if(m.method==='Debugger.scriptParsed')files.set(m.params.scriptId,m.params.url)
    else if(m.method==='Debugger.paused')stopped?.(m.params)
  }
  send('Debugger.enable')
  await nap(1500)
  for(let n=0;n<3;n++){
    const stop=new Promise(done=>{stopped=done})
    send('Debugger.pause')
    const got=await Promise.race([stop,nap(9000)])
    if(!got){say('  no answer to the pause: inside the solver');continue}
    say('  '+got.callFrames.slice(0,18).map(f=>`${f.functionName||'-'} ${(files.get(f.location.scriptId)??'?').split('/').at(-1)}:${f.location.lineNumber+1}`).join('\n  ')+'\n')
    if(!n)for(const f of got.callFrames.slice(0,6))for(const c of f.scopeChain.filter(c=>c.type==='local'||c.type==='block')){
      const r=await Promise.race([send('Runtime.getProperties',{objectId:c.object.objectId}),nap(3000)])
      if(r)say(`    ${f.functionName}: `+r.result.slice(0,20).map(p=>p.name+'='+(p.value?.value??p.value?.description??'?')).join(', ').slice(0,500))
    }
    send('Debugger.resume')
    await nap(700)
  }
}

// --- The city ------------------------------------------------------------------
async function city(){
  const args=process.argv.slice(2),flag=name=>args.find(a=>a.startsWith('--'+name))?.split('=')[1]??args.some(a=>a==='--'+name)
  const [seed=1,seconds=300]=args.filter(a=>!a.startsWith('--')).map(Number)
  const SLOW=100,AGE=Number(flag('city'))||40,few=Number(flag('areas'))||1,LOOK=30 // milliseconds, seconds of one city, seconds between two reports
  const ERRORS=12,WINDOW=240                                // so many in so many steps end the game, see faults.js
  // The clock of the game follows the steps, so that a seed always does the same.
  let clock=0
  Object.defineProperty(performance,'now',{configurable:true,writable:true,value:()=>clock+=.002})
  const {seeded}=await import('../../src/game/common.js'),{AREAS}=await import('../../src/game/world.js'),{holder}=await import('../../test/helpers/holder.js')
  const {Game,dt}=await import('./soak-city.mjs'),{Wild}=await import('./soak-whims.mjs')
  const {broken,crooked,census,growing,timeEverything,timeSystems,weigh,causes}=await import('./soak-checks.mjs')
  await Game.ready()
  timeEverything()
  const known=new Map(),slow=[],costs=[],heaps=[]
  const last=[],game=new Game((kind,p,size,obj)=>{last.push(kind+(obj?.kind?' '+obj.kind:''));if(last.length>12)last.shift()})
  const wild=new Wild(game,seeded(seed*7919+3))
  Math.random=seeded(seed*6151+17)
  let step=0,cities=0,history=[],errors=[],found=0,opened=0,worst=[0,'']
  const at=()=>`seed ${seed} step ${step} (${game.arena?.time.toFixed(1)??'end'} s in city ${cities})`
  const tell=(sort,key,text)=>{
    const n=known.get(key)??0
    known.set(key,n+1)
    if(n)return
    found++
    say(`${sort} ${at()}: ${text}\n    did: ${wild.done.slice(-7).join(' | ')}\n    heard: ${last.join(', ')}`)
  }
  const fail=(error,where)=>{
    const lines=String(error?.stack??error).split('\n'),top=lines.filter(l=>l.includes('/src/'))
    tell('ERROR','E'+lines[0]+(top[0]??''),where+' '+lines.slice(0,14).map(l=>l.trim().replace(/file:\/\/.*\/(src|test|tools)\//,'$1/')).join('\n      '))
    errors=errors.filter(s=>step-s<WINDOW).concat(step)
    wild.reset()
    return errors.length>ERRORS
  }
  const beat=what=>{try{writeSync(3,`${step} ${what}\n`)}catch{/* the watcher is behind */}}
  const open=()=>{
    if(cities)beat('opens a city')
    cities++
    opened=step
    history=[]
    errors=[]
    // One district after the other, and most cities with a tenth of the traffic: that is
    // where the time goes.
    const areas=few>7?true:Array.from({length:few},(_,i)=>AREAS[(seed*3+cities+i*3)%8].id),ms=weigh(()=>game.open(areas,cities%2?'sandbox':'free'))
    if(cities%4)for(const car of [...game.arena.cars])if(wild.chance(.9))game.arena.remove(car)
    timeSystems(game.arena)
    wild.reset()
    say(`${at()} opened in ${ms.toFixed(0)} ms: ${few>7?'the whole world':areas}, ${game.arena.cars.length} cars`)
  }
  const close=()=>{
    for(const line of growing(history))tell('GROWS','G'+line.split(' ')[0],line)
    const gone=new WeakRef(game.arena)
    wild.reset()
    try{game.close()}catch(error){fail(error,'dispose')}
    return gone
  }
  open()
  const steps=Math.round(seconds/dt),[first,last_=first+1]=String(flag('profile')).split('-').map(Number)
  let session
  let told=''
  for(;step<steps;step++){
    clock+=dt*1000
    if(step%10===0)beat(wild.doing)
    let over=false
    if(step===first)await startProfile()
    if(step===last_)await endProfile()
    const ms=weigh(()=>{
      if(flag('hang')===String(step))for(;;)wild.rng()
      try{wild.step()}catch(error){over=fail(error,'whim '+wild.doing)}
      try{game.step()}catch(error){over=fail(error,'step')||over}
    })
    costs.push(ms)
    if(ms>SLOW){slow.push([ms,step,wild.doing,causes()]);if(flag('trace')===true)say(`SLOW ${at()} ${ms.toFixed(0)} ms ${causes()} after ${wild.doing}`)}
    if(flag('trace')===true&&wild.done.at(-1)!==told)say(`  ${step} ${told=wild.done.at(-1)} | level ${game.arena.response.level} craft ${game.player.craft?.name??'-'} at ${game.player.eye.toArray().map(Math.round)}`)
    if(step%3===0)for(const text of broken(game,step%30===0))tell('BROKEN','B'+text.split(', at')[0].replace(/[\d.]+/g,'#'),text)
    if(step%30===1){const text=crooked(game);if(text)tell('BROKEN','picture',text)}
    if((step+1)%Math.round(LOOK/dt)===0){
      history.push(census(game))
      report()
    }
    if(step%10===0)await new Promise(setImmediate)
    if(over||step-opened>AGE/dt&&wild.chance(.02)){
      if(over)say(`OVER ${at()}: more than ${ERRORS} errors, the game would end here`)
      const gone=close()
      step++
      let kept=true
      for(let i=0;i<4&&kept;i++){
        await new Promise(setImmediate)
        globalThis.gc()
        kept=!!gone.deref()
      }
      const path=kept&&holder(game,gone.deref())
      if(kept&&!path)beat('looks for the holder')
      await new Promise(setImmediate)
      if(kept)tell('LEAK','leak','the old city is still in memory, held by '+(path??'a module: '+holders('Arena')[0]))
      heaps.push(Math.round(process.memoryUsage().heapUsed/2**20))
      open()
    }
  }
  close()
  say(`DONE seed ${seed}: ${seconds} s, ${cities} cities, ${found} found ${[...known].filter(([,n])=>n>1).map(([k,n])=>k.slice(0,60)+' x'+n).join('; ')}, memory between cities ${heaps.join(' ')||'-'} MB`)
  for(const [ms,s,doing,why] of slow.sort((a,b)=>b[0]-a[0]).slice(0,8))say(`  slow ${ms.toFixed(0)} ms in step ${s} (${doing}): ${why}`)
  process.exit(found?1:0)

  function report(){
    const {arena}=game
    costs.sort((a,b)=>a-b)
    const share=f=>costs[Math.floor(costs.length*f)].toFixed(1)
    say(`${at()}: step ${share(.5)} / ${share(.95)} / ${share(.999)} ms, over ${SLOW} ms ${slow.length}, level ${arena.response.level}, units ${arena.response.units.length}, `+
      `people ${arena.crowd.people.length}, active ${arena.active.size}, rubble ${arena.rubble.size}, objects ${arena.objects.length}, towers down ${arena.score.collapses}, `+
      `heap ${Math.round(process.memoryUsage().heapUsed/2**20)}, ${wild.doing}`)
    costs.length=0
  }
  async function startProfile(){
    const {Session}=await import('node:inspector/promises')
    session=new Session()
    session.connect()
    await session.post('Profiler.enable')
    await session.post('Profiler.setSamplingInterval',{interval:200})
    await session.post('Profiler.start')
  }
  async function endProfile(){
    const {profile:{nodes,samples,timeDeltas}}=await session.post('Profiler.stop'),self=new Map()
    samples.forEach((id,i)=>{self.set(id,(self.get(id)??0)+timeDeltas[i]/1000)})
    const by=new Map()
    for(const n of nodes){
      const {functionName:f,url,lineNumber}=n.callFrame,key=`${f||'-'} ${url.split('/').at(-1)}:${lineNumber+1}`
      by.set(key,(by.get(key)??0)+(self.get(n.id)??0))
    }
    say(`PROFILE of ${last_-first} steps up to ${at()}\n  `+[...by].sort((a,b)=>b[1]-a[1]).slice(0,30).map(([k,v])=>v.toFixed(1)+' ms '+k).join('\n  '))
  }
}
