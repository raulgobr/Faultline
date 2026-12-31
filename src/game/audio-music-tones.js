import {white,pole,ring,burst} from './audio-paint.js'
import {BAR,STEP} from './audio-music-theme.js'
import {GRAIN,hertz,throat} from './audio-music-wave.js'

// The instruments. Each of them plays one note of the score on the band, which
// lends it oscillators, filters and envelopes, see audio-music-band.js.
const CROSS=.3                // seconds in which held notes change over
// Whatever bends the pitch of a held note turns a whole number of times in a
// bar. Otherwise the next bar meets the note out of step and cancels it.
const TURN=2*Math.PI/BAR
const both=(pan,...cents)=>[{pan:-pan,cents},{pan,cents:cents.map(c=>-c-1)}]

const tones={
  drone(band,note){
    const drift=t=>Math.sin((band.time+t)*.31+note.pitch)
    band.tone(note,{group:'low',sides:both(.55,-5,4),up:CROSS,off:CROSS,level:.085,cut:t=>250+95*drift(t)+note.pitch*1.3})
  },
  // Struck and damped at once.
  pluck(band,note){
    const {open=.5,wet}=note
    band.tone(note,{group:'low',set:band.hollow,sides:[{pan:0,cents:[-4,5]}],up:.002,fall:.075+.05*open,hold:.12,off:.05,level:.45,q:1.9,grit:1.3,
      cut:t=>170+note.pitch*4+(900+2300*open)*Math.exp(-t/(.028+.03*open))})
    if(wet)band.tone(note,{group:'air',set:band.hollow,sides:[{pan:0,cents:[0]}],up:.002,fall:.07,hold:0,off:.05,level:.24*wet,cut:()=>1500})
  },
  bass(band,note){
    const {open=.5}=note,late=note.length*STEP
    band.tone(note,{group:'low',sides:[{pan:0,cents:[-6,0,6]}],up:.004,fall:.22+late*.5,hold:.5,off:.045,level:.35,q:1.1,grit:2.1,
      cut:t=>190+(380+1100*open)*Math.exp(-t/(.07+late*.25))})
  },
  // A section of short bows, half of it on each side.
  short(band,note){
    const bright=1500+2100*note.level
    const at=band.tone(note,{group:'body',sides:both(.35,-9,3),up:.011,fall:.085,hold:.26,off:.085,level:.18,q:.8,
      cut:t=>500+bright*Math.exp(-t/.11)+note.pitch*8})
    // The hair bites before the string speaks.
    const n=Math.round(.03*band.rate),bite=band.clear(0,n)
    burst(bite,0,band.rate,2900,.0045,.5)
    band.place(bite,n,at,'body',.085*note.level,note.pan)
  },
  long(band,note){
    const {time}=band,seed=note.pitch*1.7
    band.tone(note,{group:'body',sides:both(.45,-8,-1,7),up:CROSS,off:CROSS,level:.08,
      cut:t=>520+1500*(note.open??.4)+160*Math.sin((time+t)*.7+seed),
      sway:t=>1+.0022*Math.sin((time+t)*11*TURN+seed)*(.6+.4*Math.sin((time+t)*TURN+seed))})
  },
  // Two rows of low brass. It gets brighter as it gets louder.
  brass(band,note){
    const {open=.5,slow,growl=0}=note,late=note.length*STEP
    band.tone(note,{group:'body',sides:both(.3,-7,2),up:slow?.34:.035,fall:slow?1.6:.16+late*.45,hold:slow?.55:.42,off:slow?.5:.13,
      level:.23,q:.85,grit:1.7,cut:(t,v)=>150+note.pitch*2+(700+2300*open)*v*v*(1+growl*.4*Math.sin(t*150)),
      sway:t=>1-.016*Math.exp(-t/.03)})
  },
  horn(band,note){
    const {open=.5}=note,late=note.length*STEP,shake=t=>t>.35?.0035*Math.sin(t*31)*Math.min(1,(t-.35)*3):0
    band.tone(note,{group:'body',sides:both(.2,-4,3),up:.05,fall:.4+late*.5,hold:.62,off:.16,level:.265,q:.9,grit:1.25,
      cut:(t,v)=>240+note.pitch*4+(500+1500*open)*v*v,sway:t=>1-.012*Math.exp(-t/.04)+shake(t)})
  },
  // Men who sing without a word.
  choir(band,note){
    const {time}=band,seed=note.pitch*2.3,{hold}=note
    band.tone(note,{group:'air',sides:both(.4,-11,2,9),up:hold?CROSS:.16,off:hold?CROSS:.3,level:.125,cut:()=>3600,
      mouth:[[420,90,1],[760,110,.75],[2450,210,.22],[3100,260,.1]],
      sway:t=>1+.006*Math.sin((time+t)*10*TURN+seed)+.003*Math.sin((time+t)*2*TURN+seed)})
  },
  // Very high strings close to the bridge.
  thin(band,note){
    const {time}=band,seed=note.pitch*3.1,{hold}=note
    band.tone(note,{group:'air',sides:both(.3,-7,4),up:hold?CROSS:.6,off:hold?CROSS:.6,level:.045,
      cut:t=>1900+500*Math.sin((time+t)*.9+seed)+420*Math.sin((time+t)*56+seed),
      sway:t=>1+.004*Math.sin((time+t)*13*TURN+seed)})
  },
  // A bell of cracked iron with felt on the hammer.
  bell(band,note){
    const {rate}=band,at=band.start(note),n=band.size-at,hz=hertz(note.pitch),soft=(330/hz)**.4
    if(n<=0)return
    for(const side of [-1,1]){
      const out=band.clear(0,n)
      for(const [ratio,share,decay] of [[1,1,1.5],[2.004,.42,.95],[2.98,.3,.6],[4.21,.13,.36],[5.46,.08,.22],[.501,.16,1.1]])
        ring(out,0,rate,hz*ratio*(1+side*.0011),decay*soft,share)
      burst(out,0,rate,hz*2.2,.008,.12)
      band.place(out,n,at,'air',.15*note.level,(note.pan??0)+side*.35)
    }
  }
}

