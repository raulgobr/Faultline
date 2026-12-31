import {limit,random} from './audio-space.js'
import {coarse} from './audio-mix.js'

// Short sounds. Each event becomes one voice with a few layered sources.
// The number of sources is capped, and the quietest voice gives way first.
export const CAP=[20,30,40]
// World sounds run at half speed while time is slowed.
export const SLOW=.5
const LEAD=.003,INAUDIBLE=.0016
// A sound this much weaker than what is already playing goes unnoticed.
const MASKED=.12
const TONES=['sine','triangle','sawtooth']
// A filtered band carries less than a whole recording at the same peak.
const NARROW=1.8

// How loud a voice still is. One that has not arrived yet counts in full.
export const remaining=(voice,t)=>voice.level*Math.exp(-Math.max(0,t-voice.at)/voice.fade)

// The way from one voice to the mix: air, bearing and a send to the street.
// Creating audio nodes costs more main-thread time than anything else in the
// mixer, so a lane and its gains serve one voice after another.
//
// Menus have lanes of their own. So have the sounds that the rest of the world
// steps back for, see favour() in audio-mix.js.
class Lane{
  constructor(ctx,mix,pool){
    this.ctx=ctx
    this.spare={front:[],deep:[]}
    this.front=this.deep=pool==='ui'?mix.ui:null
    if(this.front)return
    const [out,echo]=pool==='near'?[mix.dry,mix.wet]:[mix.world,mix.echo]
    this.front=ctx.createBiquadFilter()
    this.front.type='lowpass'
    this.front.Q.value=.4
    this.pan=ctx.createStereoPanner?.()
    this.deep=this.pan||out
    this.pan?.connect(out)
    this.front.connect(this.deep)
    this.send=ctx.createGain()
    this.front.connect(this.send)
    this.send.connect(echo)
  }
  aim(place,send){
    if(!this.send)return
    this.front.frequency.value=limit(place?.cut??20000,40,20000)
    if(this.pan)this.pan.pan.value=place?.pan??0
    // From far away the reply of the streets is louder than the source.
    this.send.gain.value=send*(place?Math.min(3,place.high**-.45):1)
  }
  take(path){
    const used=this.spare[path].pop()
    if(used){used.gain.cancelScheduledValues(0);return used}
    const gain=this.ctx.createGain()
    gain.connect(this[path])
    return gain
  }
}

