import {limit,finite,nearest,place,spread,carry,surroundings,outlines,SOUND} from './audio-space.js'
import {painter,shelve} from './audio-textures.js'
import {Mix} from './audio-mix.js'
import {Voices,CAP} from './audio-voices.js'
import {Loops,BEDS} from './audio-loops.js'
import {Collapse} from './audio-collapse.js'
import {Flight} from './audio-flight.js'
import {Drive,Convoy} from './audio-drive.js'
import {Torches,passing} from './audio-arms.js'
import {Breath} from './audio-mask.js'
import {Steps,hardness} from './audio-indoors.js'
import {World} from './audio-world.js'
import {Later} from './audio-later.js'
import {recipes,loudness,nameOf} from './audio-recipes.js'
import {siren,scrape,rumble,screen} from './audio-sources.js'
import {inTunnel} from './outer-roads.js'
import {soundscape,tools,quiet} from './audio-scape.js'
import {Music} from './audio-music.js'

// The game's sound. Everything is synthesised in the browser after the first
// user gesture. World events are collected during a frame, and the next
// update plays the loudest of them, each after the time it takes to arrive.
const VOLUME=.85
const TICKS=[.045,.033,.033]      // seconds between mixer ticks by detail
const PER_FRAME=[2,3,4]           // most new world events in one frame
const LOUDER=1.5                  // a sound this much louder ignores its gate
const AUDIBLE=.004
const PAINT=6                     // milliseconds of synthesis per slice
// Fifteen metres from one bare wall to the other: every sound flies back and
// forth, and the whole tube rings longer than a dense street.
const TUBE={left:{delay:.039,gain:.86},right:{delay:.047,gain:.86},gain:.2}
const clock=()=>globalThis.performance?.now?.()??Date.now()

