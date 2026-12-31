import {limit} from './audio-space.js'

// The bare workings behind the instruments of the score: oscillators, a filter
// and the resonances of a throat. They run once per sample, so they know only
// numbers and plain arrays. Whatever moves, moves once per grain.
export const GRAIN=32
const SIZE=2048,LOWEST=55,OCTAVES=9
export const hertz=pitch=>440*2**((pitch-69)/12)

// One period of a wave for each octave, with no overtone above hearing.
export function waves(rate,overtone){
  return Array.from({length:OCTAVES},(_,octave)=>{
    const table=new Float32Array(SIZE+1),most=Math.min(400,Math.floor(rate*.45/(LOWEST*2**(octave+1))))
    for(let n=1;n<=most;n++){
      const level=overtone(n)
      if(level)for(let i=0;i<=SIZE;i++)table[i]+=level*Math.sin(2*Math.PI*(n*i%SIZE)/SIZE)
    }
    return table
  })
}
export const waveOf=(set,hz)=>set[limit(Math.floor(Math.log2(hz/LOWEST)),0,OCTAVES-1)]

// Adds one oscillator to `out`. `bend` holds a pitch factor for every grain.
export function oscillate(out,n,table,step,phase,level,bend){
  let x=(phase-Math.floor(phase))*SIZE
  for(let at=0,g=0;at<n;at+=GRAIN,g++){
    const move=step*SIZE*(bend?bend[g]:1),end=Math.min(n,at+GRAIN)
    for(let i=at;i<end;i++){
      const k=x|0
      out[i]+=(table[k]+(table[k+1]-table[k])*(x-k))*level
      x+=move
      if(x>=SIZE)x-=SIZE
    }
  }
}
// Growl, two low-passes with one cutoff, and the level.
export function sculpt(out,n,rate,env,cut,q,grit){
  let a=0,b=0,c=0,d=0,amp=env[0]
  const k=1/q
  for(let at=0,g=0;at<n;at+=GRAIN,g++){
    const w=Math.tan(Math.PI*Math.min(cut[g],rate*.42)/rate),h=1/(1+w*(w+k)),h2=1/(1+w*(w+1.6))
    const rise=(env[g+1]-amp)/GRAIN,end=Math.min(n,at+GRAIN)
    for(let i=at;i<end;i++){
      let v=out[i]
      if(grit>0){
        v*=grit
        v=v>3?1:v<-3?-1:v*(27+v*v)/(27+9*v*v)
      }
      const u=h*(a+w*(v-b)),y=b+w*u
      a=2*u-a;b=2*y-b
      const s=h2*(c+w*(y-d)),z=d+w*s
      c=2*s-c;d=2*z-d
      out[i]=z*amp
      amp+=rise
    }
  }
}
// One resonance, added to `out`.
export function throat(from,out,n,rate,hz,width,level){
  const w=Math.tan(Math.PI*hz/rate),k=width/hz,h=1/(1+w*(w+k)),share=k*level
  let a=0,b=0
  for(let i=0;i<n;i++){
    const u=h*(a+w*(from[i]-b)),y=b+w*u
    a=2*u-a;b=2*y-b
    out[i]+=u*share
  }
}
