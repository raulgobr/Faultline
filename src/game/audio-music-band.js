import {limit} from './audio-space.js'
import {reseed,rand,pole} from './audio-paint.js'
import {BAR,STEP,STEPS} from './audio-music-theme.js'
import {LONGEST} from './audio-music-parts.js'
import {GRAIN,hertz,waves,waveOf,oscillate,sculpt,throat} from './audio-music-wave.js'
import {drums} from './audio-music-drums.js'
import {sounds} from './audio-music-tones.js'
import {Room} from './audio-music-room.js'

// Plays a bar of the score into samples. Every note is complete in the bar in
// which it begins, tail and echo included, so two bars only have to overlap and
// no seam can click. Held notes keep their phase from bar to bar and cross over
// in the first moments of the next one.
const TAIL=1.7,RING=2.5       // seconds that go on behind a bar, and behind bells
// The groups of the mix, with the share of each that goes to the room. Those
// that give way to the kick have a desk of their own, and this is how far.
const SHARE={drums:.1,low:.03,body:.26,air:.75},GIVES={low:.42,body:.3}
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
    // Everything is laid out once and used for every bar, so neither this thread
    // nor the one that listens has to clear up. A cue is the longest piece.
    this.sheet=this.frames+Math.round(RING*rate)
    this.sheets=[]
    const most=Math.round((LONGEST*STEP+RING)*rate),grains=Math.ceil(most/GRAIN)+3,pair=()=>[new Float32Array(most),new Float32Array(most)]
    this.desk=pair()
    this.send=pair()
    this.own={low:pair(),body:pair()}
    ;[this.env,this.cut,this.bend]=[0,1,2].map(()=>new Float32Array(grains))
  }
  // Two empty channels. Those of a bar come back once they have been copied.
  blank(length){
    if(length>this.sheet)return [new Float32Array(length),new Float32Array(length)]
    const pair=this.sheets.pop()??[new Float32Array(this.sheet),new Float32Array(this.sheet)]
    for(const x of pair)x.fill(0)
    return pair
  }
  keep(pair){if(pair[0].length===this.sheet&&this.sheets.length<2)this.sheets.push(pair)}
  // A bar or a cue, as two channels. Their first `size` samples count.
  play(bar){
    const {rate,send,own}=this,tail=bar.notes.some(n=>n.sound==='bell')?RING:TAIL
    const length=this.size=Math.round((bar.steps*STEP+tail)*rate),out=this.out=this.blank(length)
    this.time=bar.index*this.frames/rate
    this.kicks=[]
    for(const pair of [send,own.low,own.body])for(const x of pair)x.fill(0,0,length)
    reseed(this.seed*7919+bar.index*31+bar.notes.length+1)
    for(const note of bar.notes)sounds[note.sound](this,note)
    for(const name in own)own[name].forEach((x,c)=>{
      this.give(x,GIVES[name])
      add(x,out[c],0,length,1)
      add(x,send[c],0,length,SHARE[name])
    })
    this.room.reply(send,out,length)
    for(const x of out)this.finish(x,length)
    return out
  }
  // The strings and the bass step back for each kick, or both turn to mud.
  give(x,depth){
    const n=Math.round(.19*this.rate)
    for(const {at,level} of this.kicks){
      const dip=depth*Math.min(1,level),end=Math.min(n,this.size-at)
      for(let i=0;i<end;i++)x[at+i]*=1-dip*Math.min(1,i/90)*(1-i/n)
    }
  }
  // Nothing below the bass, never more than full scale, and an open end.
  finish(x,n){
    const k=pole(38,this.rate),close=Math.round(.5*this.rate)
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
    const turn=(limit(pan,-1,1)+1)*Math.PI/4,own=this.own[group],end=Math.min(n,this.size-at)
    for(const [c,share] of [Math.cos(turn),Math.sin(turn)].entries()){
      add(from,(own??this.out)[c],at,end,level*share)
      if(!own)add(from,this.send[c],at,end,level*share*SHARE[group])
    }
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
function add(from,to,at,n,level){
  for(let i=0;i<n;i++)to[at+i]+=from[i]*level
}