export class AudioFX {
  // `workshop` starts a thread that runs audio-workshop.js, `band` one that
  // plays the music.
  constructor(workshop=null,band=null){
    this.workshop=workshop
    this.music=new Music(band)
    this.volume=.6
    this.muted=false
    this.slow=false
    this.last={}
    this.obstacles=new WeakMap()
    this.queries=0
    this.nextUpdate=0
    this.falling=0
    this.pending=[]
    this.collapse=new Collapse()
    this.flight=new Flight()
    this.drive=new Drive()
    this.convoy=new Convoy()
    this.torches=new Torches()
    this.breath=new Breath()
    this.steps=new Steps()
    this.world=new World()
    this.later=new Later(workshop)
    this.scape=quiet()
    this.towers=null
    this.built=0
  }
  get ready(){return !!this.ctx&&!this.disabled&&!this.muted&&this.volume>0}
  configure({volume=.6,muted=false,music}){
    this.volume=limit(finite(volume,.6),0,1)
    this.muted=muted
    this.music.configure({music,muted})
    this.mix?.level(muted?0:this.volume*VOLUME)
    if(muted||!this.volume)this.pause()
  }
  unlock(){
    const Context=globalThis.AudioContext||globalThis.webkitAudioContext
    if(!Context||this.disabled||this.muted||!this.volume)return
    try{
      if(!this.ctx){
        const ctx=new Context(),bank={},mix=new Mix(ctx)
        Object.assign(this,{ctx,bank,mix,voices:new Voices(ctx,mix,bank),loops:new Loops(ctx,mix,bank)})
        this.voices.want=this.loops.want=name=>this.later.want(name)
        mix.level(this.volume*VOLUME,.004)
        this.music.open(ctx,mix)
        this.order()
      }
      if(this.ctx.state!=='running')this.ctx.resume()?.catch?.(()=>{})
    }catch{
      // An unavailable or restricted audio device must not interrupt play.
      this.disabled=true
    }
  }
  // The recordings take half a second or more to synthesise, some of them as
  // long as several frames. So another thread does it. A sound whose recording
  // is not ready yet is skipped, which only affects the first moments in a menu.
  order(){
    const {ctx,bank}=this,here=()=>{
      for(const name in bank)delete bank[name]
      this.painting=painter(ctx,bank)
      this.paint(PAINT)
    }
    let worker=null
    const close=()=>worker.terminate()
    try{
      worker=this.workshop?.()
      if(!worker)return here()
      worker.onmessage=({data})=>{
        if(data)return shelve(ctx,bank,data)
        close()
        this.complete()
      }
      worker.onerror=()=>{close();here()}
      worker.postMessage({rate:ctx.sampleRate})
    }catch{here()}
  }
  complete(){
    this.painting=null
    this.mix.reply('street',this.bank.street)
    this.mix.reply('room',this.bank.room)
  }
  // Where no other thread can be had, they are made here in short slices.
  paint(budget=Infinity){
    if(!this.painting||this.disabled)return
    try{
      const end=clock()+budget
      let done=false
      while(!done&&clock()<end)done=this.painting.next().done
      if(done)this.complete()
      else setTimeout(()=>this.paint(PAINT))
    }catch{this.disabled=true}
  }
  // Every slab that lands feeds the grinding of the collapse. Several can hit
  // the same roof in one physics step, so only the strongest audible contact
  // is played separately, independent of body order.
  landing(position,energy,eye){
    if(!this.ready||energy<14)return
    const d2=position.distanceToSquared(eye)
    this.collapse.hit(position,energy,Math.sqrt(d2))
    if(d2>700**2)return
    const weight=Math.cbrt(Math.min(energy,5200))/(1+d2/38**2)
    if(weight>(this.contact?.weight??0))this.contact={p:position,energy,weight,time:this.ctx.currentTime}
  }
  // `dir` is the way a shot takes.
  play(event,position=null,size=1,obj=null,dir=null){
    const kind=nameOf(event,obj)
    size=finite(size,1)
    if(!this.ctx&&['click','start'].includes(kind))this.unlock()
    if(!this.ready)return
    if(kind==='birdsRise'&&!obj&&position)obj=this.world.animals.flockAt(position)
    this.music.hear(kind,position,size,obj,this)
    const recipe=recipes[kind]
    if(kind==='armor'||kind==='thrown')this.breath.startle(size,this.ctx.currentTime)
    if(position&&this.eye){
      this.notice(kind,position,size,obj,dir)
      this.world.notice(this,kind,position,size,obj,recipe?loudness(recipe,size,obj):0,this.ctx.currentTime)
      if(kind==='dust')this.collapse.dust(position,size,this.range(position))
      else if(recipe?.feed)this.collapse.hit(position,recipe.feed(obj),this.range(position))
    }
    if(!recipe)return
    const t=this.ctx.currentTime
    if(recipe.at!=='world'||!position)return this.strike({kind,recipe,size,obj,place:null,level:loudness(recipe,size,obj)*recipe.weight},t)
    this.expect(kind,position,size,obj)
    // The map covers the game without stopping it, and no update follows.
    if(this.eye&&t-this.beat>.12)this.flush(t)
  }
  // Queue an event of the world. `after` seconds pass before it makes a sound.
  expect(kind,p,size,obj,after=0){
    const recipe=recipes[kind]
    if(this.pending.length<96)this.pending.push({kind,recipe,p,size,obj,after,loud:recipe.loud(size,obj)*recipe.weight})
  }
  // What an event means beyond its own sound.
  notice(kind,p,size,obj,dir){
    if(kind==='petrolBurn')this.torches.light(p,size,obj,this.ctx.currentTime)
    else if(kind==='rifle'){
      const bullet=passing(p,dir,this.eye)
      if(bullet)this.expect('bulletPass',bullet.p,bullet.miss,null,bullet.after)
    }
  }
  range(p){return finite(Math.hypot(p.x-this.eye.x,p.y-this.eye.y,p.z-this.eye.z),1e6)}
  // Start the loudest events of this frame. The rest still count: a contact
  // that is not heard on its own adds to the grinding underneath.
  flush(t){
    if(this.contact){
      const {p,energy,time}=this.contact
      this.contact=null
      if(t-time<.3)this.play('slabLand',p,energy)
    }
    if(!this.pending.length)return
    const list=this.pending
    this.pending=[]
    for(const e of list){
      e.distance=this.range(e.p)
      e.radius=e.recipe.radius?.(e.size,e.obj)??0
      const gap=Math.max(0,e.distance-e.radius)
      e.rough=e.loud*Math.max(spread(gap),e.recipe.deep?carry(gap)*.7:0)
    }
    list.sort((a,b)=>b.rough-a.rough)
    let started=0
    const most=PER_FRAME[this.detail??2]
    for(const e of list){
      if(!(e.rough>AUDIBLE))break
      // Buildings only make a sound weaker, so most losers are known before
      // the search for a way around them.
      if(started<most&&!this.covered(e.recipe,e.rough,t+(this.way(e.recipe,e.distance)+e.after)/this.voices.rate)){
        e.place=place(this,e.p,this.towers,{exposed:e.recipe.exposed,radius:e.radius})
        e.level=loudness(e.recipe,e.size,e.obj,e.place)*e.recipe.weight
        if(this.strike(e,t)){started++;continue}
      }
      if(e.recipe.grind)this.collapse.hit(e.p,e.recipe.grind(e.size,e.obj),e.distance)
    }
  }
  // True when a similar event arrives at the same moment and is no weaker, or
  // when everything else that sounds then is far louder.
  covered(recipe,level,at){
    const last=this.last[recipe.family]
    return !!last&&Math.abs(at-last.at)<recipe.gate&&level<last.level*LOUDER||this.voices.masks(level,at)
  }
  // Seconds that a sound is on its way. The storm holds its thunder back itself.
  way(recipe,distance){return recipe.prompt?0:distance/SOUND}
  strike({recipe,size,obj,place:where,level,after=0},t){
    const {voices}=this,delay=where?(this.way(recipe,where.distance)+after)/voices.rate:0,at=t+delay
    const kind=recipe.family,near=recipe.at==='ear'||recipe.near?.(size)
    if(this.covered(recipe,level,at)||!voices.admit({kind,level,sources:recipe.sources,most:recipe.most},t))return false
    const voice=voices.open({kind,level,fade:recipe.fade,place:where,delay,send:recipe.send,
      pool:recipe.at==='ui'?'ui':near?'near':'world'})
    recipe.play({size,obj,distance:where?.distance??0,built:this.built,band:this.music.on,
      take:(name,options)=>voices.take(voice,name,options),sweep:(...a)=>voices.sweep(voice,...a)})
    if(!voice.parts.size){voices.discard(voice);return false}
    this.last[kind]={at,level}
    if(near&&recipe.favour)this.mix.favour(at,recipe.favour,voices.rate)
    if((where||recipe.duck)&&level>.2){
      this.mix.duck(at,level)
      this.music.duck(at,level)
    }
    return true
  }
  nearby(list,match,range){return nearest(this,list,match,range)}
  surroundings(towers){return surroundings(this.eye,this.dir,towers)}
  siren(units,t){return siren(this,units,t)}
  scrape(fx,glass){return scrape(this,fx?.chips,glass)}
  rumble(arena){return rumble(this,arena)}
  screenSounds(t,sources){screen(this,t,sources)}

