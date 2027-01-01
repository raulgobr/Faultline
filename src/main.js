import './style.css'
import './map.css'
import './pad.css'
import './pages.css'
import {createUI} from './ui.js'
import {startOf} from './pages.js'
import {conclude} from './result.js'
import {texts} from './hud-room.js'
import {collectMarks} from './hud-marks.js'
import {Graphics} from './graphics.js'
import {Capture} from './capture.js'
import {CityMap} from './map.js'
import {isOffered,pageNamed,pageOf} from './window-tabs.js'
import {beat,createRun,settle,rehearse,loadWork,cityWork} from './startup.js'
import {Progress,mark,turn} from './game/progress.js'
import {NextRun} from './game/next-run.js'
import {Targets,huntedByEnemies} from './game/targets.js'
import {Input} from './game/input.js'
import {Pad,inputLabel} from './game/gamepad.js'
import {Rumble} from './game/pad-rumble.js'
import {toolWheel} from './pad-wheel.js'
import {renameKeys} from './hud-keys.js'
import {mapControls} from './pad-map.js'
import {steer} from './hud-focus.js'
import {FrameMeter,renderSize} from './game/viewport.js'
import {AUTO,lighting} from './game/looks.js'
import {StepClock} from './game/clock.js'
import {FrameBudget,tiers} from './game/performance.js'
import {CollapseMotion} from './game/motion.js'
import {bladeRay,reachOf} from './game/melee.js'
import {slotOf} from './game/slots.js'
import {mindMask} from './game/mask.js'
import {Faults} from './faults.js'
import {Guide} from './guide.js'
import {stepSize} from './game/physics.js'
import {AudioFX} from './game/audio.js'
import Workshop from './game/audio-workshop.js?worker&inline'
import Band from './game/audio-music-workshop.js?worker&inline'
import {TOOLS,vec} from './game/common.js'
import {relocate} from './game/navigation.js'
import {dispersion,meteorSight,throwState} from './game/sighting.js'
import {drive,look} from './game/pilot.js'
import {promptOf} from './game/prompt.js'
import {hearSystems,pressSystems} from './game/systems.js'
import {Career} from './game/career.js'
import {spare} from './game/spare.js'

const audio=new AudioFX(()=>new Workshop(),()=>new Band())
const targetCanvas=document.getElementById('targets')
const targets=new Targets(targetCanvas,texts.map(id=>document.getElementById(id)))
// Prompts and messages come and go. Labels of enemies make room at once.
const moved=new ResizeObserver(()=>{targets.measureAt=0})
targets.panels.forEach(panel=>moved.observe(panel))
const clock=new StepClock(stepSize)
const budget=new FrameBudget()
const meter=new FrameMeter()
const motion=new CollapseMotion()
const faults=new Faults()
const guide=new Guide()
const career=new Career()
const meterPanel=document.getElementById('frame-meter')
// Touch screens mostly come with small graphics cards.
const autoStart=matchMedia('(pointer:coarse)').matches?'medium':'high'
const jump=20              // metres in one frame that count as a camera cut
// Seconds that the last picture of a run stands, and how fast the city goes on meanwhile.
const FINALE=3, FINALE_RATE=.25
let run,arena,player,fx,device,input
// `tour` is the number of the city since Play, each of them paying more than the one before.
let screen='menu', mode='free', tour=1, elapsed=0, previous=0, finale=null, frameId
let showsTimes=false, simulated=0, drawn=0, lastScale=1, lastEye=null
let page='map', over=false // the page of the window that was open last, and whether it lies over a menu

const graphics=new Graphics(document.getElementById('game'),{
  base:import.meta.env.BASE_URL,
  replaced:canvas=>input?.bindCanvas(canvas),
  interrupted:recover,
  opening(){
    const {scale,quality}=budget.settings(ui.settings.quality,false,autoStart)
    graphics.resize(imageChoice(scale))
    return {look:chosenLook(),quality:tiers.indexOf(quality)}
  }
})
const capture=new Capture({
  saved(){if(!player?.cleanView&&screen==='playing')ui.notify('Screenshot captured')},
  failed(){ui.notify('Unable to capture this frame')}
})

