// A stand-in for AudioContext, so the mixer runs in Node. It keeps time,
// evaluates automation and ends sources when a browser would.
class Param{
  constructor(ctx,value){this.ctx=ctx;this.base=value;this.events=[]}
  add(type,value,at,extra){
    assertFinite(value,at,extra??0)
    if(type==='exponential'&&!(value>0))throw RangeError('Exponential ramps need a positive value')
    this.events.push({type,value,at,extra})
    this.events.sort((a,b)=>a.at-b.at)
    return this
  }
  setValueAtTime(v,at){return this.add('set',v,at)}
  linearRampToValueAtTime(v,at){return this.add('linear',v,at)}
  exponentialRampToValueAtTime(v,at){return this.add('exponential',v,at)}
  setTargetAtTime(v,at,time){return this.add('target',v,at,time)}
  cancelScheduledValues(at){this.events=this.events.filter(e=>e.at<at);return this}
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
class Node{
  constructor(ctx,kind,params={}){
    this.ctx=ctx;this.kind=kind;this.outputs=new Set()
    for(const [name,value] of Object.entries(params))this[name]=new Param(ctx,value)
    ctx.nodes.push(this)
  }
  connect(to){if(!to)throw TypeError('Nothing to connect to');this.outputs.add(to);return to}
  disconnect(to){if(to)this.outputs.delete(to);else this.outputs.clear()}
}
class Source extends Node{
  start(at=0,offset=0){
    assertFinite(at,offset)
    if(this.began!==undefined)throw Error('A source starts only once')
    this.began=Math.max(at,this.ctx.currentTime)
    this.offset=offset
    this.ctx.playing.add(this)
  }
  stop(at=0){assertFinite(at);this.until=at}
  get end(){
    const length=this.buffer&&!this.loop?(this.buffer.duration-this.offset)/this.playbackRate.value:Infinity
    return Math.min(this.until??Infinity,this.began+length)
  }
}
export class FakeAudioContext{
  constructor({sampleRate=48000}={}){
    Object.assign(this,{sampleRate,currentTime:0,state:'running',nodes:[],playing:new Set()})
    this.destination=new Node(this,'destination')
  }
  resume(){this.state='running';return Promise.resolve()}
  createBuffer(channels,length,sampleRate){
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