export class Voices{
  constructor(ctx,mix,bank){
    Object.assign(this,{ctx,mix,bank,sources:0,rate:1,cap:CAP[2]})
    this.live=new Set()
    this.lanes={world:[],near:[],ui:[]}
    this.recent={}
    this.loudest={level:0,at:0,fade:1}
    this.floor=0
  }
  // `floor` is the level of the continuous collapse underneath.
  peak(at){
    const {loudest}=this
    return Math.max(this.floor,loudest.level*Math.exp(-Math.abs(at-loudest.at)/loudest.fade))
  }
  masks(level,at){return level<MASKED*this.peak(at)}
  // Make room for an event. One kind may only fill its own share, and a full
  // mixer drops whatever is weakest at the moment.
  admit({kind,level,sources,most},t){
    let same=0,rival=null,least=Infinity
    for(const voice of this.live){
      if(voice.kind!==kind)continue
      const left=remaining(voice,t)
      same++
      if(left<least){least=left;rival=voice}
    }
    if(same>=most){
      if(least>=level)return false
      this.release(rival,t)
    }
    return this.clear(level,sources,t)
  }
  clear(level,sources,t){
    while(this.sources+sources>this.cap){
      let weakest=null,least=level
      for(const voice of this.live){
        const left=remaining(voice,t)
        if(left<least){least=left;weakest=voice}
      }
      if(!weakest)return false
      this.release(weakest,t)
    }
    return true
  }
  // Open a voice for one event. A sound at the ear has no place. `level` and
  // `fade` only estimate loudness, so that admit() can compare voices. `pool`
  // says which lanes it may take.
  open({kind='',level=1,fade=.5,place=null,delay=0,send=.3,pool='world'}={}){
    const lane=this.lanes[pool].pop()||new Lane(this.ctx,this.mix,pool)
    lane.aim(place,send)
    const voice={kind,level,fade,at:this.ctx.currentTime+LEAD+delay,world:pool!=='ui',pool,lane,parts:new Set(),pending:0,
      high:place?.high??1,low:place?.low??1}
    if(level>this.peak(voice.at))this.loudest=voice
    this.live.add(voice)
    return voice
  }
  attach(voice,node,output,gain,base,path){
    const part={node,gain,base}
    output.connect(gain)
    voice.parts.add(part)
    voice.pending++
    this.sources++
    node.onended=()=>{
      node.disconnect()
      if(output!==node)output.disconnect()
      voice.lane.spare[path].push(gain)
      if(voice.parts.delete(part))this.sources--
      if(--voice.pending===0)this.discard(voice)
    }
  }
  discard(voice){
    this.live.delete(voice)
    this.lanes[voice.pool].push(voice.lane)
  }
  release(voice,t,smooth=.012){
    this.live.delete(voice)
    this.sources-=voice.parts.size
    for(const {node,gain} of voice.parts){
      const now=gain.gain.value
      gain.gain.cancelScheduledValues(t)
      gain.gain.setValueAtTime(now,t)
      gain.gain.setTargetAtTime(0,t,smooth)
      node.stop(t+smooth*7)
    }
    voice.parts.clear()
  }
  // One prepared recording. Consecutive events never use the same take, and
  // small changes in speed and level keep repeats from standing out. Deep
  // layers skip the air and keep their level over distance.
  take(voice,name,{level=1,rate=1,deep=false,at=0}={}){
    const list=this.bank[name],loud=level*(deep?voice.low:voice.high)
    if(!list?.length)return this.want?.(name)
    if(!(loud>INAUDIBLE)||this.sources>=this.cap)return
    let pick=Math.floor(Math.random()*list.length)
    if(pick===this.recent[name])pick=(pick+1)%list.length
    this.recent[name]=pick
    const speed=voice.world?this.rate:1,base=rate*random(.94,1.065),path=deep?'deep':'front'
    const node=this.ctx.createBufferSource(),gain=voice.lane.take(path)
    node.buffer=list[pick]
    node.playbackRate.value=base*speed
    gain.gain.value=loud*random(.88,1.1)
    this.attach(voice,node,node,gain,base,path)
    node.start(voice.at+at/speed)
  }
  // A band of noise or a pitch that moves. It serves the many small tools
  // and signals that need no recording of their own. `hold` keeps it at its
  // full level for a while, as a beep needs.
  sweep(voice,source,from,to,peak,length,delay=0,attack=.003,q=.68,hold=0){
    const {ctx}=this,tone=TONES.includes(source),loud=NARROW*peak*voice.high
    const texture=[this.bank[source]].flat()[0]
    if(!tone&&!texture)return this.want?.(source)
    if(!(loud>INAUDIBLE)||this.sources>=this.cap)return
    const speed=voice.world?this.rate:1,base=random(.92,1.08)
    const t=voice.at+delay/speed,duration=length/speed,end=t+duration
    const node=tone?ctx.createOscillator():ctx.createBufferSource(),gain=voice.lane.take('front')
    let output=node,pitch=node.frequency
    if(tone)node.type=source
    else{
      node.buffer=texture
      node.playbackRate.value=base*speed
      if(from){
        output=ctx.createBiquadFilter()
        output.type='bandpass'
        output.Q.value=q
        node.connect(output)
        pitch=coarse(output.frequency)
      }
    }
    if(pitch){
      pitch.setValueAtTime(from*speed,t)
      pitch.exponentialRampToValueAtTime(to*speed,t+duration*.72)
    }
    gain.gain.value=0
    gain.gain.setValueAtTime(0,t)
    gain.gain.linearRampToValueAtTime(loud,t+attack/speed)
    if(hold)gain.gain.setValueAtTime(loud,t+(attack+hold)/speed)
    gain.gain.exponentialRampToValueAtTime(.0001,end)
    this.attach(voice,node,output,gain,base,'front')
    if(tone)node.start(t)
    else node.start(t,random(0,Math.max(0,texture.duration-.018-length*1.08)))
    node.stop(end+.012)
  }
  // Bend everything that is already sounding, like a tape losing speed.
  slow(on,t){
    this.rate=on?SLOW:1
    for(const voice of this.live){
      if(!voice.world)continue
      for(const {node,base} of voice.parts)node.playbackRate?.setTargetAtTime(base*this.rate,t,.13)
    }
  }
  // The click that opens a menu is still allowed to finish.
  silence(t){for(const voice of [...this.live])if(voice.world)this.release(voice,t,.008)}
}