const ui=createUI({
  start, pause, resume, menu, page:openPage, restart:()=>start(mode), next:()=>start(mode,tour+1),
  change(settings){
    audio.configure(settings)
    showTimes(settings.times)
    if(arena)arena.difficulty=settings.difficulty
    budget.cut()
    retune()
  },
  size:()=>renderSize(innerWidth,innerHeight,devicePixelRatio,{...imageChoice(1),maxDimension:graphics.largest}),
  sound(kind) {
    if(kind==='click')audio.unlock()
    audio.play(kind)
  }
},graphics.software)
ui.show('menu',undefined,{career})
audio.configure(ui.settings)
showTimes(ui.settings.times)

input=new Input(graphics.canvas,{
  pause,
  action:key=>{
    // The light belongs to the city. Only the free sandbox lets him turn it.
    if(key==='KeyG'&&arena.score.mode!=='sandbox')return
    if(key==='KeyG')return ui.cycleLighting()
    if(key==='KeyJ')return ui.toggle('times')
    if(key==='KeyK'){
      if(hides())return
      input.captureUntil=performance.now()+3000
      // While the screen is hidden the weapon stays out of the picture as well.
      return capture.request(player.cleanView)
    }
    if(key==='Tab'||pageOf(key))return openPage(pageOf(key))
    if(key==='KeyR')motion.discard()
    if(key==='KeyX'){
      // Handle a tap even if both key events fall between rendered frames.
      const target=targets.focus(arena,player,true)
      if(!target){
        ui.notify('No exposed enemy in range')
        return false
      }
      input.lookX=input.lookY=0
      return player.focus(target)
    }
    if(key==='KeyV'){
      // Nothing left to vanish with. Whoever sits in a vehicle stays there.
      const wait=arena.cloak?.refusal('vanishing',arena.cloak.readyIn)
      if(wait)return ui.notify(wait)
      player.dismount(arena)
      return vanish(!player.vanished)
    }
    if(player.vanished&&['Fire','Enter','KeyE','KeyZ'].includes(key))vanish(false)
    // The map alone, until the window with all its pages takes the key further up.
    if(key==='Tab')return openMap()
    if(key==='Second'){
      if(player.vanished)vanish(false)
      // With charges in hand the right button sets them off, like the old Y.
      if(igniting())key='KeyY'
    }
    if(pressSystems(arena,key,player,ui,audio))return
    player.action(key,arena,ui,audio)
  },
  cycle:way=>player.cycle(way,arena,audio)
})
renameKeys(inputLabel)
const igniting=()=>!!arena.charges?.inHand&&!arena.held
// Shift + K hides the screen and brings it back. Only the Shift of the keyboard counts: a
// gamepad holds it for a boost.
function hides(){
  if(!input.keys.has('ShiftLeft')&&!input.keys.has('ShiftRight'))return false
  player.cleanView=!player.cleanView
  return true
}

let stance=null
const map=new CityMap({
  career,
  close:()=>over?pause():leaveMap(false),
  turn:id=>openPage(id,over),
  jump:target=>{
    // Asked before he lands, since nobody has him in sight right after that.
    const {cloak}=arena,costs=cloak?.seen
    if(!relocate(arena,player,target))return map.refresh()
    if(costs)cloak.spend()
    leaveMap(true)
  }
})
const pad=new Pad(input,{
  where:()=>map.visible?'map':screen==='playing'?'play':screen==='loading'?'':'menu',
  navigate:ui.navigate,
  start:()=>screen==='pause'?resume():ui.navigate('press'),
  scroll(dy){
    for(const id of ['console-body','panel-body'])document.getElementById(id).scrollTop+=dy
  },
  map:mapControls(map,steer),
  wheel:toolWheel(()=>slotOf(player.weapon)),
  seated:()=>!!player.craft,
  winged:()=>!!player.craft?.wings,
  marked:()=>!!targets.lock
})
const rumble=new Rumble(pad,()=>ui.settings.vibration)

