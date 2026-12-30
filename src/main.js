import './style.css'
import './map.css'
import {createUI} from './ui.js'
import {Scoreboard} from './stats.js'
import {Targets} from './game/targets.js'
import {Input} from './game/input.js'
import {renderSize,FrameMeter} from './game/viewport.js'
import {lighting} from './game/looks.js'
import {FrameBudget} from './game/performance.js'
import {CollapseMotion} from './game/motion.js'
import {Player} from './game/player.js'
import {Arena} from './game/arena.js'
import {bladeRay} from './game/melee.js'
import {Effects} from './game/effects.js'
import {Physics,stepSize} from './game/physics.js'
import {Renderer} from './game/renderer.js'
import {SoftwareRenderer} from './game/software.js'
import {Device} from './game/device.js'
import {AudioFX} from './game/audio.js'
import {TOOLS} from './game/common.js'
import {Crowd} from './game/crowd.js'
import {Response} from './game/response.js'
import {CityMap} from './map.js'
import {relocate} from './game/navigation.js'
import {dispersion,meteorSight,throwState} from './game/sighting.js'

let canvas=document.getElementById('game')
let gl=null
try{
  gl=canvas.getContext('webgl2',{alpha:false,depth:false,antialias:false,powerPreference:'high-performance'})
}catch(error){console.warn('WebGL 2 unavailable',error)}
const audio=new AudioFX()
const targetCanvas=document.getElementById('targets')
const targets=new Targets(targetCanvas)
const stats=new Scoreboard()
let arena,player,fx,device,renderer
let screen='menu', mode='free', elapsed=0, previous=0, accumulator=0, frameId
let loading
const budget=new FrameBudget()
const meter=new FrameMeter()
const meterPanel=document.getElementById('frame-meter')
let performanceInfo=false
let lastQuality,lastAdaptive
const maxDimension=gl?Math.min(4096,gl.getParameter(gl.MAX_TEXTURE_SIZE)):4096
const motion=new CollapseMotion()
let images

function load(){
  const files={sky:'harbor',asphalt:'asphalt',glassMap:'glass',smoke:'smoke',
    interiors:'interiors',concrete:'concrete',brick:'brick',stores:'stores',leaves:'canopy'}
  const embedded=JSON.parse(document.getElementById('texture-files')?.textContent||'{}')
  const textures=Object.entries(files).map(async ([name,file])=>{
    const image=new Image()
    image.src=embedded[file] || import.meta.env.BASE_URL+'art/'+file+'.webp'
    await image.decode()
    return [name,image]
  })
  return Promise.all([Physics.ready(),Promise.all(textures)]).then(([,loaded])=>{images=Object.fromEntries(loaded)})
}

const ui=createUI({
  start, pause, resume, menu, restart:()=>start(mode),
  change(settings){
    audio.configure(settings)
    if(lastQuality!==settings.quality||lastAdaptive!==settings.adaptive){
      budget.reset()
      lastQuality=settings.quality
      lastAdaptive=settings.adaptive
    }
  },
  sound(kind) {
    if(kind==='click')audio.unlock()
    audio.play(kind)
  }
},!gl)
audio.configure(ui.settings)
lastQuality=ui.settings.quality
lastAdaptive=ui.settings.adaptive

const input=new Input(canvas,{
  pause,
  action:key=>{
    if(key==='ControlLeft'||key==='ControlRight')return ui.notify('Use C to descend while moving')
    if(key==='KeyG')return ui.cycleLighting()
    if(key==='KeyJ'){
      performanceInfo=!performanceInfo
      meter.reset()
      meterPanel.hidden=!performanceInfo
      meterPanel.textContent='Measuring frame times…'
      return
    }
    if(key==='KeyK')return screenshot()
    if(key==='KeyM')return openMap()
    if(key==='KeyB')return stats.toggle()
    if(key==='KeyR')motion.discard()
    if(key==='KeyX'){
      // Handle a tap even if both key events fall between rendered frames.
      const target=targets.focus(arena,player)
      if(!target)return ui.notify('No exposed enemy in range')
      input.lookX=input.lookY=0
      return player.focus(target)
    }
    if(key==='KeyV')return vanish(!player.vanished)
    if(player.vanished&&['Fire','Enter','KeyE'].includes(key))vanish(false)
    player.action(key,arena,ui,audio)
  },
  cycle:inc=>player.action('Digit'+((player.weapon+inc+TOOLS.length)%TOOLS.length+1),arena,ui,audio)
})

