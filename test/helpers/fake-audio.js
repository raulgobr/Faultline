// A stand-in for AudioContext, so the mixer runs in Node. It keeps time,
// evaluates automation, ends sources when a browser would and refuses what
// Firefox refuses. There an exception like that ends the frame of the game.
class Param{
  constructor(ctx,value){this.ctx=ctx;this.base=value;this.events=[]}
  add(type,value,at,extra){
    assertFinite(value,at,extra??0)
    assertPositive(at,extra??0)
    if(type==='exponential'&&!(value>0))throw RangeError('Exponential ramps need a positive value')
    this.forget()
    this.events.push({type,value,at,extra})
    this.events.sort((a,b)=>a.at-b.at)
    return this
  }
  // What came before the last event that has begun no longer counts. Browsers let
  // go of it too, and a long run would sort ever longer lists.
  forget(){
    if(this.events.length<48)return
    const last=this.events.findLastIndex(e=>e.at<=this.ctx.currentTime)
    if(last<1)return
    this.base=this.at(this.events[last].at)
    this.events=this.events.slice(last)
  }
  setValueAtTime(v,at){return this.add('set',v,at)}
  linearRampToValueAtTime(v,at){return this.add('linear',v,at)}
  exponentialRampToValueAtTime(v,at){return this.add('exponential',v,at)}
  setTargetAtTime(v,at,time){return this.add('target',v,at,time)}
  cancelScheduledValues(at){
    assertFinite(at)
    assertPositive(at)
    this.events=this.events.filter(e=>e.at<at)
    return this
  }
  set value(v){assertFinite(v);this.base=v}
  get value(){return this.at(this.ctx.currentTime)}
  at(t){
    let value=this.base,from=0,approach=null
    const settle=until=>{
      if(approach)value=approach.value+(value-approach.value)*Math.exp(-(until-from)/approach.extra)
      from=until
    }
    for(const e of this.events){
      if(e.type==='linear'||e.type==='exponential'){
        if(e.at>t){
          const x=Math.max(0,(t-from)/(e.at-from))
          return e.type==='linear'?value+(e.value-value)*x:value*(e.value/value)**x
        }
        value=e.value;from=e.at;approach=null
        continue
      }
      if(e.at>t)break
      settle(e.at)
      if(e.type==='set'){value=e.value;approach=null}
      else approach=e
    }
    settle(Math.max(t,from))
    return value
  }
}
function assertFinite(...values){
  if(!values.every(Number.isFinite))throw TypeError('Audio parameters must be finite: '+values)
}
function assertPositive(...values){
  if(values.some(v=>v<0))throw RangeError('Times must not be negative: '+values)
}
class Node{
  constructor(ctx,kind,params={}){
    this.ctx=ctx;this.kind=kind;this.outputs=new Set()
    for(const [name,value] of Object.entries(params))this[name]=new Param(ctx,value)
    ctx.nodes.push(this)
  }
  // `wired` counts the nodes that lead anywhere. The browser works on them.
  connect(to){
    if(!(to instanceof Node))throw TypeError('Nothing to connect to')
    if(!this.outputs.size)this.ctx.wired++
    this.outputs.add(to)
    return to
  }
  disconnect(to){
    if(to&&!this.outputs.has(to))throw Error('Not connected to that node')
    if(!this.outputs.size)return
    if(to)this.outputs.delete(to)
    else this.outputs.clear()
    if(!this.outputs.size)this.ctx.wired--
  }
  get buffer(){return this.content??null}
  set buffer(buffer){
    if(typeof buffer?.getChannelData!=='function')throw TypeError('Not a buffer')
    if(this.content)throw Error('A node takes only one buffer')
    if(this.kind==='convolver'&&buffer.sampleRate!==this.ctx.sampleRate)throw Error('A reply needs the rate of the device')
    this.content=buffer
  }
}
class Source extends Node{
  start(at=0,offset=0){
    assertFinite(at,offset)
    assertPositive(at,offset)
    if(this.began!==undefined)throw Error('A source starts only once')
    this.began=Math.max(at,this.ctx.currentTime)
    this.offset=offset
    this.ctx.playing.add(this)
  }
  // Later calls replace the time of the first.
  stop(at=0){
    assertFinite(at)
    assertPositive(at)
    if(this.began===undefined)throw Error('A source that never started cannot stop')
    this.until=at
  }
  get end(){
    const length=this.buffer&&!this.loop?(this.buffer.duration-this.offset)/this.playbackRate.value:Infinity
    return Math.min(this.until??Infinity,this.began+length)
  }
}
export class FakeAudioContext{
  constructor({sampleRate=48000}={}){
    Object.assign(this,{sampleRate,currentTime:0,state:'running',nodes:[],wired:0,playing:new Set()})
    this.destination=new Node(this,'destination')
  }
  resume(){this.state='running';return Promise.resolve()}
  createBuffer(channels,length,sampleRate){
    if(!(channels>=1&&length>=1&&sampleRate>=8000&&sampleRate<=192000))throw Error('No such buffer: '+[channels,length,sampleRate])
    const data=Array.from({length:channels},()=>new Float32Array(length))
    return {length,sampleRate,duration:length/sampleRate,numberOfChannels:channels,getChannelData:i=>data[i]}
  }
  createGain(){return new Node(this,'gain',{gain:1})}
  createBiquadFilter(){return new Node(this,'filter',{frequency:350,Q:1,gain:0})}
  createStereoPanner(){return new Node(this,'pan',{pan:0})}
  createDelay(){return new Node(this,'delay',{delayTime:0})}
  createConvolver(){return new Node(this,'convolver')}
  createWaveShaper(){return new Node(this,'shape')}
  createDynamicsCompressor(){return new Node(this,'compressor',{threshold:-24,knee:30,ratio:12,attack:.003,release:.25})}
  createBufferSource(){return new Source(this,'buffer',{playbackRate:1})}
  createOscillator(){return new Source(this,'oscillator',{frequency:440})}
  // Move the clock and finish every source that has run out.
  advance(seconds){
    this.currentTime+=seconds
    for(const source of [...this.playing]){
      if(source.end>this.currentTime)continue
      this.playing.delete(source)
      source.onended?.()
    }
  }
}
// Hand out one context to code that calls `new AudioContext()`.
export function installAudio(ctx=new FakeAudioContext()){
  const before=globalThis.AudioContext
  globalThis.AudioContext=function(){return ctx}
  return {ctx,restore(){globalThis.AudioContext=before}}
}