// Noise that grows, filtered by `tune(u)` as `u` runs from 0 to 1.
function grow(band,note,level,tune){
  const {rate}=band,at=band.start(note),n=Math.min(band.size-at,Math.round(note.length*STEP*rate)),out=band.clear(0,n)
  let a=0,b=0
  for(let from=0;from<n;from+=GRAIN){
    const u=from/n,[high,low,amp]=tune(u),k=pole(high,rate),k2=pole(low,rate),end=Math.min(n,from+GRAIN)
    for(let i=from;i<end;i++){
      a+=(white()-a)*k;b+=(a-b)*k2
      out[i]=(a-b)*amp*Math.min(1,(n-i)/400)
    }
  }
  band.place(out,n,at,'body',level*note.level,note.pan)
}
const noises={
  // A breath through steel finds one tone.
  breath(band,note){
    const {rate}=band,at=band.start(note),n=Math.min(band.size-at,Math.round((note.length*STEP+.5)*rate)),hz=hertz(note.pitch)
    const from=band.clear(0,n),out=band.clear(1,n)
    for(let i=0;i<n;i++)from[i]=white()*Math.sin(Math.PI*i/n)**2
    for(const [r,share] of [[1,1],[2.01,.5],[2.99,.3],[4.7,.16]])throat(from,out,n,rate,hz*r,hz*.02,share*2.4)
    band.place(out,n,at,'air',.5*note.level,note.pan)
  },
  // What announces the next section: a climb, or a cymbal played backwards.
  riser:(band,note)=>grow(band,note,.42,u=>[400+4600*u*u,180+900*u,u**3]),
  swell:(band,note)=>grow(band,note,.36,u=>[7800,2600,Math.exp(-5.5*(1-u))])
}
// name of the drum, its group and its level
const drum=(name,group,level,pick)=>(band,note)=>band.strike(note,name,group,level,pick)
const kit={
  boom(band,note){band.kicks.push({at:band.strike(note,'boom','drums',.93,white()*.5+.5),level:note.level})},
  drum:drum('drum','drums',.5),snare:drum('snare','drums',1.05),brush:drum('brush','drums',.62),
  tick:drum('tick','drums',.6),hiss:drum('hiss','drums',.45),anvil:drum('anvil','body',.2),
  clang:drum('clang','body',.26),crash:drum('crash','body',.5),beat:drum('beat','low',.6)
}
export const sounds={...tones,...noises,...kit}
