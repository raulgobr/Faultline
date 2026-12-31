// Renders the game's own mixer offline, one 60 Hz frame at a time.
// Loaded by run.mjs in a headless Chrome. Nothing here ships with the game.
import {Arena} from '/src/game/arena.js'
import {Physics} from '/src/game/physics.js'
import {Player} from '/src/game/player.js'
import {Crowd} from '/src/game/crowd.js'
import {Effects} from '/src/game/effects.js'
import {Response} from '/src/game/response.js'
import {vec,seeded} from '/src/game/common.js'
import {scenes} from './scenes.js'
import {measure,picture,questions} from './analysis.js'

const dt=1/60,rate=48000
const source=new URLSearchParams(location.search).get('audio')||'/src/game/audio.js'
const {AudioFX}=await import(/* @vite-ignore */source)
// What the mixer itself says about its tones. An older copy says nothing.
const tones=await import(/* @vite-ignore */source.replace(/audio\.js$/,'audio-flight.js')).then(m=>m.tones,()=>null)||{}
const point=a=>vec(a[0],a[1],a[2])
const at=(list,p)=>list.length?list[Math.min(list.length-1,Math.floor(list.length*p))]:0

// Count every node and every source that is scheduled or sounding.
function watch(ctx){
  const count={created:0,live:0,peak:0,started:0}
  for(const name of ['createGain','createBiquadFilter','createStereoPanner','createDelay','createConvolver',
    'createDynamicsCompressor','createWaveShaper','createPanner','createChannelMerger','createChannelSplitter']){
    const make=ctx[name].bind(ctx)
    ctx[name]=(...a)=>{count.created++;return make(...a)}
  }
  for(const name of ['createBufferSource','createOscillator','createConstantSource']){
    const make=ctx[name].bind(ctx)
    ctx[name]=()=>{
      const node=make(),start=node.start.bind(node)
      count.created++
      node.start=(...a)=>{count.started++;count.peak=Math.max(count.peak,++count.live);start(...a)}
      node.addEventListener('ended',()=>count.live--)
      return node
    }
  }
  return count
}

function city(scene,sound){
  const player=new Player(),fx=new Effects()
  let arena
  arena=new Arena('free',(kind,p,size=1,dir=null,obj=null)=>{
    if(kind==='excavate')fx.craters=arena.craters
    if(kind==='slabLand')return sound.land(p,size)
    fx.emit(kind,p,size,player.eye,dir,obj)
    arena.crowd?.event(kind,p,size,dir,obj)
    arena.response?.event(kind,p,size)
    // Shots leave the muzzle. A distant listener never hears them up close.
    if(!scene.own&&['shoot','auto','throw'].includes(kind))return
    sound.play(kind==='bladeHit'?obj.material+'Cut':kind,p,size,obj,dir)
  })
  arena.fx=fx
  arena.crowd=new Crowd(arena)
  arena.response=new Response(arena,player)
  return {arena,player,fx}
}
function aim(player,eye,target){
  player.eye.copy(point(eye))
  const d=point(target).sub(player.eye).normalize()
  player.yaw=Math.atan2(-d.x,-d.z)
  player.pitch=Math.asin(d.y)
  player.orient()
}

// Units and missiles that a scene moves by hand keep their identity from one
// frame to the next, as in the game. An entry of null has left the sky.
function actors(){
  const cast=[]
  return states=>states.map((state,i)=>state&&Object.assign(cast[i]??={},state,{p:point(state.p)})).filter(Boolean)
}