let previouslyHidden=false
const map=new CityMap({
  close:()=>leaveMap(false),
  jump:target=>{
    if(relocate(arena,player,target))leaveMap(true)
    else map.refresh()
  }
})

function vanish(on){
  if(on===player.vanished)return
  player.vanished=on
  if(on){
    arena.melee=null
    if(arena.held){
      arena.physics.hold(arena.held,false)
      arena.held.body.enableCcd(false)
      arena.held=null
    }
    player.tether=null
    player.flying=true
    player.velocity.set(0,0,0)
    input.release('Fire');input.release('Enter');input.tap=false
  }else player.arrival=1.5
  arena.emit(on?'vanish':'arrival',player.eye.clone(),3)
}
function openMap(){
  if(map.visible||screen!=='playing')return
  previouslyHidden=player.vanished
  vanish(true)
  // The map skips the camera mix while the city keeps simulating.
  // Fade active voices here so a rev or cutting loop cannot latch.
  audio.pause()
  input.disable()
  document.body.classList.add('mapping')
  map.show(arena,player)
}
function leaveMap(jumped,resumeInput=true){
  if(!map.visible)return
  map.hide()
  budget.clearSamples()
  motion.discard()
  document.body.classList.remove('mapping')
  if(!jumped)vanish(previouslyHidden)
  if(resumeInput){
    input.enable()
    input.lock()
    audio.unlock()
  }
}
document.addEventListener('visibilitychange',()=>{
  if(document.hidden&&map.visible)pause()
})

let captureRequested=false,hideWeapon=false,encodingCapture=false
function screenshot(){
  if(captureRequested||encodingCapture)return
  input.captureUntil=performance.now()+3000
  captureRequested=true
  hideWeapon=input.held('ShiftLeft')||input.held('ShiftRight')
}
function saveCapture(){
  captureRequested=hideWeapon=false
  // Capture before the browser discards the WebGL drawing buffer. The HUD
  // lives separately in the DOM, keeping the PNG clear of interface elements.
  encodingCapture=true
  canvas.toBlob(blob=>{
    encodingCapture=false
    if(!blob){ui.notify('Unable to capture this frame');return}
    const link=document.createElement('a')
    link.href=URL.createObjectURL(blob)
    link.download='Faultline-'+new Date().toISOString().replaceAll(':','-')+'.png'
    link.click()
    setTimeout(()=>URL.revokeObjectURL(link.href),30000)
    if(!player?.cleanView&&screen==='playing')ui.notify('Screenshot captured')
  },'image/png')
}

// Keep the run safe if the browser reserves a shortcut such as Ctrl+W.
// Release the native close warning once the user leaves this session.
function protectRun(event){
  event.preventDefault()
  event.returnValue=true
}

function changeScreen(next) {
  cancelAnimationFrame(frameId)
  if(map.visible)leaveMap(false,false)
  screen=next
  if(next==='playing'||next==='pause')window.addEventListener('beforeunload',protectRun)
  else window.removeEventListener('beforeunload',protectRun)
  ui.show(next,arena?.score)
  stats.show(next)
  if(next==='playing'){
    input.enable()
    previous=0
    meter.reset()
    budget.clearSamples()
    frameId=requestAnimationFrame(loop)
  }else if(next!=='loading'){
    input.disable()
    audio.pause()
  }
}

