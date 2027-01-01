import {limit,finite} from './audio-space.js'
import {coarse} from './audio-mix.js'
import {lighting} from './looks.js'
import {BAR,BEAT,RATE} from './audio-music-theme.js'

// The conductor. It tells the composer how the game stands, and lays one bar
// of music behind the other. Writing and playing happen in another thread, see
// audio-music-workshop.js. Here there is one source per bar and a handful of
// knobs, all of them turned by the mixer tick and never by the simulation.
// Seconds left in a bar when the next one is ordered. The band gets twice the
// time that it needed lately, so a busy computer does not make it late, and an
// idle one lets it react sooner.
const AHEAD=[.55,2],PATIENCE=2,PACE=.45
const SOON=.04                // seconds that a browser needs to start a source
const LOUD=2                  // what the band leaves free for its loudest beats
const SLOW=2/3,BEND=.4        // slow motion lowers the tape by a fifth
const OPEN=19000,ROOM=850,DAZED=1700,SUNK=2300
const COOL=9                  // seconds in which a collapse cools down
const PLAGUE=.55              // how much an earthquake stirs while it lasts
const FALLS=24                // seconds between two towers that get a chord
const MASSIVE=900             // tonnes
const FAULTS=3                // a band that fails so often is sent home

// Where the tape is. Its speed changes in a straight line, so the way it has
// come is known exactly, and the next bar starts where the last one ends.
export class Tape{
  constructor(){Object.assign(this,{at:0,spot:0,from:1,to:1,span:0})}
  speed(t){return this.span>0?this.from+(this.to-this.from)*limit((t-this.at)/this.span,0,1):this.to}
  // Seconds of music at a time of the device, and the other way round.
  place(t){
    const {at,spot,from,to,span}=this,u=t-at
    return span>0&&u<span?spot+u*(from+(to-from)*u/span*.5):spot+span*(from+to)*.5+(u-span)*to
  }
  when(spot){
    const {at,from,to,span}=this,left=spot-this.spot,ramp=span*(from+to)*.5
    if(left>=ramp)return at+span+(left-ramp)/to
    const a=(to-from)/span*.5
    return at+(Math.abs(a)<1e-9?left/from:(Math.sqrt(from*from+4*a*left)-from)/(2*a))
  }
  bend(to,t,span){Object.assign(this,{spot:this.place(t),from:this.speed(t),to,at:t,span})}
}

// What the city tells the band. A number is how much of it comes down, a word
// is a short piece of its own.
const news={collapse:.5,floorCave:.25,steelBreak:.15,trackBreak:.3,quakeStart:1,tornadoStart:.8,floodWave:1,bossArrive:.6,
  damBreak:1,planeCrash:.6,cableSnap:.35,quarryBlast:.2,forestFire:.1,reactorCritical:1,
  missionWon:'won',bossFall:'won',missionLost:'lost',disabled:'down'}
const warnings={missileWarning:.75,floodWarning:.75,reactorAlarm:.75,dispatchWarning:.5,alert:.35}

export class Music{
  // `band` starts a thread that runs audio-music-workshop.js.
  constructor(band=null){
    Object.assign(this,{band,volume:0,muted:false,worker:null,ctx:null,mix:null,slow:false,ticket:0,faults:0,pace:PACE})
    this.rest()
  }
  get on(){return this.volume>0&&!this.muted&&!!this.band&&!!this.ctx}
  rest(){
    this.tape=new Tape()
    if(this.slow)this.tape.to=this.tape.from=SLOW
    this.takes=new Set()
    this.end=null             // the spot on the tape where the last bar ends
    this.ordered=false
    this.heat=this.stars=this.lastFall=0
    this.downed=false         // the player lost his armor. Nobody gave up.
    this.given={until:-1,depth:1}
    this.level=this.cut=-1
  }
  configure({music=.5,muted=false}={}){
    this.volume=limit(finite(music,.5),0,1)
    this.muted=!!muted
    if(!this.on)this.dismiss()
  }
  open(ctx,mix){Object.assign(this,{ctx,mix})}
  // Bars run through `bed`, which steps back for cues, and `way`, which steps
  // back for the city. All of it joins behind the street, so neither echo nor
  // slow motion of the world gets hold of it, but in front of the limiter:
  // whatever is louder pushes it down.
  build(){
    const {ctx}=this,gain=value=>{const node=ctx.createGain();node.gain.value=value;return node}
    this.bed=gain(1)
    this.tone=ctx.createBiquadFilter()
    this.tone.type='lowpass'
    this.tone.Q.value=.5
    this.tone.frequency.value=OPEN
    coarse(this.tone.frequency)
    this.way=gain(1)
    this.master=gain(0)
    ;[this.bed,this.way,this.tone,this.master,this.mix.ui].reduce((a,b)=>{a.connect(b);return b})
  }
  hire(){
    try{
      this.worker=this.band()
      this.worker.onmessage=({data})=>this.receive(data)
      this.worker.onerror=()=>this.fail()
      this.worker.postMessage({seed:1+Math.floor(Math.random()*0x7fffffff)})
      if(!this.bed)this.build()
    }catch{this.fail()}
  }
  // A game without music is still a game.
  fail(){
    if(++this.faults>=FAULTS)this.band=null
    this.dismiss()
  }
  dismiss(){
    this.pause()
    this.worker?.terminate()
    this.worker=null
  }

