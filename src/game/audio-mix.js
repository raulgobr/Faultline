import {limit} from './audio-space.js'

// The fixed part of the audio graph. Everything in the world passes one tone
// filter, a slow compressor and a limiter. The final curve can never exceed
// CEILING, so any number of simultaneous impacts stays free of clipping.
export const CEILING=.97
const KNEE=.62,OVERDRIVE=2.4
const OPEN=20000,SLOWED=1700
// What the rubber of a mask lets through to the ears.
const HOODED=4300
// The same after a bang that was too much for them.
const DEAF=900
// How fast the world comes back after a near shot, in seconds.
const RETURN=.13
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
    // All that has a place out there. It steps back for the weapon in hand.
    this.world=gain(1)
    // What the great blast leaves of it: nothing between its flash and its shock.
    this.calm=gain(1)
    chain(this.world,this.calm,this.dry)
    this.behind={until:-1,depth:1}
    // Continuous city sounds give way for a moment after a loud event, and
    // ash that falls for minutes swallows them.
    this.bed=gain(1)
    this.ash=gain(1)
    chain(this.bed,this.ash,this.world)
    this.ducked={at:-1,until:-1,depth:1}
    this.street()
    // What the world, but not the player, sends to the streets.
    this.echo=gain(1)
    this.hollow=gain(1)
    chain(this.echo,this.hollow,this.wet)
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
    // What follows is diffuse. Streets and rooms have replies of their own,
    // and only the one around the listener is fed.
    this.sendTail=filter('highpass',130)
    this.wet.connect(this.sendTail)
    this.replies={}
    this.halls={}
    this.fed=null
  }
  reply(name,buffer){if(buffer)this.replies[name]=buffer}
  // A hall is built when somebody first enters such a place.
  hall(name){
    if(!this.halls[name]&&this.replies[name]){
      const {gain}=kit(this.ctx),node=this.ctx.createConvolver(),level=gain(0)
      node.buffer=this.replies[name]
      chain(node,level,this.dry)
      this.halls[name]={node,level}
    }
    return this.halls[name]
  }
  // The hall that is left behind still rings out.
  feed(name){
    if(name===this.fed||name&&!this.hall(name))return
    if(this.fed)this.sendTail.disconnect(this.halls[this.fed].node)
    if(name)this.sendTail.connect(this.halls[name].node)
    this.fed=name
  }
  level(value,smooth=.015){this.master.gain.setTargetAtTime(value,this.ctx.currentTime,smooth)}
  // The streets around the listener decide how much of a sound returns. `hard`
  // is what the floor and the walls of a room leave of it.
  room(r,t,detail){
    const built=limit((r.gain-.021)/.16,0,1),hard=r.hard??.7
    this.slaps.forEach((slap,i)=>{
      const side=i?r.right:r.left
      slap.delay.delayTime.setTargetAtTime(r.inside?.013+i*.008:side.delay,t,.16)
      slap.level.gain.setTargetAtTime(r.inside?.24*hard:.03+.5*side.gain,t,.1)
    })
    this.feed(detail>0?r.inside?'room':'street':null)
    if(this.fed)this.halls[this.fed].level.gain.setTargetAtTime(r.inside?.9*hard:.07+.93*built,t,.15)
  }
  slow(on,t){
    this.slowed=on
    this.shade(t,on?.13:.3)
  }
  hood(on,t){
    if(on===!!this.hooded)return
    this.hooded=on
    this.shade(t,.09)
  }
  // Slow motion and a mask both take the top off the world.
  get clear(){return this.slowed?SLOWED:this.hooded?HOODED:OPEN}
  shade(t,smooth){
    const {frequency}=this.tone
    frequency.cancelScheduledValues(t)
    frequency.setTargetAtTime(this.clear,t,smooth)
  }
  // Ears that have had too much hear the world through wool. `seconds` until
  // most of it is back.
  stun(t,seconds){
    if(!(seconds>.2))return
    const {frequency}=this.tone
    frequency.cancelScheduledValues(t)
    frequency.setTargetAtTime(DEAF,t,.25)
    frequency.setTargetAtTime(this.clear,t+seconds*.45,seconds*.3)
  }
  // All that sounds out there, down to `level`. The player's own things go on.
  still(level,t,smooth){
    for(const {gain} of [this.calm,this.hollow]){
      gain.cancelScheduledValues(t)
      gain.setTargetAtTime(level,t,smooth)
    }
  }
  // The same for what goes on all the time: streets, wind, machines, animals.
  settle(level,t,smooth){
    const {gain}=this.ash
    gain.cancelScheduledValues(t)
    gain.setTargetAtTime(level,t,smooth)
  }
  // Everything in the world becomes quieter by `depth` for `hold` seconds, so
  // that one near sound stands out in a battle. A louder one would not: the
  // limiter already holds the whole mix down.
  favour(at,{depth,hold},rate=1){
    const {behind}=this,until=at+hold/rate
    if(at<behind.until&&depth>behind.depth)return
    behind.until=until
    behind.depth=depth
    for(const {gain} of [this.world,this.echo]){
      gain.cancelScheduledValues(at)
      gain.setTargetAtTime(depth,at,.004)
      gain.setTargetAtTime(1,until,RETURN/rate)
    }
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
