// The page behind music-live.mjs: the mixer of the game with its music, in an
// empty city where a script sets the stars and lets things go off.
import {vec} from '../../src/game/common.js'
import {AudioFX} from '../../src/game/audio.js'

const dt=1/60,rate=48000,GUN=.122
const Offline=globalThis.OfflineAudioContext,Live=globalThis.AudioContext
const towers=[-84,-28,28,84].flatMap(x=>[-84,-28,28,84].map(z=>({x,z,w:30,d:30,top:62,rows:[1]})))
function city(){
  const player={eye:vec(0,1.8,0),velocity:vec(),craft:null,mask:false,grounded:true,flying:false,vanished:false,slow:false}
  const response={units:[],shots:[],missiles:[],player,hp:100,level:0,pending:0,advance:0,searching:false}
  return {player,response,arena:{time:0,look:'day',detail:2,city:{towers},cars:[],falling:[],rubble:new Set(),response}}
}
const stars=n=>s=>{s.response.level=n}
const blast=(x,z,size=9.65)=>s=>s.audio.play('blast',vec(x,3,z),size)
const gun=(at,n)=>Array.from({length:n},(_,i)=>[at+i*GUN,s=>s.audio.play('auto',vec(0,1.8,0),1)])
// A tower of 1800 tonnes comes down over the street in front.
const tower=at=>[
  [at,s=>{
    s.audio.play('collapse',vec(20,40,-70),14,{materialMass:1800})
    s.arena.falling=[{p:vec(20,44,-70),velocity:vec(0,-1,0),materialMass:1800,foot:true}]
  }],
  ...Array.from({length:200},(_,i)=>[at+(i+1)*.02,s=>{
    const [o]=s.arena.falling
    if(!o)return
    o.velocity.y-=.2*.8
    o.p.y+=o.velocity.y*.02
    if(i%24===23)s.audio.play('crushFront',o.p.clone(),14,{width:28,depth:28,storeys:1,volume:110,speed:-o.velocity.y})
  }]),
  [at+4,s=>{s.audio.play('chunkHit',vec(20,2,-70),16,{mass:2100,speed:24});s.arena.falling=[]}]]
const scenes={
  climb:{seconds:52,script:[0,1,2,3,4,5,6].map(n=>[n*7,stars(n)])},
  battle:{seconds:38,script:[[0,stars(5)],[7,blast(4,-22)],[9.4,blast(-20,-60)],[12,blast(0,-14)],[12.9,blast(10,-30)],...gun(15,26),...tower(20),
    ...Array.from({length:8},(_,i)=>[29+i*.3,s=>s.audio.play('missileWarning',vec(),i/8)])]},
  slow:{seconds:24,script:[[0,stars(4)],[8,s=>{s.player.slow=true}],[14.3,s=>{s.player.slow=false}]]},
  walls:{seconds:24,script:[[0,stars(3)],[7,s=>{s.audio.home={}}],[14,s=>{s.audio.home=null}],[15,s=>{s.response.hp=12}]]},
  away:{seconds:38,script:[[0,stars(4)],[6,s=>{s.response.searching=true}],[18,s=>{s.response.searching=false;s.response.level=0}]]},
  boss:{seconds:40,script:[[0,stars(6)],[4,s=>{s.arena.boss={alive:true,state:'hunt',hp:900,maxHp:900,p:vec(0,0,-60)}}],[34,s=>{s.arena.boss.alive=false;s.audio.play('bossFall',vec(0,4,-60),1)}]]}
}
const base64=samples=>new Promise(done=>{
  const reader=new FileReader()
  reader.onload=()=>done(reader.result.split(',')[1])
  reader.readAsDataURL(new Blob([samples]))
})
// The band, and how long it takes: from each order to its answer.
function hire(url,log){
  return ()=>{
    const worker=new Worker(url),sent=[],post=worker.postMessage.bind(worker)
    worker.postMessage=(message,transfer)=>{
      if(message.ticket!==undefined)sent.push(performance.now())
      post(message,transfer)
    }
    worker.addEventListener('message',({data})=>log.answers.push({ms:performance.now()-sent.shift(),cue:data.cue}))
    log.waiting=()=>sent.length
    return worker
  }
}
function seeded(a){return ()=>{a=a+0x6d2b79f5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return ((t^t>>>14)>>>0)/4294967296}}