  // --- the game ---
  // Once per mixer tick. `ear` is the mixer, with the eye and the view.
  step(ear,arena,player,t){
    if(!this.on)return
    if(!this.worker){this.hire();if(!this.worker)return}
    const response=arena?.response,since=Math.min(.5,Math.max(0,t-(this.last??t)))
    this.last=t
    this.heat=Math.max(this.heat*Math.exp(-since/COOL),.9*limit(finite(ear.falling),0,1),arena?.disasters?.active?PLAGUE:0)
    this.weak=limit((45-finite(response?.hp,100))/35,0,1)
    this.colour(ear,player,t)
    if(!this.ordered&&(this.end===null||this.tape.when(this.end)-t<limit(AHEAD[0]+PATIENCE*this.pace,...AHEAD)))this.order(arena,player,t)
  }
  // The state of the game at the moment when the next bar begins. The next star
  // is known a little ahead, so the music gets there together with it.
  mood(arena,player,t){
    const response=arena?.response,wait=this.end===null?0:this.tape.when(this.end)-t
    let level=finite(response?.level)
    if(response?.pending>0&&response.advance-finite(arena.time)<wait*(this.slow?.25:1))level++
    if(arena?.boss?.alive)level=Math.max(level,7)
    const over=!level&&this.stars>0&&!this.downed
    this.stars=level
    this.downed=false
    return {level,over,hunted:!!(player?.vanished||response?.searching),heat:this.heat,weak:this.weak,night:finite(lighting(arena?.look).night)}
  }
  order(arena,player,t){
    this.ordered=true
    this.asked=t
    this.worker.postMessage({ticket:this.ticket,mood:this.mood(arena,player,t)})
  }
  // An event of the city. What is loud on its own comes through duck().
  hear(kind,p,size,obj,ear){
    if(!this.on||!this.worker)return
    if(warnings[kind])return this.duck(this.ctx.currentTime,warnings[kind],.45)
    // A giant falls once. What it reports later are its magazines.
    const word=kind==='bossFall'&&size>1?1:news[kind]
    if(!word)return
    if(kind==='disabled')this.downed=true
    if(typeof word==='string')return this.cue(word)
    this.heat=Math.min(1,this.heat+word)
    if(kind==='collapse'&&this.witnessed(p,size,obj,ear))this.cue('fall')
  }
  // A large tower, close enough and in front of the eyes.
  witnessed(p,size,obj,{eye,dir}){
    const t=this.ctx.currentTime,mass=obj?.materialMass||2000*(size/14)**3
    if(!eye||!dir||!p||mass<MASSIVE||this.lastFall&&t-this.lastFall<FALLS)return false
    const x=p.x-eye.x,y=p.y-eye.y,z=p.z-eye.z,far=Math.hypot(x,y,z)
    if(far>330||x*dir.x+y*dir.y+z*dir.z<far*.5)return false
    this.lastFall=t
    return true
  }
  // While the device sleeps they would pile up, and all sound at once when it wakes.
  cue(name){if(this.ctx?.state==='running')this.worker?.postMessage({ticket:this.ticket,cue:name})}

