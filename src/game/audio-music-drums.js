import {TAU} from './audio-space.js'
import {reseed,rand,white,pole,ring,burst} from './audio-paint.js'

// The drums and the metal of the score, struck once when the band sets up and
// then played like recordings. They share their brushes with the sounds of the
// game, but not their characters: short, tuned and dry, so nobody takes a drum
// for a shot or a blast.
const squash=(out,amount)=>{
  const top=Math.tanh(amount)
  for(let i=0;i<out.length;i++)out[i]=Math.tanh(out[i]*amount)/top
}
// Takes what is below hearing out, closes the end and sets the peak.
function trim(out,rate,peak=1,low=48){
  const k=pole(low,rate),tail=Math.min(out.length,Math.floor(rate*.06))
  let a=0,b=0,top=1e-6
  for(let i=0;i<out.length;i++){
    a+=(out[i]-a)*k
    const x=out[i]-a
    b+=(x-b)*k
    out[i]=(x-b)*Math.min(1,(out.length-1-i)/tail)
    top=Math.max(top,Math.abs(out[i]))
  }
  for(let i=0;i<out.length;i++)out[i]*=peak/top
  return out
}
// Noise above a frequency that dies away.
function sizzle(out,at,rate,low,decay,level,attack=0){
  const k=pole(low,rate),fall=Math.exp(-1/(decay*rate)),end=Math.min(out.length,at+Math.ceil(decay*rate*7)),rise=attack*rate
  let a=0,b=0,amp=level
  for(let i=at;i<end;i++){
    const x=white()
    a+=(x-a)*k;b+=(x-a-b)*k
    out[i]+=(x-a-b)*amp*(i-at<rise?(i-at)/rise:1)
    amp*=fall
  }
}
// A skin as wide as a door. Its overtones are those of a round membrane, and
// the first of them are gone before the note is.
function skin(out,at,rate,hz,length,level){
  for(const [ratio,share,decay] of [[1,1,1],[1.594,.55,.55],[2.136,.38,.4],[2.653,.22,.3],[3.156,.14,.22]])
    ring(out,at,rate,hz*ratio,length*decay,level*share)
  burst(out,at,rate,hz*7,.012,level*.55)
  burst(out,at,rate,3400,.0035,level*.3)
}
const RATIOS=[1,1.52,1.99,2.61,3.24,4.13,5.37,6.8]

// name: how many takes, how long, and how one of them is struck. `u` runs from
// 0 to 1 over the takes and is the size or the pitch.
const sticks={
  // The kick. Its pitch falls to 58 Hz and no further.
  boom:{takes:2,seconds:.62,strike(out,rate){
    let phase=0
    const floor=rand(57,60)
    for(let i=0;i<out.length;i++){
      const t=i/rate
      phase+=TAU*(floor+128*Math.exp(-t/.022)+26*Math.exp(-t/.09))/rate
      out[i]=Math.min(1,t/.0012)*Math.exp(-t/.17)*Math.sin(phase)
    }
    burst(out,0,rate,2600,.0045,.34)
    burst(out,0,rate,420,.02,.3)
    squash(out,2.1)
  }},
  // Three players on one large drum, never quite together.
  drum:{takes:8,seconds:1.1,strike(out,rate,u){
    const hz=74*(1+1.35*u)
    for(let n=0;n<3;n++)skin(out,Math.floor(n*rand(.002,.009)*rate),rate,hz*rand(.985,1.015),.34-.14*u,.6-.12*n)
    squash(out,1.5)
  }},
  snare:{takes:4,seconds:.5,strike(out,rate){
    ring(out,0,rate,rand(178,190),.07,.5)
    ring(out,0,rate,rand(326,340),.045,.32)
    sizzle(out,0,rate,1500,.055,.5)
    sizzle(out,Math.floor(.004*rate),rate,3200,.12,.26)
    burst(out,0,rate,900,.03,.35)
    squash(out,1.7)
  }},
  brush:{takes:4,seconds:.16,strike(out,rate){
    sizzle(out,0,rate,2300,.026,.6,.002)
    ring(out,0,rate,rand(186,200),.03,.22)
  }},
  tick:{takes:6,seconds:.14,strike(out,rate,u){
    sizzle(out,0,rate,6200+2400*u,.011+.012*u,.5)
    for(const r of [1,1.34,1.61])ring(out,0,rate,(3900+900*u)*r,.009,.16)
  }},
  hiss:{takes:2,seconds:.6,strike(out,rate){sizzle(out,0,rate,5200,.13,.6,.03)}},
  // A hammer on a rail.
  anvil:{takes:6,seconds:1,strike(out,rate,u){
    const hz=430+520*u
    for(const [k,r] of RATIOS.entries())for(const side of [-1,1])
      ring(out,0,rate,hz*r*rand(.99,1.01)*(1+side*.0022),(.24-.02*k)*rand(.7,1.2),.32/(1+k*.45))
    burst(out,0,rate,5200,.004,.5)
    burst(out,0,rate,hz,.02,.3)
    squash(out,1.4)
  }},
  // A pipe as long as a street, thrown on concrete.
  clang:{takes:5,seconds:2.3,strike(out,rate,u){
    const hz=112+96*u
    for(const [k,r] of [1,2.32,2.76,4.1,5.4,6.9,8.93].entries())for(const side of [-1,1])
      ring(out,0,rate,hz*r*(1+side*rand(.001,.003)),(.72-.075*k)*rand(.75,1.1),(k===0?.32:.4)/(1+k*.4))
    burst(out,0,rate,1700,.012,.4)
    burst(out,0,rate,380,.045,.3)
    squash(out,1.25)
  }},
  // The blow at the head of a section: skins, metal and a wash behind them.
  crash:{takes:3,seconds:2.4,strike(out,rate,u){
    skin(out,0,rate,70,.36,.8)
    skin(out,Math.floor(.011*rate),rate,103,.27,.5)
    for(const [k,r] of RATIOS.entries())ring(out,0,rate,(212+60*u)*r*rand(.98,1.02),.5-.04*k,.13)
    sizzle(out,0,rate,2100,.5,.13,.004)
    sizzle(out,0,rate,5200,.85,.055,.02)
    squash(out,1.7)
  }},
  // A heart, felt more than heard.
  beat:{takes:1,seconds:.3,strike(out,rate){
    let phase=0
    for(let i=0;i<out.length;i++){
      const t=i/rate
      phase+=TAU*(63+34*Math.exp(-t/.03))/rate
      out[i]=Math.min(1,t/.006)*Math.exp(-t/.07)*(Math.sin(phase)+.35*Math.sin(2*phase))
    }
  }}
}

export function drums(rate,seed=5){
  const kit={}
  for(const [name,{takes,seconds,strike}] of Object.entries(sticks)){
    reseed(seed+name.length*977+name.charCodeAt(0))
    kit[name]=Array.from({length:takes},(_,i)=>{
      const out=new Float32Array(Math.floor(seconds*rate))
      strike(out,rate,takes>1?i/(takes-1):.5)
      return trim(out,rate)
    })
  }
  return kit
}
