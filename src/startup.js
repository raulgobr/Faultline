import {Physics,stepSize} from './game/physics.js'
import {Arena} from './game/arena.js'
import {Crowd} from './game/crowd.js'
import {Response} from './game/response.js'
import {Player} from './game/player.js'
import {Device} from './game/device.js'
import {Effects} from './game/effects.js'
import {drained} from './game/card.js'
import {mark,turn} from './game/progress.js'
import {DustFeed} from './game/dust-feed.js'
import {stockGarage} from './game/garage.js'
import {createSystems} from './game/systems.js'
import {TOOLS} from './game/common.js'
import {modelCount} from './game/geometry.js'
import {pictureCount} from './render/art.js'
import {textureStepCount} from './render/textures.js'

const warmSteps=48, warmFrames=14, shownFrames=4, uploadFrames=2
const smooth=34            // milliseconds of work for a frame that brings nothing new
const patience=900         // milliseconds to wait for four of these
// Pieces of work and their typical milliseconds, see Progress. The first
// list prepares a city, the second one everything.
export const cityWork={city:[1,420],colliders:[180,3],crowd:[1,80],step:[warmSteps,4],frame:[uploadFrames,30]}
export const loadWork={sound:[1,90],picture:[pictureCount,9],physics:[1,120],model:[modelCount,45],
  texture:[textureStepCount,5],shader:[55,30],...cityWork,frame:[warmFrames,22]}

// One city with its player. Nobody hears or sees it until `live` is set.
export async function createRun(emit,progress){
  const {pause}=progress,run={live:false}
  await Physics.ready()
  await pause('physics')
  run.player=new Player()
  run.device=new Device()
  run.fx=new Effects()
  await turn()
  const arena=run.arena=new Arena('free',(...event)=>emit(run,...event),true,{areas:true})
  await turn()
  progress.close('city')
  mark('city')
  for(const _ of arena.colliders())await pause('colliders')
  progress.close('colliders')
  mark('colliders')
  await turn()
  arena.fx=run.fx
  arena.dust=new DustFeed()
  arena.crowd=new Crowd(arena)
  arena.response=new Response(arena,run.player)
  stockGarage(arena)
  createSystems(arena,run.player)
  arena.response.rehearse()
  await pause('crowd')
  mark('people')
  return run
}

// The first steps after generation sort out signals, walkers and contacts
// and are far more expensive than later ones. Run them behind the menu.
export async function settle(run,progress){
  const {arena,player,fx}=run,{mounting}=arena.physics
  // The far shores become solid once the game is seen. Here somebody waits.
  if(mounting)mounting.held=true
  for(let i=0;i<warmSteps;i++){
    arena.step(stepSize,{origin:player.eye,dir:player.dir,weapon:player.weapon,fire:false})
    arena.crowd.step(stepSize,player.eye,player)
    fx.step(stepSize,arena)
    arena.dust.step(stepSize,arena)
    await progress.pause('step')
  }
  if(mounting)mounting.held=false
  mark('settled')
}

const spectacle=['blast','impact','snap','splash','excavate','shoot']
// The next displayed frame. Hidden tabs do not get any.
export const beat=()=>new Promise(done=>{
  const timer=setTimeout(done,150)
  requestAnimationFrame(()=>{clearTimeout(timer);done()})
})
// Shows the opening view behind the menu. `show` draws one frame of the run.
export async function rehearse(run,graphics,show){
  // A later city brings no new programs. It only has to reach the card.
  const known=graphics.software||graphics.practised===graphics.renderer
  if(!known)return practise(run,graphics,show)
  for(let i=0;i<uploadFrames;i++){
    show()
    if(graphics.gl)await drained(graphics.gl)
    run.progress.count('frame')
  }
  graphics.renderer?.forget?.()
  mark('rehearsed',uploadFrames)
}
// Drivers finish a program at its first draw, and browsers do the same for
// the HUD. The first city is drawn until its frames get cheap, with every
// tool in hand and explosions that never happen.
async function practise(run,graphics,show){
  const {arena,player,progress}=run,equipped=player.weapon,{renderer}=graphics
  const spot=player.eye.clone().addScaledVector(player.dir,24)
  let even=0,end=Infinity,i=0
  arena.dust.event('collapse',spot,14,player.dir)
  for(;i<warmFrames||even<4&&performance.now()<end;i++){
    const from=performance.now()
    // Copying a frame into the page, below the key art, can take longer than
    // drawing it. Only the last ones get there, to prepare the browser.
    document.body.classList.toggle('unseen',i<warmFrames-shownFrames)
    player.weapon=i<TOOLS.length?i:equipped
    // One frame through the vision mask, or its first use would stutter.
    player.visor=Number(i===warmFrames-shownFrames-1)
    if(i<spectacle.length)run.fx.emit(spectacle[i],spot.clone(),5,player.eye,player.dir)
    run.fx.step(stepSize,arena)
    arena.dust.step(stepSize,arena)
    show()
    // The browser only queues the work. It counts once the card is done.
    if(graphics.gl)await drained(graphics.gl)
    const now=performance.now()
    even=now-from<smooth||document.hidden?even+1:0
    if(i===warmFrames-1)end=now+patience
    // The page paints its HUD and the loading line only now and then. Waiting
    // for that behind every frame took longer than the frames.
    if(i%4===0||i>=warmFrames-shownFrames)await beat()
    progress.count('frame')
  }
  player.weapon=equipped
  run.device=new Device()
  run.fx=arena.fx=new Effects()
  arena.dust=new DustFeed()
  renderer?.forget?.()
  if(renderer===graphics.renderer)graphics.practised=renderer
  mark('rehearsed',i)
}