function pause() {
  if(screen==='playing')changeScreen('pause')
}
function resume() {
  if(screen!=='pause')return
  audio.unlock()
  input.lock()
  changeScreen('playing')
}
function releaseRun(){
  motion.discard()
  captureRequested=hideWeapon=false
  targets.releaseRun()
  map.releaseRun()
  renderer?.releaseRun()
  arena?.dispose()
  arena=player=device=fx=null
}
function menu() {
  changeScreen('menu')
  releaseRun()
}
function emit(kind,p,size=1,dir=null,obj=null){
  if(kind==='excavate')fx.craters=arena.craters
  if(kind==='slabLand'){
    device.landing(size,p,player)
    audio.landing(p,size,player.eye)
    return
  }
  if(kind==='impact'&&obj?.kind==='falling'){
    const speed=obj.contactSpeed||obj.velocity?.length()||size*.55
    device.landing(.5*(obj.mass||obj.liveVolume||8)*speed*speed,p,player)
  }
  fx.emit(kind,p,size,player.eye,dir,obj)
  arena?.crowd?.event(kind,p,size,dir,obj)
  arena?.response?.event(kind,p,size)
  if(kind==='shoot'||kind==='throw'||kind==='meteor'||kind==='well'||kind==='auto')device.fire(kind)
  audio.play(kind==='bladeHit'?obj.material+'Cut':kind,p,size,obj)
}
async function start(nextMode) {
  if(screen==='loading'||screen==='playing')return
  mode=nextMode
  audio.unlock()
  changeScreen('loading')
  input.lock()
  try{
    await (loading??=load())
    if(arena)releaseRun()
    if(!renderer){
      try{
        if(gl?.isContextLost?.())throw new Error('WebGL context lost while loading')
        renderer=gl?new Renderer(gl,images):new SoftwareRenderer(canvas,images)
      }catch(error){fallbackGraphics(error)}
    }
    player=new Player()
    device=new Device()
    fx=new Effects()
    arena=new Arena(mode,emit)
    stats.bind(arena.score)
    arena.fx=fx
    arena.crowd=new Crowd(arena)
    arena.response=new Response(arena,player)
    elapsed=accumulator=0
    budget.reset()
    changeScreen('playing')
    if(!gl)ui.notify('Compatibility mode • Enable WebGL 2 for full detail')
    audio.play('start')
    if(document.hidden)pause()
  }catch(error){loading=null;failed(error)}
}

function failed(error) {
  console.error(error)
  const playing=screen==='playing'
  menu()
  const detail=String(error?.message||error?.name||error).slice(0,230)
  ui.error('Faultline '+document.querySelector('.version').textContent.trim()+' · '+detail,playing)
}

// A canvas with a WebGL context cannot provide a 2D context. Replace just
// the surface and its local handlers. Keep the world, camera, inputs, HUD
// and the pending screenshot in the same game loop.
function fallbackGraphics(error){
  if(!gl)throw error
  const original=canvas
  const next=original.cloneNode(false)
  next.width=next.height=2
  const fallback=new SoftwareRenderer(next,images)
  if(!fallback.ctx)throw error
  console.warn('Using compatibility graphics',error)
  const old=gl
  gl=null
  renderer=fallback
  original.replaceWith(next)
  canvas=next
  input.bindCanvas(next)
  budget.reset()
  ui.useCompatibility()
  resize(1,'low')
  try{
    if(!old.isContextLost?.())old.getExtension?.('WEBGL_lose_context')?.loseContext?.()
  }catch{}  // Driver cleanup is optional once the new surface is live.
  ui.notify('Compatibility graphics active')
}

canvas.addEventListener('webglcontextlost',event=>{
  event.preventDefault()
  if(!gl||event.target!==canvas)return
  if(!images)return
  try{fallbackGraphics(new Error('WebGL context lost'))}catch(error){failed(error)}
})

function resize(resolution,active) {
  const requested=gl?ui.settings.quality:'low'
  const {width,height}=renderSize(innerWidth,innerHeight,devicePixelRatio,requested,active,resolution,!gl,maxDimension)
  // Shrink before growing to avoid an intermediate full-width portrait
  // buffer when the window changes its orientation.
  if(width<canvas.width)canvas.width=width
  if(height!==canvas.height)canvas.height=height
  if(width>canvas.width)canvas.width=width
}

