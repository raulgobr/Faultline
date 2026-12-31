// Deterministic captures and GPU timings of the shipping renderer.
// Loaded by run.mjs in a headless Chrome that uses the real graphics card.
import {Renderer} from '/src/render/renderer.js'
import {loadArt} from '/src/render/art.js'
import {Arena} from '/src/game/arena.js'
import {Physics} from '/src/game/physics.js'
import {Player} from '/src/game/player.js'
import {Crowd} from '/src/game/crowd.js'
import {Effects} from '/src/game/effects.js'
import {Response} from '/src/game/response.js'
import {DustFeed} from '/src/game/dust-feed.js'
import {Device} from '/src/game/device.js'
import {CollapseMotion} from '/src/game/motion.js'
import {vec,seeded} from '/src/game/common.js'
import {updateCar} from '/src/game/traffic.js'
import {createSystems,hearSystems} from '/src/game/systems.js'

const dt=1/60
const canvas=document.getElementById('game')
const gl=canvas.getContext('webgl2',{alpha:false,depth:false,antialias:false,
  preserveDrawingBuffer:true,powerPreference:'high-performance'})
const timer=gl.getExtension('EXT_disjoint_timer_query_webgl2')
const debugInfo=gl.getExtension('WEBGL_debug_renderer_info')
const nativeRandom=Math.random
let images,renderer,run
let calls=0,triangles=0
const drawInstanced=gl.drawArraysInstanced.bind(gl),drawIndexed=gl.drawElementsInstanced.bind(gl)
gl.drawArraysInstanced=(mode,first,count,instances)=>{
  calls++
  triangles+=count*instances/3
  return drawInstanced(mode,first,count,instances)
}
gl.drawElementsInstanced=(mode,count,type,offset,instances)=>{
  calls++
  triangles+=count*instances/3
  return drawIndexed(mode,count,type,offset,instances)
}