function vanish(on){
  if(on===player.vanished)return
  if(on)arena.cloak?.hide(exposed)
  player.vanished=on
  if(on){
    arena.melee=null
    if(arena.held){
      arena.physics.hold(arena.held,false)
      arena.held.body.enableCcd(false)
      arena.held=null
    }
    player.flying=true
    player.velocity.set(0,0,0)
    input.release('Fire');input.release('Enter');input.tap=false
  }else player.arrival=Math.max(player.arrival,1.5)
  arena.emit(on?'vanish':'arrival',player.eye.clone(),3)
}
// The charge is used up, and they see the player again. Behind the open map he then stands as
// he stood before, and the map tells him.
function exposed(){
  vanish(false)
  if(map.visible)player.resume({...stance,vanished:false,arrival:player.arrival})
  else arena.emit('notice',player.eye.clone(),1,null,
    {text:'You are visible again',sub:'The charge is full again in 40 seconds',tone:'bad'})
}
function openMap(){
  if(map.visible||screen!=='playing')return
  stance=player.stance()
  // Seen, and with an empty charge, he stays visible behind the map.
  if(!arena.cloak?.readyIn)vanish(true)
  arena.cloak?.open()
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
  budget.cut()
  motion.discard()
  document.body.classList.remove('mapping')
  // Whoever is visible by now has run out of charge, or something has moved him meanwhile.
  // What he was before the map opened does not count any more.
  if(!jumped&&player.vanished){
    vanish(stance.vanished)
    player.resume(stance)
  }
  if(resumeInput){
    input.enable()
    input.lock()
    audio.unlock()
  }
}
document.addEventListener('visibilitychange',()=>{
  if(document.hidden&&map.visible)pause()
})

// Keep the run safe if the browser reserves a shortcut such as Ctrl+W.
// Release the native close warning once the user leaves this session.
function protectRun(event){
  event.preventDefault()
  event.returnValue=true
}

function showTimes(on){
  if(on===showsTimes)return
  showsTimes=on
  meter.reset()
  meterPanel.hidden=!on
  meterPanel.textContent='Measuring frame times…'
}
// The light that the player has chosen is for the free sandbox. In a run it changes by itself.
function chosenLook(){return mode==='sandbox'?ui.settings.look:AUTO}

// What is safe of this run goes to the career, and the career goes to the storage. Whoever
// leaves while he is hunted leaves half of the haul behind.
function bank(leaving){
  if(leaving)arena?.haul?.leave()
  arena?.perks?.settle()
  career.save()
}
window.addEventListener('pagehide',()=>bank(true))

// `result` is what the last page shows, see result.js.
function changeScreen(next,result) {
  cancelAnimationFrame(frameId)
  if(map.visible)leaveMap(false,false)
  // Once for every run: what comes after its last page has nothing more to keep.
  if(next!=='playing'&&(screen==='playing'||screen==='pause'))bank(next!=='pause')
  screen=next
  document.body.classList.remove('finale')
  if(next==='playing'||next==='pause')window.addEventListener('beforeunload',protectRun)
  else window.removeEventListener('beforeunload',protectRun)
  ui.show(next,arena?.score,{haul:arena?.haul,tour,result,career})
  if(next==='playing'){
    input.enable()
    previous=0
    lastEye=null
    clock.resume()
    meter.reset()
    budget.cut()
    frameId=requestAnimationFrame(loop)
  }else if(next!=='loading'){
    input.disable()
    audio.pause()
  }
}

