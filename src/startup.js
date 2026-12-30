import {Physics,stepSize} from './game/physics.js'
import {Arena} from './game/arena.js'
import {Crowd} from './game/crowd.js'
import {Response} from './game/response.js'
import {Player} from './game/player.js'
import {Device} from './game/device.js'
import {Effects} from './game/effects.js'
import {drained} from './game/card.js'
import {DustFeed} from './game/dust-feed.js'
import {TOOLS} from './game/common.js'
import {pictureCount} from './render/art.js'
import {textureStepCount} from './render/textures.js'

const slice=9              // milliseconds of work before the page gets a turn
const warmSteps=48, warmFrames=14, mostFrames=60
const smooth=34            // milliseconds between two frames that look even
// Typical milliseconds for one piece of each kind of work. The line shows
// finished work against all work, so it never runs ahead or waits at the end.
const price={sound:90,picture:9,physics:120,texture:5,shader:22,city:420,colliders:6,crowd:160,step:7,frame:22}
const pieces={sound:1,picture:pictureCount,physics:1,texture:textureStepCount,shader:70,city:1,colliders:260,crowd:1,
  step:warmSteps,frame:warmFrames}
// What is left to do for a second city.
export const runWork=['city','colliders','crowd','step','frame']

// A turn for input, painting and decoding. Timers sleep in hidden tabs.
const channel=new MessageChannel(),queue=[]
channel.port1.onmessage=()=>queue.shift()()
const turn=()=>new Promise(done=>{queue.push(done);channel.port2.postMessage(0)})

export class Progress{
  constructor(show,kinds=Object.keys(pieces)){
    this.show=show
    this.total=0
    this.left={}
    for(const kind of kinds){this.left[kind]=pieces[kind];this.total+=pieces[kind]*price[kind]}
    this.finished=this.shown=0
    this.since=performance.now()
  }
  count(kind){
    if(!(this.left[kind]>0))return
    this.left[kind]--
    this.finished+=price[kind]
    this.report()
  }
  // A stage is over, whatever the estimate said.
  close(...kinds){
    for(const kind of kinds){
      this.finished+=(this.left[kind]||0)*price[kind]
      this.left[kind]=0
    }
    this.report()
  }
  report(){
    const part=Math.min(1,this.finished/this.total)
    if(part-this.shown<.004&&part<1)return
    this.shown=part
    this.show(part)
  }
  // Counts one piece of work and lets the page breathe when it is due.
  pause=async kind=>{
    if(kind==='driver')await new Promise(done=>setTimeout(done,6))
    else{
      this.count(kind)
      if(performance.now()-this.since<slice)return
      await turn()
    }
    this.since=performance.now()
  }
}

// One city with its player. Nobody hears or sees it until `live` is set.
export async function createRun(emit,progress){
  const {pause}=progress,run={live:false}
  await Physics.ready()
  await pause('physics')
  run.player=new Player()
  run.device=new Device()
  run.fx=new Effects()
  await turn()
  const arena=run.arena=new Arena('free',(...event)=>emit(run,...event),true)
  await turn()
  progress.close('city')
  for(const _ of arena.colliders())await pause('colliders')
  progress.close('colliders')
  await turn()
  arena.fx=run.fx
  arena.dust=new DustFeed()
  arena.crowd=new Crowd(arena)
  arena.response=new Response(arena,run.player)
  await pause('crowd')
  return run
}

// The first steps after generation sort out signals, walkers and contacts
// and are far more expensive than later ones. Run them behind the menu.
export async function settle(run,progress){
  const {arena,player,fx}=run
  for(let i=0;i<warmSteps;i++){
    arena.step(stepSize,{origin:player.eye,dir:player.dir,weapon:player.weapon,fire:false})
    arena.crowd.step(stepSize,player.eye,player)
    fx.step(stepSize,arena)
    arena.dust.step(stepSize,arena)
    await progress.pause('step')
  }
}

const spectacle=['blast','impact','snap','splash','excavate','shoot']
// The next displayed frame. Hidden tabs do not get any.
const beat=()=>new Promise(done=>{
  const timer=setTimeout(done,150)
  requestAnimationFrame(()=>{clearTimeout(timer);done()})
})
// Drivers finish a program at its first draw, and browsers do the same for
// the HUD. Play the opening view behind the title until frames arrive
// evenly, with every tool in hand and explosions that never happen. `show`
// draws one frame of the run.
export async function rehearse(run,graphics,show){
  const {arena,player,progress}=run,equipped=player.weapon
  const spot=player.eye.clone().addScaledVector(player.dir,24)
  let last=0,even=0
  arena.dust.event('collapse',spot,14,player.dir)
  for(let i=0;i<warmFrames||even<4&&i<mostFrames;i++){
    player.weapon=i<TOOLS.length?i:equipped
    if(i<spectacle.length)run.fx.emit(spectacle[i],spot.clone(),5,player.eye,player.dir)
    run.fx.step(stepSize,arena)
    arena.dust.step(stepSize,arena)
    show()
    // The browser only queues the work. It counts once the card is done.
    if(graphics.gl)await drained(graphics.gl)
    await beat()
    const now=performance.now()
    even=now-last<smooth?even+1:0
    last=now
    progress.count('frame')
  }
  player.weapon=equipped
  run.device=new Device()
  run.fx=arena.fx=new Effects()
  arena.dust=new DustFeed()
  graphics.renderer?.forget?.()
}