// `without` leaves out 'music' or 'effects'. The music still makes room for
// effects that are left out.
async function render(band,{name,seconds,volume=1,music=.5,without,seed=5}){
  Math.random=seeded(seed)
  const scene=scenes[name],length=seconds||scene.seconds,ctx=new Offline(2,length*rate,rate),log={answers:[],waiting:()=>0}
  globalThis.AudioContext=function(){return ctx}
  const audio=new AudioFX(null,hire(band,log)),s={audio,...city()},script=scene.script.toSorted((a,b)=>a[0]-b[0])
  audio.configure({volume,music:without==='music'?0:music})
  audio.unlock()
  audio.paint()
  if(without==='effects')audio.mix.dry.disconnect()
  const costs=[],errors=[],surroundings=audio.surroundings
  // The empty city has no houses to be in. The script says when.
  const step=k=>{
    const home=audio.home
    while(script.length&&script[0][0]<=k*dt)script.shift()[1](s)
    s.arena.time+=dt
    audio.nextReflection=home?Infinity:audio.nextReflection===Infinity?0:audio.nextReflection
    const began=performance.now()
    audio.update(s.player.eye,vec(0,0,-1),0,s.player.slow,false,false,s.arena,{fires:[],chips:[],contacts:[]})
    costs.push(performance.now()-began)
  }
  const settle=async()=>{while(log.waiting())await new Promise(done=>setTimeout(done,1))}
  step(0)
  await settle()
  for(let k=1;k*dt<length-.01;k++)ctx.suspend(k*dt).then(async()=>{
    try{step(k);await settle()}catch(error){errors.push(error)}
    ctx.resume()
  })
  const buffer=await ctx.startRendering()
  audio.pause()
  audio.music.dismiss()
  if(errors.length)throw errors[0]
  const mixed=new Float32Array(buffer.length*2)
  for(const c of [0,1])buffer.getChannelData(c).forEach((v,i)=>{mixed[2*i+c]=v})
  return {pcm:await base64(mixed),ms:log.answers.map(a=>Math.round(a.ms)),mean:costs.reduce((a,b)=>a+b,0)/costs.length}
}
// In real time on the real device, which the browser keeps silent. Reports how
// much time was left when a bar arrived, and what it cost this thread.
async function live(band,{seconds=24,level=6}){
  const log={answers:[],waiting:()=>0},late=[],costs=[],steps=[]
  globalThis.AudioContext=Live
  const audio=new AudioFX(null,hire(band,log)),s={audio,...city()}
  s.response.level=level
  audio.configure({volume:1,music:.5})
  audio.unlock()
  audio.paint()
  const {music,ctx}=audio,receive=music.receive.bind(music),step=music.step.bind(music)
  await ctx.resume()
  music.receive=data=>{
    const end=music.end,left=end===null?null:music.tape.when(end)-ctx.currentTime,began=performance.now()
    receive(data)
    costs.push(performance.now()-began)
    if(!data.cue&&left!==null)late.push(left)
  }
  music.step=(...a)=>{const began=performance.now();step(...a);steps.push(performance.now()-began)}
  const from=ctx.currentTime,frames=[]
  let last=performance.now()
  while(ctx.currentTime-from<seconds){
    await new Promise(done=>requestAnimationFrame(done))
    frames.push(performance.now()-last)
    last=performance.now()
    s.arena.time+=dt
    audio.update(s.player.eye,vec(0,0,-1),0,false,false,false,s.arena,{fires:[],chips:[],contacts:[]})
    if(frames.length>6000)break
  }
  const sorted=[...costs].sort((a,b)=>a-b),mean=a=>a.reduce((x,y)=>x+y,0)/Math.max(1,a.length)
  const out={state:ctx.state,rate:ctx.sampleRate,bars:costs.length,answers:log.answers.map(a=>Math.round(a.ms)),left:late.map(a=>+a.toFixed(2)),
    receiveMs:{mean:+mean(costs).toFixed(3),most:+(sorted.at(-1)??0).toFixed(3)},stepMs:{mean:+mean(steps).toFixed(4),most:+Math.max(...steps).toFixed(3)}}
  audio.pause()
  await new Promise(done=>setTimeout(done,400))
  out.takesAfterPause=music.takes.size
  music.dismiss()
  await ctx.close()
  return out
}
globalThis.lab={ready:Object.keys(scenes),render:options=>render(globalThis.band,options),live:options=>live(globalThis.band,options)}
