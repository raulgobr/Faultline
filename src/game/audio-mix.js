import {limit} from './audio-space.js'

// The fixed part of the audio graph. Everything in the world passes one tone
// filter, a slow compressor and a limiter. The final curve can never exceed
// CEILING, so any number of simultaneous impacts stays free of clipping.
export const CEILING=.97
const KNEE=.62,OVERDRIVE=2.4
const OPEN=20000,SLOWED=1700
// Slow motion halves every pitch. What drops below hearing would only push
// the limiter around.
const SUBSONIC=30

// Filters and panners normally recompute their coefficients for every sample
// while they move. Once per 128 samples sounds the same and costs far less.
export function coarse(param){
  try{param.automationRate='k-rate'}catch{/* Older browsers keep the fine rate. */}
  return param
}

// Straight through at moderate levels, then a smooth approach to the ceiling.
export function saturate(x){
  const a=Math.abs(x)
  return a<=KNEE?x:Math.sign(x)*(KNEE+(CEILING-KNEE)*Math.tanh((a-KNEE)/(CEILING-KNEE)))
}
export function curve(points=4097){
  return Float32Array.from({length:points},(_,i)=>saturate((i/(points-1)*2-1)*OVERDRIVE))
}

// Shorthand for the few kinds of node that the mix is built from.
const kit=ctx=>({
  gain(value){const node=ctx.createGain();node.gain.value=value;return node},
  filter(type,hz,q=.5){
    const node=ctx.createBiquadFilter()
    node.type=type;node.frequency.value=hz;node.Q.value=q
    return node
  },
  press(threshold,knee,ratio,attack,release){
    const node=ctx.createDynamicsCompressor()
    Object.entries({threshold,knee,ratio,attack,release}).forEach(([k,v])=>{node[k].value=v})
    return node
  }
})
const chain=(...nodes)=>{nodes.reduce((a,b)=>{a.connect(b);return b});return nodes[0]}

export class Mix{
  constructor(ctx){
    this.ctx=ctx
    const {gain,filter,press}=kit(ctx)
    this.master=gain(0)
    const shape=ctx.createWaveShaper()
    shape.curve=curve()
    // Quiet detail stays put while a collapse leans on the first stage. The
    // attack is long enough for the front of a blast to pass untouched.
    const glue=press(-12,10,2,.02,.3),ceiling=press(-3.5,3,20,.001,.09)
    this.tone=filter('lowpass',OPEN)
    this.dry=gain(1)
    chain(this.dry,this.tone,filter('highpass',SUBSONIC,.7),glue,gain(.72),ceiling,gain(.95/OVERDRIVE),shape,this.master,ctx.destination)
    // Menus and tools held at the ear ignore slow motion and the street.
    this.ui=gain(1)
    this.ui.connect(ceiling)
    // Continuous city sounds give way for a moment after a loud event.
    this.bed=gain(1)
    this.bed.connect(this.dry)
    this.ducked={at:-1,until:-1,depth:1}
    this.street()
  }
  // Two early returns, one from each side, and a send to the diffuse tail.
  street(){
    const {ctx}=this,{gain,filter}=kit(ctx)
    this.wet=gain(1)
    this.slaps=[-.85,.85].map(side=>{
      const delay=ctx.createDelay(.5),level=gain(0)
      delay.delayTime.value=.12
      chain(delay,filter('lowpass',2400),level)
      if(ctx.createStereoPanner){
        const pan=ctx.createStereoPanner()
        pan.pan.value=side
        chain(level,pan,this.dry)
      }else level.connect(this.dry)
      this.wet.connect(delay)
      return {delay,level}
    })
    // A slap crosses the street and comes back from the other side.
    this.slaps.forEach((slap,i)=>chain(slap.level,gain(.42),this.slaps[1-i].delay))
    this.tail=gain(0)
    this.tail.connect(this.dry)
    this.sendTail=filter('highpass',130)
    this.hall=null
    this.diffuse=false
  }
  reply(buffer){
    this.hall=this.ctx.createConvolver()
    this.hall.buffer=buffer
    this.sendTail.connect(this.hall)
    this.hall.connect(this.tail)
  }
  level(value,smooth=.015){this.master.gain.setTargetAtTime(value,this.ctx.currentTime,smooth)}
  // The streets around the listener decide how much of a sound returns.
  room(r,t,detail){
    const built=limit((r.gain-.021)/.16,0,1)
    this.slaps.forEach((slap,i)=>{
      const side=i?r.right:r.left
      slap.delay.delayTime.setTargetAtTime(r.inside?.021+i*.008:side.delay,t,.16)
      slap.level.gain.setTargetAtTime(r.inside?.3:.03+.5*side.gain,t,.1)
    })
    this.tail.gain.setTargetAtTime(r.inside?.35:.07+.93*built,t,.15)
    const diffuse=detail>0&&!!this.hall
    if(diffuse!==this.diffuse){
      this.diffuse=diffuse
      if(diffuse)this.wet.connect(this.sendTail)
      else this.wet.disconnect(this.sendTail)
    }
  }
  slow(on,t){
    this.tone.frequency.cancelScheduledValues(t)
    this.tone.frequency.setTargetAtTime(on?SLOWED:OPEN,t,on?.13:.3)
  }
  duck(at,level,hold=.28){
    const depth=limit(1-level*.9,.16,1)
    if(depth>.86||at>=this.ducked.at&&at<this.ducked.until&&depth>=this.ducked.depth)return
    const {gain}=this.bed
    gain.cancelScheduledValues(at)
    gain.setTargetAtTime(depth,at,.02)
    gain.setTargetAtTime(1,at+hold,.8)
    this.ducked={at,until:at+hold+.5,depth}
  }
}