// The window, see window-tabs.js. Behind the map the city goes on, behind the other pages it
// stands still. `menu` is whether the window lies over the pause page or the title page,
// which then comes back when it closes.
function openPage(id=page,menu=screen!=='playing'){
  id=pageNamed(id)
  if(!isOffered(id,arena))return
  over=menu
  if(arena)page=id
  if(id==='map'){
    if(screen==='pause')changeScreen('playing')
    return openMap()
  }
  pause()
  ui.openPage(id,{arena,player,career,ui,menu,close:resume,play,restart:()=>start(mode),turn:id=>openPage(id,menu)})
}
// Goes on with this city, or with a new one from the title page.
async function play(then){
  if(screen==='pause')resume()
  else await start('free')
  if(screen==='playing')then?.(arena,player)
}
function pause() {
  if(screen!=='playing')return
  // Whoever looks for the lost display presses Esc. After that it is there again.
  player.cleanView=false
  changeScreen('pause')
}
function resume() {
  if(screen!=='pause')return
  audio.unlock()
  input.lock()
  changeScreen('playing')
}
function releaseRun(){
  motion.discard()
  capture.cancel()
  targets.releaseRun()
  map.releaseRun()
  guide.start(null)
  audio.releaseRun()
  if(arena)graphics.releaseRun()
  arena?.dispose()
  run=arena=player=device=fx=null
}
function menu() {
  changeScreen('menu')
  releaseRun()
  background()
}
function emit(run,kind,p,size=1,dir=null,obj=null){
  const {arena,player,fx,device,live}=run
  if(kind==='notice'){
    if(live){ui.banner?.(obj);audio.play('notice',null,1,obj)}
    return
  }
  if(kind==='excavate')fx.craters=arena.craters
  if(kind==='slabLand'){
    device.landing(size,p,player)
    if(live)audio.landing(p,size,player.eye)
    return
  }
  if(kind==='impact'&&obj?.kind==='falling'){
    const speed=obj.contactSpeed||obj.velocity?.length()||size*.55
    device.landing(.5*(obj.mass||obj.liveVolume||8)*speed*speed,p,player)
  }
  fx.unpaid=!!arena?.unpaid
  fx.emit(kind,p,size,player.eye,dir,obj)
  arena?.dust?.event(kind,p,size,dir,obj)
  arena?.crowd?.event(kind,p,size,dir,obj)
  arena?.response?.event(kind,p,size)
  if(arena?.listeners)hearSystems(arena,kind,p,size,dir,obj)
  if(kind==='shoot'||kind==='throw'||kind==='meteor'||kind==='well'||kind==='auto')device.fire(kind)
  if(!live)return
  if(kind==='collapse')player.fillSlow()
  rumble.feel(kind,p,size,obj,player)
  audio.play(kind==='bladeHit'?obj.material+'Cut':kind,p,size,obj,dir)
}

// The next city is generated, settled and drawn behind the menu or the
// results. Play then starts at once, or shows how far that work has come.
const next=new NextRun({make:makeRun,show:practise})
let tuned='', tuning
async function makeRun(){
  const first=!graphics.ready
  mark('begins')
  const progress=new Progress(ui.progress,first?loadWork:cityWork)
  // Shaders take longest, and compile while everything else is made.
  const [,run]=await Promise.all([first&&graphics.prepare(progress.pause),(async()=>{
    await turn()
    // Recordings are synthesised now. The browser keeps the device silent
    // until the first click.
    if(first)audio.unlock()
    await progress.pause('sound')
    return createRun(emit,progress)
  })()])
  await Promise.all([settle(run,progress),first&&graphics.complete(progress.pause)])
  progress.close('shader')
  mark('work',progress.spent)
  run.progress=progress
  return run
}
const imageKey=({quality,scale})=>[quality,scale].join()
// The first frames upload the city and let the driver finish its programs.
async function practise(run){
  tuned=imageKey(ui.settings)
  await graphics.provide(run.progress.pause)
  ui.practise(true)
  try{
    await rehearse(run,graphics,()=>{
      const rendering=budget.settings(ui.settings.quality,graphics.software,autoStart)
      graphics.resize(imageChoice(rendering.scale))
      const view=compose(run.player,rendering)
      view.alpha=1
      map.draw(run.arena,run.player)
      paint(run,view,stepSize)
      overlay(run,view)
    })
  }finally{ui.practise(false)}
}
async function background(){
  try{
    await next.prepare()
    if(screen==='menu')await next.rehearse()
    if(!next.ready)return
    ui.progress(1)
    document.body.dataset.ready='true'
    graphics.spare(()=>screen==='menu')
  }catch(error){
    // Play tries again and reports what is wrong.
    console.warn('Preparation failed',error)
    ui.progress(1)
  }
}
// Another quality or size chosen in the menu is drawn there as well.
function retune(){
  if(screen!=='menu'||!next.run||tuned===imageKey(ui.settings))return
  next.stale()
  clearTimeout(tuning)
  tuning=setTimeout(()=>{if(screen==='menu'&&!next.ready)background()},300)
}