function size(w,h){
  if(canvas.width!==w)canvas.width=w
  if(canvas.height!==h)canvas.height=h
}
function reset({seed=10987,areas=false}={}){
  run?.arena.dispose()
  renderer.releaseRun()
  Math.random=seeded(seed)
  const player=new Player(),fx=new Effects(),camera=new Player(),weapon=new Device()
  const counts={}
  const arena=new Arena('free',(kind,p,s,dir,obj)=>{
    counts[kind]=(counts[kind]||0)+1
    if(kind==='excavate')fx.craters=arena.craters
    if(kind==='slabLand')return
    fx.emit(kind,p,s,player.eye,dir,obj)
    arena.dust?.event(kind,p,s,dir,obj)
    arena.crowd?.event(kind,p,s,dir,obj)
    arena.response?.event(kind,p,s)
    if(arena.listeners)hearSystems(arena,kind,p,s,dir,obj)
  },false,{areas})
  arena.fx=fx
  arena.dust=new DustFeed()
  arena.detail=2
  arena.crowd=new Crowd(arena)
  arena.response=new Response(arena,player)
  createSystems(arena,player)
  run={arena,player,fx,camera,weapon,counts,motion:new CollapseMotion(),step:0}
}
const toVec=a=>vec(a[0],a[1],a[2])
function aim(eye,target){
  const {player}=run
  if(eye)player.eye.copy(toVec(eye))
  if(target){
    const d=toVec(target).sub(player.eye).normalize()
    player.yaw=Math.atan2(-d.x,-d.z)
    player.pitch=Math.asin(d.y)
    player.orient()
  }
}
// Advance the simulation exactly as main.js does, one 60 Hz tick at a time.
function tick(n=1,{fire=0,weapon=0}={}){
  const {arena,player,fx}=run
  const t0=performance.now()
  let worst=0
  for(let i=0;i<n;i++){
    const s=performance.now()
    arena.step(dt,{origin:player.eye,dir:player.dir,weapon,fire:i<fire})
    arena.crowd.step(dt,player.eye,player)
    fx.step(dt,arena)
    arena.dust.step(dt,arena)
    arena.score.tick(dt)
    run.step++
    worst=Math.max(worst,performance.now()-s)
  }
  return {step:run.step,mean:(performance.now()-t0)/n,worst}
}
function pose(eye,target,fov=63){
  const {camera}=run,p=toVec(eye),d=toVec(target).sub(p).normalize()
  camera.eye.copy(p)
  camera.yaw=Math.atan2(-d.x,-d.z)
  camera.pitch=Math.asin(d.y)
  camera.orient()
  return fov
}
function draw({eye,target,fov=63,look='day',quality='high',gun=false,reset=true,spot,mask=0,parts=false}){
  const {arena,camera,fx,weapon}=run
  // Close-ups follow things that move: an eval step fills run.spots.
  if(spot)({eye,target}=run.spots[spot])
  pose(eye,target,fov)
  const view=camera.view({fov,quality})
  view.look=look
  view.mask=mask
  view.aspect=canvas.width/canvas.height
  view.resetMotion=reset
  for(const car of arena.cars)updateCar(car,camera.eye,0)
  view.people=parts?null:renderer.people.library
  arena.crowd.build(view)
  const hand=gun?weapon.update(dt,arena.time,view.aspect,camera,arena):null
  const effects=fx.build(arena,view,camera)
  calls=triangles=0
  renderer.render(arena,view,effects,hand)
}
async function shot(options){
  const {w=1600,h=900,settle=32,ramp,lead=0}=options
  size(w,h)
  // Temporal passes need several frames of the same view to converge.
  // A ramp puts the mask on after `lead` frames, while the city goes on.
  for(let i=0;i<Math.max(1,settle);i++){
    if(ramp)tick(1)
    draw({...options,reset:i===0,...ramp&&{mask:ramp[Math.max(0,Math.min(i-lead,ramp.length-1))]}})
  }
  gl.finish()
  const error=gl.getError()
  const blob=await new Promise(done=>canvas.toBlob(done,options.type||'image/png',options.q||.92))
  const bytes=new Uint8Array(await blob.arrayBuffer())
  let text=''
  for(let i=0;i<bytes.length;i+=32768)text+=String.fromCharCode(...bytes.subarray(i,i+32768))
  return {data:btoa(text),error,calls,triangles:Math.round(triangles),step:run.step}
}
const nextFrame=()=>new Promise(done=>{const c=new MessageChannel();c.port1.onmessage=done;c.port2.postMessage(0)})
async function query(work){
  const q=gl.createQuery()
  gl.beginQuery(timer.TIME_ELAPSED_EXT,q)
  const start=performance.now()
  work()
  const cpu=performance.now()-start
  gl.endQuery(timer.TIME_ELAPSED_EXT)
  gl.flush()
  while(!gl.getQueryParameter(q,gl.QUERY_RESULT_AVAILABLE))await new Promise(done=>setTimeout(done,1))
  const gpu=gl.getParameter(timer.GPU_DISJOINT_EXT)?NaN:gl.getQueryParameter(q,gl.QUERY_RESULT)/1e6
  gl.deleteQuery(q)
  return {gpu,cpu}
}
const middle=a=>a.slice().sort((x,y)=>x-y)[a.length>>1]
// Whole-frame GPU and CPU cost at a still camera. The sun shadow refreshes
// on its own clock in the game, so report both a cached and a redrawn frame.
async function bench(options){
  const {w=1920,h=1080,frames=24}=options
  size(w,h)
  for(let i=0;i<6;i++)draw({...options,reset:i===0})
  const cached=[],full=[]
  for(let i=0;i<frames;i++){
    cached.push(await query(()=>draw({...options,reset:false})))
    renderer.nextShadow=-1
    full.push(await query(()=>draw({...options,reset:false})))
    await nextFrame()
  }
  const sum=list=>({gpu:+middle(list.map(a=>a.gpu)).toFixed(2),cpu:+middle(list.map(a=>a.cpu)).toFixed(2)})
  return {w,h,cached:sum(cached),shadowed:sum(full),calls,triangles:Math.round(triangles)}
}
// GPU time per render pass, when the renderer exposes a profiler hook.
async function passes(options){
  const {w=1920,h=1080,frames=12}=options
  size(w,h)
  for(let i=0;i<6;i++)draw({...options,reset:i===0})
  const totals=new Map()
  for(let n=0;n<frames;n++){
    const open=[]
    let active=null
    renderer.profile=name=>{
      if(active)gl.endQuery(timer.TIME_ELAPSED_EXT)
      active=null
      if(!name)return
      active=gl.createQuery()
      open.push([name,active])
      gl.beginQuery(timer.TIME_ELAPSED_EXT,active)
    }
    renderer.nextShadow=-1
    draw({...options,reset:false})
    renderer.profile(null)
    renderer.profile=null
    gl.flush()
    for(const [name,q] of open){
      while(!gl.getQueryParameter(q,gl.QUERY_RESULT_AVAILABLE))await new Promise(done=>setTimeout(done,1))
      const list=totals.get(name)||[]
      list.push(gl.getQueryParameter(q,gl.QUERY_RESULT)/1e6)
      totals.set(name,list)
      gl.deleteQuery(q)
    }
  }
  return Object.fromEntries([...totals].map(([k,v])=>[k,+middle(v).toFixed(3)]))
}
// Play the game loop as fast as it will go and report real frame pacing.
async function play({frames=240,fire=0,weapon=0,...options}){
  const {w=1920,h=1080}=options
  size(w,h)
  const times=[]
  for(let i=0;i<frames;i++){
    const start=performance.now()
    const sim=tick(1,{fire:i<fire?1:0,weapon})
    draw({...options,reset:i===0})
    // Force completion so the sample covers the GPU as well.
    const px=new Uint8Array(4)
    gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px)
    times.push({total:performance.now()-start,sim:sim.worst})
    if(i%20===0)await nextFrame()
  }
  const s=times.map(t=>t.total).sort((a,b)=>a-b),m=times.map(t=>t.sim).sort((a,b)=>a-b)
  const at=(a,p)=>+a[Math.min(a.length-1,Math.floor(a.length*p))].toFixed(2)
  return {frames,frame:{median:at(s,.5),p95:at(s,.95),p99:at(s,.99),worst:at(s,1)},
    sim:{median:at(m,.5),p95:at(m,.95),p99:at(m,.99),worst:at(m,1)},over16:s.filter(t=>t>16.7).length}
}
// The loop of the game without a wait for the card: what the processor does for
// a picture, split into the step of the city and the drawing.
async function steady({frames=240,sim=true,...options}){
  const {w=1879,h=922}=options,steps=[],draws=[]
  size(w,h)
  for(let i=0;i<frames;i++){
    const from=performance.now()
    if(sim)tick(1)
    const half=performance.now()
    draw({...options,reset:i===0})
    draws.push(performance.now()-half)
    steps.push(half-from)
    await nextFrame()
  }
  return {step:+middle(steps).toFixed(3),draw:+middle(draws).toFixed(3),calls,triangles:Math.round(triangles)}
}
function inspect(){
  const {arena,fx,counts}=run
  return {step:run.step,falling:arena.falling.length,rubble:arena.rubble.size,active:arena.active.size,
    ruins:arena.ruins.length,sprites:fx.sprites.length,chips:fx.chips.length,fires:fx.fires.length,
    towers:arena.score.counts.tower,floors:arena.score.counts.floors,score:arena.score.total,counts}
}
window.lab={
  ready:(async()=>{
    images=await loadArt()
    // Plain bodies stand in while the models of tools/people are missing.
    if(!images.people)images.people={...(await import('/test/helpers/people-body.js')).peopleBody(),pictures:[]}
    await Physics.ready()
    renderer=new Renderer(gl,images)
    reset()
    return {renderer:gl.getParameter(debugInfo?debugInfo.UNMASKED_RENDERER_WEBGL:gl.RENDERER),timer:!!timer}
  })(),
  reset,aim,tick,shot,bench,passes,play,steady,inspect,nativeRandom,
  eval:code=>new Function('run','renderer','gl','vec','THREE','return ('+code+')')(run,renderer,gl,vec)
}
