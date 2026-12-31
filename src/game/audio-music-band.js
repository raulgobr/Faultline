import {limit} from './audio-space.js'
import {reseed,rand,pole} from './audio-paint.js'
import {BAR,STEP,STEPS} from './audio-music-theme.js'
import {GRAIN,hertz,waves,waveOf,oscillate,sculpt,throat} from './audio-music-wave.js'
import {drums} from './audio-music-drums.js'
import {sounds} from './audio-music-tones.js'
import {Room} from './audio-music-room.js'

// Plays a bar of the score into samples. Every note is complete in the bar in
// which it begins, tail and echo included, so two bars only have to overlap and
// no seam can click. Held notes keep their phase from bar to bar and cross over
// in the first moments of the next one.
export const TAIL=BAR         // seconds that ring on behind a bar
// The groups of the mix, with the share of each that goes to the room.
const GROUPS={drums:.1,low:.03,body:.26,air:.75}
// Leaves room above for the loudest beat. The conductor makes up for it.
const LEVEL=.32,KNEE=.5,CEILING=.95

export class Band{
  constructor(rate,seed=1){
    this.rate=rate
    this.frames=Math.round(BAR*rate)
    this.saw=waves(rate,n=>1/n)
    this.hollow=waves(rate,n=>n%2?1/n:.24/n)
    this.kit=drums(rate)
    this.room=new Room(rate)
    this.seed=seed
    // Desks for one note at a time. A cue is the longest that has to fit.
    const most=this.frames*2+Math.round(TAIL*rate),grains=Math.ceil(most/GRAIN)+3
    this.desk=[0,1].map(()=>new Float32Array(most))
    ;[this.env,this.cut,this.bend]=[0,1,2].map(()=>new Float32Array(grains))
  }
  // A bar, or a cue of up to two bars, as two channels.
  play(bar){
    const {rate}=this,length=Math.round((bar.steps*STEP+TAIL)*rate),bus={}
    this.size=length
    this.origin=bar.index*this.frames
    this.time=this.origin/rate
    this.bus=bus
    this.kicks=[]
    reseed(this.seed*7919+bar.index*31+bar.notes.length+1)
    for(const name in GROUPS)bus[name]=[new Float32Array(length),new Float32Array(length)]
    for(const note of bar.notes)sounds[note.sound](this,note)
    this.give(bus.low,.42)
    this.give(bus.body,.3)
    return this.master(bus,length)
  }
  // The strings and the bass step back for each kick, or both turn to mud.
  give(channels,depth){
    for(const {at,level} of this.kicks){
      const n=Math.round(.19*this.rate),dip=depth*Math.min(1,level)
      for(const out of channels)for(let i=0;i<n&&at+i<out.length;i++)out[at+i]*=1-dip*Math.min(1,i/90)*(1-i/n)
    }
  }
  master(bus,length){
    const send=[new Float32Array(length),new Float32Array(length)],out=bus.drums
    for(const [name,share] of Object.entries(GROUPS))for(const c of [0,1]){
      const from=bus[name][c],to=out[c],wet=send[c],keep=name==='drums'?0:1
      for(let i=0;i<length;i++){wet[i]+=from[i]*share;to[i]+=from[i]*keep}
    }
    this.room.reply(send,out)
    for(const channel of out)this.finish(channel)
    return out
  }
  // Nothing below the bass, never more than full scale, and an open end.
  finish(x){
    const k=pole(38,this.rate),close=Math.round(.5*this.rate),n=x.length
    let a=0,b=0
    for(let i=0;i<n;i++){
      a+=(x[i]-a)*k
      const high=x[i]-a
      b+=(high-b)*k
      const y=(high-b)*LEVEL,m=Math.abs(y),left=n-1-i
      x[i]=(m<KNEE?y:Math.sign(y)*(KNEE+(CEILING-KNEE)*Math.tanh((m-KNEE)/(CEILING-KNEE))))*(left<close?left/close:1)
    }
  }

  // --- what the instruments share ---
  start(note){return Math.max(0,Math.round(note.at*STEP*this.rate))}
  clear(desk,n){return this.desk[desk].fill(0,0,n)}
  // Adds a finished note to its group, with equal power across the ears.
  place(from,n,at,group,level,pan=0){
    const [left,right]=this.bus[group],turn=(limit(pan,-1,1)+1)*Math.PI/4,l=level*Math.cos(turn),r=level*Math.sin(turn)
    const end=Math.min(n,this.size-at)
    for(let i=0;i<end;i++){const x=from[i];left[at+i]+=x*l;right[at+i]+=x*r}
  }
  // One stroke on the kit. `wet` sends a second one through the room.
  strike(note,name,group,level,pick=limit(note.pitch,0,.999)){
    const takes=this.kit[name],take=takes[Math.floor(pick*takes.length)],at=this.start(note),loud=level*note.level
    this.place(take,take.length,at,group,loud,note.pan)
    if(note.wet)this.place(take,take.length,at,'air',loud*note.wet*.5,-(note.pan??0))
    return at
  }
  // The level of a note over time: up, down to `hold`, away after `end`. Held
  // notes rise and fall in straight lines that add up to one.
  shape(grains,{up,fall,hold,end,off,straight}){
    for(let g=0;g<=grains;g++){
      const t=g*GRAIN/this.rate
      let v=t<up?t/up:hold+(1-hold)*Math.exp(-(t-up)/fall)
      if(!straight&&t<up)v=Math.sin(v*Math.PI/2)
      if(t>end){const u=limit((t-end)/off,0,1);v*=straight?1-u:(1-u)**2}
      this.env[g]=v
    }
  }
  // A tone out of several oscillators a few cents apart, one set for each ear.
  //   up,fall,hold,off  envelope, see shape()
  //   cut(t,level)      cutoff in hertz, `q` its edge, `grit` how much it growls
  //   sway(t)           pitch factor, `mouth` resonances instead of an open bell
  tone(note,{group,set=this.saw,sides,up,fall=1,hold=1,off,level,q=.7,grit=0,cut,sway,mouth}){
    const {rate,env,bend}=this,at=this.start(note),hz=hertz(note.pitch),end=note.length*STEP
    const n=Math.min(this.size-at,Math.ceil((end+off)*rate)),grains=Math.ceil(n/GRAIN)+1,table=waveOf(set,hz)
    if(n<=0)return at
    this.shape(grains,{up,fall,hold,end,off,straight:note.hold})
    for(let g=0;g<=grains;g++){
      const t=g*GRAIN/rate
      this.cut[g]=cut(t,env[g])
      if(sway)bend[g]=sway(t)
    }
    for(const [side,{pan,cents}] of sides.entries()){
      let out=this.clear(0,n)
      for(const [k,c] of cents.entries()){
        const f=hz*2**(c/1200),phase=note.hold?f*(this.time+at/rate)+k*.37+side*.21:rand(0,1)
        oscillate(out,n,table,f/rate,phase,1/Math.sqrt(cents.length),sway?bend:null)
      }
      if(mouth){
        const wide=this.clear(1,n)
        for(const [f,width,share] of mouth)throat(out,wide,n,rate,f,width,share)
        out=wide
      }
      sculpt(out,n,rate,env,this.cut,q,grit)
      this.place(out,n,at,group,level*note.level,(note.pan??0)+pan)
    }
    return at
  }
}