  // The listener's own velocity, for Doppler shifts.
  track(eye,t){
    const last=this.prev,elapsed=t-(last?.time??t),scale=elapsed>.001&&elapsed<.3?1/elapsed:0
    this.dx=limit((eye.x-(last?.x??eye.x))*scale,-65,65)
    this.dy=limit((eye.y-(last?.y??eye.y))*scale,-65,65)
    this.dz=limit((eye.z-(last?.z??eye.z))*scale,-65,65)
    this.prev={x:eye.x,y:eye.y,z:eye.z,time:t}
  }
  bend(slow,t){
    this.slow=slow
    this.voices.slow(slow,t)
    this.loops.rate=this.voices.rate
    this.mix.slow(slow,t)
    this.music.bend(slow,t)
  }
  // A context that the browser has not started keeps its clock at rest. Drop
  // events then, or they would all sound at once when it wakes.
  stalled(t){
    this.idle=t===this.beat?(this.idle||0)+1:0
    this.beat=t
    if(this.idle<20)return false
    this.pending.length=0
    this.contact=null
    return true
  }
  update(eye,dir,speed,slow,beam,held,arena=null,fx=null){
    this.eye=eye
    this.dir=dir
    if(!this.ready||!this.mix)return
    const t=this.ctx.currentTime
    if(this.stalled(t))return
    if(!!slow!==this.slow)this.bend(!!slow,t)
    this.flush(t)
    if(t<this.nextUpdate)return
    const player=arena?.response?.player
    this.detail=arena?.detail??2
    this.physics=arena?.physics
    this.queries=this.detail===0?1:3
    this.voices.cap=CAP[this.detail]
    this.loops.cap=BEDS[this.detail]
    this.nextUpdate=t+TICKS[this.detail]
    this.track(eye,t)
    this.later.step(this.ctx,this.bank,t)
    this.loops.tidy(t)
    if(t>=(this.nextReflection||0)){
      this.nextReflection=t+.26
      this.towers=outlines(arena?.city?.towers)
      this.home=arena?.inside?.tower??null
      this.room=inTunnel(eye)?TUBE:this.surroundings(this.towers)
      if(this.home)Object.assign(this.room,{inside:1,hard:hardness(arena.inside,eye)})
      // No street answers in a room.
      this.built=this.home?0:limit((this.room.gain-.021)/.16,0,1)
      this.mix.room(this.room,t,this.detail)
    }
    if(fx?.contacts?.length){
      for(const c of fx.contacts)this.play(c.kind,c.p,c.power)
      fx.contacts.length=0
    }
    // The falling masses and the rest of the city take turns, so that no
    // frame pays for both. Tools in hand and whatever flies past at half the
    // speed of sound respond on every tick.
    this.turn=!this.turn
    if(this.turn){
      this.wreckage(arena,t)
      this.world.sky(this,this.loops,arena,player,t)
    }else{
      soundscape(this,this.loops,this.scape,arena,fx,{t,drive:limit(speed/55,0,1),built:this.built,inside:this.room?.inside,wild:this.world.country.wild})
      this.world.ground(this,this.loops,arena,player,t)
    }
    this.flight.step(this,this.loops,arena?.response,t,this.voices.rate)
    this.voices.floor=Math.max(this.falling,this.flight.loud)
    this.drive.step(this.loops,player,t)
    this.world.hands(this,this.loops,arena,player,t)
    this.steps.step(this,arena,player,t)
    this.mix.hood(this.breath.step(this,player,t),t)
    tools(this.loops,{t,beam,held,melee:arena?.melee,heat:arena?.cutterHeat})
    this.music.step(this,arena,player,t)
  }
  wreckage(arena,t){
    const layers=this.collapse.step(this,arena,t)
    if(layers.strain)this.play('creak',layers.strain.p,layers.strain.size)
    this.falling=this.collapse.play(this,this.loops,layers,this.voices.rate)
  }
  pause(){
    this.music.pause()
    this.contact=null
    this.towers=this.room=null
    this.alarm=null
    this.nextReflection=0
    this.physics=null
    this.queries=0
    this.obstacles=new WeakMap()
    this.pending.length=0
    this.collapse.reset()
    this.flight.reset()
    this.drive.reset()
    this.convoy.reset()
    this.breath.reset()
    this.steps.reset()
    this.world.reset()
    this.home=null
    this.falling=0
    this.scape=quiet()
    this.nextUpdate=0
    this.prev=null
    this.last={}
    if(this.mix&&!this.disabled){
      const t=this.ctx.currentTime
      this.loops.silence(t)
      this.voices.silence(t)
      if(this.slow)this.bend(false,t)
    }
    this.slow=false
  }
  // The mixer outlives every city. Fires and machines go on after a pause, so
  // pause() keeps where they are. Here the last city is let go.
  releaseRun(){
    this.pause()
    this.torches=new Torches()
    this.world=new World()
    if(!this.mix||this.disabled)return
    // A reactor that blew up leaves a silence, and nobody is there any more to end it.
    const t=this.ctx.currentTime
    this.mix.still(1,t,.05)
    this.mix.settle(1,t,.05)
  }
}
