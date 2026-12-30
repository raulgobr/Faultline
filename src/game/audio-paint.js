import {TAU} from './audio-space.js'

// Brushes for the recordings that the game synthesises when it loads. They
// draw into a plain array of samples and know nothing about the mixer. The
// recordings themselves are in audio-textures.js and in the files it lists.
// Dull recordings use a lower sample rate, which costs a fraction of the time.
export const HI=44100,MID=22050,LOW=11025

let state=1
export const reseed=seed=>{state=(seed|0)||1}
export const white=()=>{state^=state<<13;state^=state>>>17;state^=state<<5;return state*4.656612873e-10}
export const rand=(lo,hi)=>lo+(hi-lo)*(white()*.5+.5)
export const pole=(hz,rate)=>1-Math.exp(-TAU*Math.min(hz,rate*.45)/rate)

// Damped partial by recurrence, with no trigonometry inside the loop.
export function ring(out,at,rate,hz,decay,level){
  const w=TAU*hz/rate
  if(w>2.8)return
  const r=Math.exp(-1/(decay*rate)),a=2*r*Math.cos(w),b=-r*r
  const end=Math.min(out.length,at+Math.ceil(decay*rate*6.5))
  let before=0,now=level*r*Math.sin(w)
  for(let i=at+1;i<end;i++){
    out[i]+=now
    const next=a*now+b*before
    before=now;now=next
  }
}
// Noise through two poles. Level is independent of the bandwidth.
export function burst(out,at,rate,hz,decay,level){
  const k=pole(hz,rate),fall=Math.exp(-1/(decay*rate)),end=Math.min(out.length,at+Math.ceil(decay*rate*6.5))
  let a=0,b=0,amp=level*1.9/Math.sqrt(k/(2-k))
  for(let i=at;i<end;i++){
    a+=(white()-a)*k;b+=(a-b)*k
    out[i]+=b*amp
    amp*=fall
  }
}
// Noise between two frequencies. `shape` gives the level at a share of the way.
// It is asked every 32 samples, which is often enough for breath and for air.
// The browser has to learn each loop anew before it runs fast. So one loop
// here serves many recordings, and the same goes for hum().
const GRAIN=32
export function hiss(out,from,n,rate,lo,hi,level,shape){
  const k=pole(hi,rate),low=pole(lo,rate),end=Math.min(n,out.length-from)
  let a=0,b=0,amp=level*shape(0)
  for(let at=0;at<end;at+=GRAIN){
    const last=Math.min(end,at+GRAIN),rise=(level*shape(Math.min(1,(at+GRAIN)/n))-amp)/GRAIN
    for(let i=at;i<last;i++){
      a+=(white()-a)*k;b+=(a-b)*low
      out[from+i]+=(a-b)*amp
      amp+=rise
    }
  }
}
// A tone. Pitch and level follow two shapes, `partials` lists [ratio, level].
export function hum(out,from,n,rate,hz,level,partials){
  const end=Math.min(n,out.length-from)
  let phase=0,f=hz(0),amp=level(0)
  for(let at=0;at<end;at+=GRAIN){
    const last=Math.min(end,at+GRAIN),u=Math.min(1,(at+GRAIN)/n),bend=(hz(u)-f)/GRAIN,rise=(level(u)-amp)/GRAIN
    for(let i=at;i<last;i++){
      phase+=TAU*f/rate
      let y=0
      for(let p=0;p<partials.length;p++)y+=partials[p][1]*Math.sin(partials[p][0]*phase)
      out[from+i]+=y*amp
      f+=bend;amp+=rise
    }
  }
}
// Friedlander wave. A shock front jumps to full pressure at once, falls
// through zero and leaves a longer, shallow suction phase behind it.
export function shock(out,at,rate,positive,level){
  const n=positive*rate,end=Math.min(out.length,at+Math.ceil(n*7))
  for(let i=at;i<end;i++){const x=(i-at)/n;out[i]+=level*(1-x)*Math.exp(-x)}
}
// Slow random movement between -1 and 1 for turbulence and creaks.
export function wander(hz,rate){
  let from=white(),to=white(),phase=0
  return samples=>{
    phase+=samples*hz/rate
    while(phase>=1){phase-=1;from=to;to=white()}
    return from+(to-from)*(phase*phase*(3-2*phase))
  }
}
// A chunk of masonry. A pebble ticks, a boulder thuds.
export function stone(out,at,rate,size,level){
  const hz=rand(1,1.55)*(2050-1790*Math.sqrt(size)),decay=.0035+.026*size
  burst(out,at,rate,hz*3,.0011+.006*size,level*.55)
  for(const [ratio,share] of [[1,1],[1.71,.62],[2.63,.4],[3.94,.2]]){
    ring(out,at,rate,hz*ratio*rand(.95,1.05),decay/Math.sqrt(ratio),level*share*rand(.35,.75))
  }
}
export function drive(out,amount){
  for(let i=0;i<out.length;i++)out[i]=Math.tanh(out[i]*amount)
}
// Remove what speakers cannot play, close the tail and set the peak.
export function finish(out,rate,peak=.95,fade=.14){
  const k=pole(26,rate),tail=Math.floor(out.length*fade)
  let slow=0,top=1e-6
  for(let i=0;i<out.length;i++){
    slow+=(out[i]-slow)*k
    const left=out.length-1-i
    out[i]=(out[i]-slow)*(left<tail?left/tail:1)
    top=Math.max(top,Math.abs(out[i]))
  }
  for(let i=0;i<out.length;i++)out[i]*=peak/top
}
// Blend the overhang back over the start, so a loop has no seam to click. Two
// stretches of noise add up like powers. The strokes of an engine fall on top
// of each other instead, and add up like lengths.
export function endless(out,rate,paint,turns=false,peak=.9){
  const lap=Math.floor(rate*.35),long=new Float32Array(out.length+lap)
  paint(long,rate)
  let top=1e-6
  for(let i=0;i<out.length;i++){
    const x=i/lap
    out[i]=x>=1?long[i]:turns?long[i]*x+long[out.length+i]*(1-x):long[i]*Math.sqrt(x)+long[out.length+i]*Math.sqrt(1-x)
    top=Math.max(top,Math.abs(out[i]))
  }
  for(let i=0;i<out.length;i++)out[i]*=peak/top
}