function frame(now) {
  const age=previous?Math.max(0,(now-previous)/1000):0
  const dt=Math.min(.11,age)
  previous=now
  elapsed+=age
  if(!map.visible)budget.sample(age,ui.settings.adaptive)
  const rendering=budget.settings(gl?ui.settings.quality:'low',!gl)
  arena.detail=rendering.detail
  if(!map.visible)resize(rendering.scale,rendering.quality)
  const simStart=performance.now()
  player.look(dt,input,ui.settings)
  if(!map.visible&&input.held('KeyX'))player.focus(targets.focus(arena,player),dt)
  const simTime=dt*(player.slow?.25:1)
  // Mouse look and flight remain responsive during time dilation. The rigid
  // body solver and every weapon share a fixed 60 Hz simulation clock.
  if(dt>0&&!map.visible){
    const steps=Math.ceil(dt/stepSize)
    const rescue=player.waterRescue
    for(let i=0;i<steps;i++)player.move(dt/steps,input,arena)
    if(player.waterRescue>rescue)ui.notify('Flight engaged over water')
  }
  accumulator+=simTime
  while(accumulator>=stepSize){
    motion.beforeStep(arena)
    arena.step(stepSize,{origin:player.eye,dir:player.dir,weapon:player.weapon,fire:input.consumeFire()})
    arena.crowd.step(stepSize,player.eye,player)
    fx.step(stepSize,arena)
    accumulator-=stepSize
  }
  arena.score.tick(age)
  stats.refreshPeople()
  const drawStart=performance.now()
  if(!player.cleanView||map.visible)map.draw(arena,player)
  if(map.visible){
    if(arena.score.ended)changeScreen('end')
    return
  }
  const view=player.view(ui.settings)
  motion.frame(view,accumulator/stepSize)
  view.quality=rendering.quality
  view.look=ui.settings.look
  view.software=!gl
  view.aspect=canvas.width/canvas.height
  arena.crowd.build(view)
  const weapon=device.update(dt,elapsed,canvas.width/canvas.height,player,arena)
  const visibleWeapon=player.cleanView||hideWeapon||player.vanished?null:weapon
  const effects=fx.build(arena,view,player)
  try{
    renderer.render(arena,view,effects,visibleWeapon)
  }catch(error){
    fallbackGraphics(error)
    view.software=true
    view.quality='low'
    view.aspect=canvas.width/canvas.height
    renderer.render(arena,view,effects,visibleWeapon)
  }
  if(captureRequested)saveCapture()
  if(performanceInfo){
    const sample=meter.add(age)
    const key=(gl?lighting(view.look).name:'Compatibility')+'  ·  '+view.quality+'  ·  '+canvas.width+' × '+canvas.height
    if(sample||meterPanel.dataset.key!==key){
      meterPanel.dataset.key=key
      meterPanel.textContent=key+'\n'+(sample||'Measuring frame times…')
    }
  }
  targetCanvas.hidden=!ui.settings.targets||player.cleanView||!arena.response.level
  if(!targetCanvas.hidden)targets.draw(arena,view,player)
  const tool=TOOLS[player.weapon]
  const solid=arena.held||player.cleanView?null:arena.physics.ray(player.eye,player.dir,175,null,true)
  const target=solid?.obj
  const aim=tool.reach&&!arena.held&&!player.cleanView&&!player.vanished?
    bladeRay(arena,player.eye,player.dir,tool.reach,solid):solid
  const label=target?.vehicle?'vehicle':['desk','chair'].includes(target?.kind)?target.kind:''
  audio.update(player.eye,player.dir,player.velocity.length(),player.slow,!!arena.beam,!!arena.held,arena,fx)
  ui.update({
    view,simTime:arena.time,strikes:arena.strikes,spread:dispersion(arena),
    throwState:arena.held&&!player.cleanView?throwState(arena,player.eye,player.dir):null,
    meteor:player.weapon===3&&!arena.held&&!player.cleanView&&!player.vanished?meteorSight(arena,player.eye,player.dir):null,
    edgeAim:input.edgeAim,
    fps:ui.settings.fps?budget.fps:null,score:arena.score,weapon:player.weapon,cooldowns:arena.cooldowns,heat:arena.heat,overheat:arena.overheat,
    flying:player.flying,slow:player.slow,holding:!!arena.held,tether:!!player.tether,
    melee:arena.melee,targetDistance:aim?.dist??Infinity,
    target:label,cleanView:player.cleanView,hidden:player.vanished,arrival:player.arrival,response:arena.response,
    hit:fx.hit,yaw:player.yaw,height:player.eye.y,speed:player.velocity.length(),time:elapsed,
    locked:input.locked,firing:input.held('Fire')||input.held('Enter')
  })
  budget.record(drawStart-simStart,performance.now()-drawStart)
  if(arena.score.ended) {
    changeScreen('end')
    audio.play('end')
  }
}
function loop(now) {
  if(screen!=='playing')return
  try{
    frame(now)
    if(screen==='playing')frameId=requestAnimationFrame(loop)
  }catch(error){failed(error)}
}