// A run begins in the first city of a tour, and its last page leads on to the next one.
async function start(nextMode,city=1) {
  if(screen==='loading'||screen==='playing')return
  mode=nextMode
  tour=city
  audio.unlock()
  input.lock()
  try{
    if(!next.ready||!graphics.ready)changeScreen('loading')
    if(arena)releaseRun()
    begin(await next.finish())
  }catch(error){failed(error)}
}
function begin(made){
  run=made
  document.body.dataset.ready=''
  ;({arena,player,fx,device}=run)
  run.live=true
  faults.reset()
  arena.score.mode=mode
  arena.tour=tour
  arena.difficulty=ui.settings.difficulty
  // Nothing that happens in the free sandbox counts.
  arena.career=mode==='sandbox'?null:career
  arena.perks?.refresh()
  const place=startOf(career,ui.settings)
  if(place)arena.gifts?.start?.(place)
  page='map'
  elapsed=0
  finale=null
  changeScreen('playing')
  if(graphics.software)simple()
  audio.play('start')
  if(document.hidden)pause()
}

function failed(error) {
  console.error(error)
  const playing=screen==='playing'
  next.drop()
  changeScreen('menu')
  releaseRun()
  const detail=String(error?.message||error?.name||error).slice(0,230)
  ui.error('Faultline '+document.querySelector('.version').textContent.trim()+' · '+detail,playing)
}

// Drawing stopped because the driver was reset or replaced. The city holds
// still, the renderer is built again, and the run goes on where it was.
let recovering=false
async function recover(){
  capture.cancel()
  if(recovering||!graphics.started)return
  recovering=true
  next.stale()
  // No frame follows for a while that could end a siren or a running saw.
  audio.pause()
  if(screen==='playing')ui.notify('Restoring graphics',Infinity)
  try{
    const quiet=new Progress(()=>{})
    while(!graphics.ready)await graphics.complete(quiet.pause)
    motion.discard()
    clock.resume()
    budget.cut()
    previous=0
    if(graphics.software)simple()
    else if(screen==='playing')ui.notify('Graphics restored')
    if(next.run&&screen==='menu')background()
  }catch(error){failed(error)}
  finally{recovering=false}
}
function simple(){
  ui.useCompatibility()
  ui.notify(graphics.reason+' • Simple graphics in use')
}

// What the player and the frame budget ask for, see renderSize.
function imageChoice(level){
  const {quality,scale}=ui.settings
  return {auto:quality==='auto'?autoStart:null,scale,level,compatible:graphics.software}
}
function compose(player,rendering){
  const view=player.view(ui.settings),{width,height}=graphics.canvas
  view.quality=rendering.quality
  view.lod=rendering.lod
  Object.assign(view,arena?.daytime?.follow(chosenLook())??{look:lighting(chosenLook()).id})
  if(arena?.score.ended)view.slow=true
  view.sharpen=ui.settings.sharpen
  view.software=graphics.software
  view.aspect=width/height
  return view
}

