import {limit,finite,random,absorption} from './audio-space.js'
import {coarse} from './audio-mix.js'

// Continuous sounds. Each name owns at most one looping source, which starts
// when it becomes audible and stops after it has faded.
const SILENT=.0004
// Most loops at once at the three levels of detail. An ordinary battle has a
// dozen, so only a scene with everything in it comes to the limit.
export const BEDS=[16,24,32]
const EAR={level:1,rate:1,pan:0,distance:0,cut:20000}

export class Loops{
  constructor(ctx,mix,bank){
    Object.assign(this,{ctx,mix,bank,rate:1,cap:Infinity})
    this.live=new Map()
    this.leaving=new Set()
  }
  // `from` is a place in the world. `delay` lets a distant collapse arrive as
  // late as its crash does. `solid` sounds are not ducked by louder events.
  // `glide` is how fast pitch, tone and place follow, for what flies past.
  set(name,spec){
    const from=spec.from||EAR,level=finite((spec.level||0)*from.level)
    let loop=this.live.get(name)
    if(level<SILENT){if(loop)this.fade(loop,spec);return}
    const speed=finite((spec.pitch??1)*(from.rate??1),1)*this.rate
    if(!loop){
      if(!this.bank[spec.texture])return this.want?.(spec.texture)
      if(!this.admit(level))return
      loop=this.start(spec,speed)
      this.live.set(name,loop)
    }
    const {last}=loop,at=this.ctx.currentTime+(spec.delay||0),{smooth=.12,glide}=spec
    loop.silent=null
    // Skip changes too small to hear. They would only fill the timeline.
    if(Math.abs(level-last.level)>Math.max(.0003,last.level*.05))loop.gain.gain.setTargetAtTime(last.level=level,at,smooth)
    if(Math.abs(speed-last.speed)>.006)loop.node.playbackRate.setTargetAtTime(last.speed=speed,at,glide??.06)
    const tone=limit(spec.hz*(this.rate<1?.6:1),20,20000)
    if(Math.abs(tone-last.tone)>last.tone*.03)loop.band.frequency.setTargetAtTime(last.tone=tone,at,glide??.08)
    if(loop.air){
      const air=limit(Math.min(spec.cut??20000,from.cut??20000,absorption(from.distance??0)),60,20000)
      if(Math.abs(air-last.air)>last.air*.05)loop.air.frequency.setTargetAtTime(last.air=air,at,glide??.07)
    }
    const pan=finite(from.pan)
    if(loop.pan&&Math.abs(pan-last.pan)>.015)loop.pan.pan.setTargetAtTime(last.pan=pan,at,glide??.05)
  }
  // Starts at its own pitch, so that nothing chirps as it fades in.
  start({texture,q=.6,cut,from,send,solid},speed){
    const {ctx,mix}=this,node=ctx.createBufferSource(),band=ctx.createBiquadFilter(),gain=ctx.createGain()
    const chain=[node,band]
    node.buffer=this.bank[texture]
    node.loop=true
    node.playbackRate.value=speed
    band.type='bandpass'
    band.Q.value=q
    coarse(band.frequency)
    gain.gain.value=0
    let air=null,pan=null
    if(from||cut){
      air=ctx.createBiquadFilter()
      air.type='lowpass'
      air.Q.value=.5
      coarse(air.frequency)
      chain.push(air)
    }
    chain.push(gain)
    if(from&&ctx.createStereoPanner){
      pan=ctx.createStereoPanner()
      coarse(pan.pan)
      chain.push(pan)
    }
    const nodes=chain.slice()
    chain.push(solid?from?mix.world:mix.dry:mix.bed)
    chain.reduce((a,b)=>{a.connect(b);return b})
    if(send){
      const share=ctx.createGain()
      share.gain.value=send
      gain.connect(share)
      share.connect(from?mix.echo:mix.wet)
      nodes.push(share)
    }
    // Impossible previous values make the first tick set every parameter.
    const loop={node,band,air,gain,pan,silent:null,last:{level:0,speed,tone:0,air:0,pan:-9}}
    node.onended=()=>{nodes.forEach(n=>n.disconnect());this.leaving.delete(loop)}
    node.start(ctx.currentTime,random(0,node.buffer.duration*.97))
    return loop
  }
  // Another source takes this name over. The old one fades where it is, and
  // the next set() starts a loop of its own.
  leave(name,smooth=.16){
    const loop=this.live.get(name),t=this.ctx.currentTime
    if(!loop)return
    this.live.delete(name)
    this.leaving.add(loop)
    loop.gain.gain.setTargetAtTime(0,t,smooth)
    loop.node.stop(t+smooth*7)
  }
  fade(loop,{smooth=.12,delay=0}){
    if(loop.silent!==null)return
    loop.silent=this.ctx.currentTime+delay
    loop.rest=Math.max(.7,smooth*7)
    loop.last.level=0
    loop.gain.gain.setTargetAtTime(0,loop.silent,smooth)
  }
  // Whoever has nothing more to say fades its loops once and forgets them.
  hush(names,smooth=.3){
    for(const name of names){
      const loop=this.live.get(name)
      if(loop)this.fade(loop,{smooth})
    }
  }
  // Ends what has faded. The mixer asks for it on every tick.
  tidy(t){
    for(const [name,loop] of this.live)if(loop.silent!==null&&t-loop.silent>loop.rest){
      loop.node.stop(t+.01)
      this.live.delete(name)
    }
  }
  // A crowded scene keeps its loudest loops. One that is refused asks again on
  // the next tick, so the margin keeps two equals from changing places.
  admit(level){
    if(this.live.size<this.cap)return true
    let quietest=null,low=level/1.5
    for(const [name,loop] of this.live)if(loop.last.level<low){low=loop.last.level;quietest=name}
    if(quietest)this.leave(quietest)
    return !!quietest
  }
  silence(t){
    for(const {gain,node} of [...this.live.values(),...this.leaving]){
      gain.gain.cancelScheduledValues(t)
      gain.gain.setTargetAtTime(0,t,.009)
      node.stop(t+.07)
    }
    this.live.clear()
  }
}