async function render(name,{volume=1,seed=10987,detail=2,without=[]}={}){
  const scene=scenes[name]
  if(!scene)throw Error('Unknown scene '+name)
  Math.random=seeded(seed)
  const ctx=new OfflineAudioContext(2,scene.seconds*rate,rate)
  const nodes=watch(ctx)
  globalThis.AudioContext=function(){return ctx}
  const audio=new AudioFX()
  audio.configure({volume,muted:false})
  const began=performance.now()
  audio.unlock()
  const unlockMs=performance.now()-began

  // Finish the synthesis that the game spreads over the frames of its menu.
  audio.paint?.()
  audio.later?.complete(audio.ctx,audio.bank)
  for(const texture of without)delete audio.bank[texture]

  let cost=0,busy=0
  const events={},silent=[],timed=work=>{const s=performance.now();work();cost+=performance.now()-s}
  const count=(kind,key)=>{(events[kind]??={sent:0,heard:0})[key]++}
  const missed=(kind,p,size)=>{
    if(['blast','impact','collapse'].includes(kind))silent.push({kind,size:+size.toFixed(1),d:Math.round(p.distanceTo(eye))})
  }
  // The mixer may collect events and choose between them once a frame.
  const deferred=typeof audio.flush==='function'
  if(deferred){
    const strike=audio.strike.bind(audio),flush=audio.flush.bind(audio),heard=new Set()
    audio.strike=(e,t)=>{
      const ok=strike(e,t)
      if(ok){count(e.kind,'heard');heard.add(e)}
      return ok
    }
    audio.flush=t=>{
      const list=audio.pending.slice()
      flush(t)
      for(const e of list)if(!heard.has(e))missed(e.kind,e.p,e.size)
      heard.clear()
    }
  }
  const sound={
    play(kind,p,size,obj,dir){
      const before=nodes.started,at=Array.isArray(p)?point(p):p
      timed(()=>audio.play(kind,at,size,obj,Array.isArray(dir)?point(dir):dir))
      count(kind,'sent')
      if(deferred)return
      if(nodes.started>before)count(kind,'heard')
      else missed(kind,at,size)
    },
    land(p,energy){timed(()=>audio.landing(Array.isArray(p)?point(p):p,energy,eye))},
    // One bare recording, without distance, street or variation.
    raw(name){const voice=audio.voices?.open({send:0});if(voice)audio.voices.take(voice,name)}
  }
  const eye=point(scene.eye),dir=scene.sim||Math.abs(scene.look[1])>1.01||scene.look!==undefined&&Math.hypot(...scene.look)>1.01?
    point(scene.look).sub(eye).normalize():point(scene.look)
  const {arena,player,fx}=city(scene,sound)
  arena.detail=detail
  if(scene.fires)fx.fires=scene.fires.map(p=>({p:point(p)}))
  if(scene.shooter)aim(player,scene.shooter,scene.aim||scene.volley[0])
  const updates=[],frames=[],script=(scene.script||[]).slice(),units=actors(),missiles=actors()
  // In a simulated scene the simulation must not see what the scene flies.
  const heard=scene.sim&&(scene.units||scene.missiles||scene.state)?Object.create(arena,{response:{value:{}}}):arena
  let accumulator=0,tick=0
  const advance=k=>{
    const t=k*dt,started=performance.now()
    cost=0
    const slow=!!scene.slow?.(t)
    while(script.length&&script[0].at<=t+1e-6)script.shift().action(sound)
    if(scene.units&&heard===arena)arena.response.units=units(scene.units(t))
    if(scene.missiles&&heard===arena)arena.response.missiles=missiles(scene.missiles(t))
    if(scene.saw)arena.melee=scene.saw(t)
    if(scene.sim){
      accumulator+=dt*(slow?.25:1)
      while(accumulator>=dt-1e-9){
        let weapon=0,fire=tick<(scene.fire||0)
        if(scene.volley){
          const beat=Math.floor(tick/100),shot=scene.volley[beat%scene.volley.length]
          if(tick%100===0)aim(player,scene.shooter,shot)
          weapon=shot[3];fire=tick%100<60
        }
        arena.step(dt,{origin:player.eye,dir:player.dir,weapon,fire})
        arena.crowd.step(dt,player.eye,player)
        fx.step(dt,arena)
        accumulator-=dt
        tick++
      }
    }
    scene.state?.(t,{arena:heard,player,eye,dt})
    if(heard!==arena)Object.assign(heard.response,{player,shots:arena.response.shots,
      units:[...arena.response.units,...units(scene.units?.(t)||[])],missiles:missiles(scene.missiles?.(t)||[])})
    const speed=scene.fly?.(t)??0
    eye.addScaledVector(dir,speed*dt)
    const s=performance.now()
    audio.update(eye,dir,speed,slow,false,false,heard,fx)
    updates.push(performance.now()-s)
    cost+=performance.now()-s
    frames.push(cost)
    busy+=performance.now()-started
  }
  const errors=[]
  const step=k=>{try{advance(k)}catch(error){errors.push(error)}}
  step(0)
  for(let k=1;k*dt<scene.seconds-.01;k++)ctx.suspend(k*dt).then(()=>{step(k);ctx.resume()})
  const wall=performance.now(),busyBefore=busy
  const buffer=await ctx.startRendering()
  const elapsed=performance.now()-wall-(busy-busyBefore)
  if(errors.length)throw errors[0]
  audio.pause()
  arena.dispose()

  const left=buffer.getChannelData(0),right=buffer.getChannelData(1)
  const result=measure(left,right,rate,{event:scene.event||0})
  const canvas=picture(result,name+'   '+source,left,right,rate)
  const blob=await new Promise(done=>canvas.toBlob(done,'image/png'))
  const mixed=new Float32Array(left.length*2)
  for(let i=0;i<left.length;i++){mixed[2*i]=left[i];mixed[2*i+1]=right[i]}
  updates.sort((a,b)=>a-b);frames.sort((a,b)=>a-b)
  const mean=a=>+(a.reduce((x,y)=>x+y,0)/a.length).toFixed(4)
  silent.sort((a,b)=>b.size-a.size)
  const probe=scene.probe?.(questions(left,right,rate,result.report),tones)
  return {rate,seconds:scene.seconds,pcm:await base64(new Blob([mixed])),png:await base64(blob),...result.report,...(probe&&{probe}),
    cpu:{unlockMs:+unlockMs.toFixed(1),updateMean:mean(updates),updateP95:+at(updates,.95).toFixed(3),updateMax:+at(updates,1).toFixed(3),
      frameMean:mean(frames),frameP95:+at(frames,.95).toFixed(3),frameMax:+at(frames,1).toFixed(3),
      renderShare:+(elapsed/scene.seconds/10).toFixed(2)},
    nodes:{sources:nodes.peak,started:nodes.started,created:nodes.created},
    events:Object.fromEntries(Object.entries(events).filter(([k])=>k!=='hit').map(([k,e])=>[k,e.heard+'/'+e.sent])),
    biggestSilent:silent.slice(0,4)}
}
async function base64(blob){
  const bytes=new Uint8Array(await blob.arrayBuffer())
  let text=''
  for(let i=0;i<bytes.length;i+=32768)text+=String.fromCharCode(...bytes.subarray(i,i+32768))
  return btoa(text)
}
window.lab={render,ready:Physics.ready().then(()=>({scenes:Object.keys(scenes),isolated:crossOriginIsolated}))}