function frame(now) {
  const age=previous?Math.max(0,(now-previous)/1000):0
  previous=now
  if(!graphics.ready)return
  elapsed+=age
  const rendering=pace(age,now)
  const begun=performance.now()
  spare.begin()
  const steps=clock.advance(age,arena.score.ended?FINALE_RATE:player.rate)
  simulate(steps,clock.dt)
  arena.score.tick(age)
  const drawing=performance.now()
  if(!player.cleanView||map.visible)map.draw(arena,player)
  if(!map.visible)draw(rendering,age)
  const done=performance.now()
  simulated=drawing-begun
  drawn=done-drawing
  budget.record(simulated,drawn)
  clock.record(steps,simulated/1000,drawn/1000)
  if(arena.score.ended)finish(age)
}
// The run is over, and the career knows it from the first moment on. The last picture
// stands a little longer, slow and without the display. Then the page tells the rest.
function finish(age){
  finale??={page:conclude(arena,career),left:FINALE}
  document.body.classList.add('finale')
  finale.left-=age
  if(finale.left>0)return
  changeScreen('end',finale.page)
  audio.play('end')
  background()
}
// Decides on size and detail for this frame.
function pace(age,now){
  const {quality}=ui.settings,{card}=graphics
  if(!map.visible){
    if(lastEye&&lastEye.distanceToSquared(player.eye)>jump*jump)budget.cut()
    lastEye=(lastEye??player.eye.clone()).copy(player.eye)
    if(card)budget.observe(card.waiting(),card.ms)
    budget.sample(age,quality==='auto'||graphics.software)
  }
  const rendering=budget.settings(quality,graphics.software,autoStart)
  arena.detail=rendering.detail
  if(!map.visible){
    if(capture.prepare(graphics)){
      budget.cut()
      return rendering
    }
    // A resized window is a cut. A size chosen by the budget is not.
    if(graphics.resize(imageChoice(rendering.scale),now)&&rendering.scale===lastScale)budget.cut()
    lastScale=rendering.scale
  }
  return rendering
}
function simulate(steps,dt){
  arena.daytime.follow(chosenLook())
  if(arena.charges)arena.charges.held=input.held('KeyY')
  if(input.held('Second')&&igniting())arena.charges.held=true
  if(player.runSlow(dt,arena))audio.play('slow')
  mindMask(player,arena,dt,ui.settings.mask!==false)
  player.look(dt,input,ui.settings)
  // Mouse look and flight remain responsive during time dilation. The rigid
  // body solver and every weapon share a fixed 60 Hz simulation clock.
  if(dt>0&&!map.visible&&!player.craft){
    const moves=Math.ceil(dt/stepSize-.01)
    const rescue=player.waterRescue
    for(let i=0;i<moves;i++)player.move(dt/moves,input,arena)
    if(player.waterRescue>rescue)ui.notify('Flight engaged over water')
  }
  // He may be seen behind the open map, and is not protected there for longer than elsewhere.
  if(map.visible&&!player.craft)player.arrival=Math.max(0,player.arrival-dt)
  // From where the player is now. The shots of this frame start there.
  if(!map.visible&&targets.follows(arena,input.held('KeyX'))){
    const target=targets.focus(arena,player)
    player.focus(target,dt,targets.steady)
  }
  for(let i=0;i<steps;i++){
    // The picture blends the last two states, so only the last step matters.
    if(i===steps-1&&clock.alpha<1)motion.beforeStep(arena)
    // A vehicle belongs to the city: it moves with the clock of the solver.
    arena.step(stepSize,player.craft?drive(arena,player,map.visible?null:input,stepSize):
      {origin:player.eye,dir:player.dir,weapon:player.weapon,fire:input.consumeFire(),rate:player.rate})
    arena.crowd.step(stepSize,player.eye,player)
    fx.step(stepSize,arena)
    arena.dust.step(stepSize,arena)
  }
}
function draw(rendering,age){
  const view=compose(player,rendering)
  motion.frame(view,clock.alpha)
  run.arena.indoors.ride.view(view)
  run.arena.cableway?.view(view)
  look(arena,player,view,age)
  if(!paint(run,view,clock.dt))return recover()
  capture.drawn(graphics)
  if(showsTimes)measure(view,age)
  audio.update(player.eye,player.dir,player.velocity.length(),!!view.slow,!!arena.beam,!!arena.held,arena,fx)
  overlay(run,view)
}
function paint({arena,player,fx,device},view,dt){
  view.people=graphics.people
  arena.crowd.build(view)
  const weapon=device.update(dt,elapsed,view.aspect,player,arena)
  // Shift + K takes the display away, never the weapon: that looks like a fault of the game.
  const visibleWeapon=capture.clean||player.vanished||player.craft?null:weapon
  const effects=fx.build(arena,view,player)
  return graphics.draw(arena,view,effects,visibleWeapon)
}
function measure(view,age){
  const {width,height}=graphics.canvas
  const sample=meter.add(age,{simulation:simulated,drawing:drawn,card:graphics.card?.ms})
  const key=(graphics.software?'Simple graphics':lighting(view.look).name)+'  ·  '+view.quality+'  ·  '+width+' × '+height
  if(!sample&&meterPanel.dataset.key===key)return
  meterPanel.dataset.key=key
  meterPanel.textContent=key+'\n'+(sample||'Measuring frame times…')
}
const toward=vec()
function overlay({arena,player,fx},view){
  const marks=collectMarks(arena),enemies=ui.settings.targets
  targetCanvas.hidden=player.cleanView||!marks.length&&!(enemies&&huntedByEnemies(arena))
  if(!targetCanvas.hidden)targets.draw(arena,view,player,marks,enemies)
  const tool=TOOLS[player.weapon]
  const solid=arena.held||player.cleanView?null:player.craft?player.craft.aim:arena.physics.ray(player.eye,player.dir,175,null,true)
  const aim=tool.reach&&!arena.held&&!player.cleanView&&!player.vanished&&!player.craft?
    bladeRay(arena,player.eye,player.dir,reachOf(arena,tool),solid):solid
  // From the seat of a car a meteor goes to what is under the crosshair, see command() in pilot.js.
  const sight=player.craft?toward.subVectors(player.craft.aim.p,player.eye).normalize():player.dir
  const news=guide.look(arena,player,elapsed)
  if(news)ui.notify(news,4200)
  ui.update({
    view,simTime:arena.time,strikes:arena.strikes,spread:dispersion(arena),
    throwState:arena.held&&!player.cleanView?throwState(arena,player.eye,player.dir):null,
    meteor:player.weapon===3&&!arena.held&&!player.craft?.armed&&!player.cleanView&&!player.vanished?meteorSight(arena,player.eye,sight):null,
    edgeAim:input.edgeAim,
    fps:ui.settings.fps?budget.fps:null,score:arena.score,weapon:player.weapon,cooldowns:arena.cooldowns,
    heat:arena.heat,overheat:arena.overheat,cutterHeat:arena.cutterHeat,cutterHot:arena.cutterHot,
    slow:player.slow,slowLeft:player.slowLeft,slowMost:player.slowMost,holding:!!arena.held,
    prompt:player.cleanView?null:promptOf(arena,player,solid),
    melee:arena.melee,targetDistance:aim?.dist??Infinity,reach:tool.reach&&reachOf(arena,tool),
    cleanView:player.cleanView,hidden:player.vanished,response:arena.response,
    hit:fx.hit,yaw:player.yaw,height:player.eye.y,time:elapsed,
    locked:input.locked||input.padded,firing:input.held('Fire')||input.held('Enter'),
    craft:player.craft,rules:arena.rules?.print??'',label:inputLabel
  })
}
function loop(now) {
  if(screen!=='playing')return
  try{
    // First the gamepad: this picture shows what it asks for, and it may pause.
    pad.poll(now)
    if(screen!=='playing')return
    frame(now)
  }catch(error){
    if(!faults.tolerate(error,now))return failed(error)
  }
  if(screen==='playing')frameId=requestAnimationFrame(loop)
}
// The title is on the screen before loading takes its first slice.
beat().then(()=>setTimeout(background))