  // --- the tape ---
  receive({ticket,cue,seconds,length,data}){
    if(ticket!==this.ticket||!this.on)return
    const {ctx,tape}=this,t=ctx.currentTime,buffer=ctx.createBuffer(2,length,RATE)
    data.forEach((samples,i)=>buffer.getChannelData(i).set(samples.subarray(0,length)))
    this.worker.postMessage({sheets:data},data.map(samples=>samples.buffer))
    if(cue){
      const spot=Math.ceil(tape.place(t+SOON)/BEAT)*BEAT
      this.lay({buffer,spot,cue},t)
      this.part(tape.when(spot),tape.when(spot+seconds))
      return
    }
    // A bar that comes late moves everything behind it, and nobody counts.
    const spot=Math.max(this.end??0,tape.place(t+SOON))
    this.pace=Math.max(t-this.asked,.8*this.pace)
    this.ordered=false
    this.end=spot+BAR
    this.lay({buffer,spot},t)
  }
  lay(take,t){
    const {tape}=this,at=Math.max(t,tape.when(take.spot)),node=this.ctx.createBufferSource()
    node.buffer=take.buffer
    node.playbackRate.value=tape.speed(at)
    this.glide(node.playbackRate,at)
    node.connect(take.cue?this.tone:this.bed)
    node.onended=()=>{node.disconnect();if(take.node===node)this.takes.delete(take)}
    node.start(at)
    Object.assign(take,{node,at})
    this.takes.add(take)
  }
  // The speed of a source follows the tape from now on.
  glide(speed,t){
    const {tape}=this,end=tape.at+tape.span
    speed.cancelScheduledValues(t)
    speed.setValueAtTime(tape.speed(t),t)
    if(end>t)speed.linearRampToValueAtTime(tape.to,end)
  }
  // Slow motion. What already plays follows the tape. What waits for its turn
  // has to wait longer, so it is laid anew.
  bend(slow,t){
    if(slow===this.slow)return
    this.slow=slow
    this.tape.bend(slow?SLOW:1,t,BEND)
    for(const take of [...this.takes]){
      if(take.at<=t){this.glide(take.node.playbackRate,t);continue}
      const {node}=take
      this.takes.delete(take)
      node.stop(t)
      node.disconnect()
      this.lay({...take,node:null},t)
    }
  }
  // The band steps back for a piece of its own.
  part(from,until){
    const {gain}=this.bed
    gain.cancelScheduledValues(from)
    gain.setTargetAtTime(.3,from,.04)
    gain.setTargetAtTime(1,until,.7)
  }
  // Volume and tone follow the player: walls and pain close the sound, and a
  // collapse close by takes the place of the music.
  colour(ear,player,t){
    const {master,tone}=this,inside=!!ear.home
    const level=this.volume*LOUD*(1-.5*limit(finite(ear.falling),0,1))*(inside?.8:1)*(player?.vanished?.75:1)
    const cut=Math.min(inside?ROOM:OPEN,this.slow?SUNK:OPEN,this.weak>.05?OPEN*(DAZED/OPEN)**this.weak:OPEN)
    if(Math.abs(level-this.level)>.02*this.volume){
      master.gain.setTargetAtTime(level,t,.3)
      this.level=level
    }
    if(Math.abs(cut-this.cut)>.04*cut){
      tone.frequency.setTargetAtTime(cut,t,.22)
      this.cut=cut
    }
  }
  // Something loud in the world, or a warning. The music makes room at once
  // and comes back slowly.
  duck(at,level,hold=.3){
    if(!this.bed||!this.on)return
    const depth=limit(1-.85*level,.22,1),{given}=this
    if(depth>.85||at<given.until&&depth>=given.depth)return
    const {gain}=this.way
    gain.cancelScheduledValues(at)
    gain.setTargetAtTime(depth,at,.03)
    gain.setTargetAtTime(1,at+hold,.9)
    this.given={until:at+hold+.4,depth}
  }
  pause(){
    this.ticket++
    if(this.bed){
      const t=this.ctx.currentTime
      for(const {gain} of [this.master,this.way,this.bed])gain.cancelScheduledValues(t)
      this.master.gain.setTargetAtTime(0,t,.03)
      this.way.gain.setTargetAtTime(1,t+.25,.01)
      this.bed.gain.setTargetAtTime(1,t+.25,.01)
      for(const {node} of this.takes)node.stop(t+.22)
    }
    this.rest()
  }
}
