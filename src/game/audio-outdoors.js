import {TAU,limit} from './audio-space.js'
import {MID,LOW,rand,ring,burst,hiss,wander,step,drive} from './audio-paint.js'

// Leaves, needles, water and grasshoppers. audio-country.js decides how much of
// each there is.

export const outdoors={
  // Thousands of dry edges that touch for an instant.
  leafage:{seconds:7,rate:MID,paint(out,rate){
    const gust=wander(.9,rate),shiver=wander(11,rate),span=out.length/rate
    hiss(out,0,out.length,rate,2100,8200,.5,()=>.55+.3*gust(32)+.18*shiver(32))
    hiss(out,0,out.length,rate,500,1900,.22,()=>.6+.4*gust(32))
    for(let i=0;i<900;i++)burst(out,step(rand(0,span),rate),rate,rand(2600,7800),rand(.0008,.004),rand(.05,.5)**1.6)
  }},
  // Needles are too thin to touch. Each one hums, and together they sigh like a
  // distant sea.
  sough:{seconds:8,rate:LOW,paint(out,rate){
    const gust=wander(.55,rate),slow=wander(.21,rate)
    hiss(out,0,out.length,rate,340,1500,.8,()=>.6+.34*gust(32)+.2*slow(32))
    hiss(out,0,out.length,rate,1500,4200,.36,()=>.55+.45*gust(32))
    hiss(out,0,out.length,rate,70,300,.4,()=>.6+.4*slow(32))
  }},
  // Water that falls over stones holds a thousand small bells of air.
  brooklet:{seconds:6,rate:MID,paint(out,rate){
    const span=out.length/rate,run=wander(7,rate)
    for(let i=0;i<1500;i++){
      const hz=420*2**rand(0,2.5),at=step(rand(0,span),rate)
      ring(out,at,rate,hz,rand(.004,.02),rand(.06,.6)**1.7)
    }
    hiss(out,0,out.length,rate,900,5200,.2,()=>.7+.35*run(32))
    hiss(out,0,out.length,rate,160,600,.22,()=>.75+.3*run(32))
    drive(out,1.2)
  }},
  // Water that falls from a height: no bells any more, only weight.
  cascade:{seconds:5,rate:MID,paint(out,rate){
    const beat=wander(8,rate),surge=wander(1.7,rate)
    hiss(out,0,out.length,rate,40,260,1,()=>.75+.3*surge(32))
    hiss(out,0,out.length,rate,260,1700,.6,()=>.75+.25*beat(32))
    hiss(out,0,out.length,rate,1700,8200,.4,()=>.8+.2*beat(32))
    drive(out,1.1)
  }},
  // Grasshoppers in the sun. Each file is drawn for a second or two.
  meadow:{seconds:6,rate:MID,paint(out,rate){
    const span=out.length/rate
    for(let i=0;i<9;i++){
      const hz=rand(5200,8600),pace=rand(19,31),level=rand(.1,1)**1.6
      for(let t=rand(0,1.5);t<span;t+=rand(1.6,3.4)){
        const long=rand(.5,1.5),phase=rand(0,TAU)
        hiss(out,step(t,rate),step(long,rate),rate,hz*.8,hz*1.15,level,u=>limit(u*6,0,1)*limit((1-u)*8,0,1)*(.5+.5*Math.sin(phase+TAU*pace*long*u))**2)
      }
    }
  }}
}
