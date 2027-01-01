import {finite,limit,random} from './audio-space.js'
import {LOW,MID,burst,drive,finish,hiss,hum,ring,step,wander} from './audio-paint.js'

// What calls a village in the mountains together: the bell of the chapel and the long
// wooden horn of the rescue. See areas/highmoor-life.js.

// Partials of a cast bell: share of the strike note, seconds, level. The third is a
// minor one, which makes a bell sad. Each rings twice, a little apart, because no bell
// is quite round, and so it beats.
const BRONZE=[[.5,2.1,.5],[1,1.35,.85],[1.19,1.05,.7],[1.5,.6,.34],[2,.85,.8],[2.52,.36,.25],[2.67,.34,.22],[3.01,.3,.3],[4.1,.2,.2],[5.4,.11,.12],[6.8,.07,.08]]
const STRIKE=587
// The horn knows only the overtones of its pipe. Four, six, eight.
const PIPE=46.2,CALL=[[4,.02,.95],[6,.9,.95],[8,1.78,2.6]]
export const village={
  churchbell:{count:2,seconds:6.4,rate:MID,paint(out,rate){
    const at=step(.004,rate)
    for(const [share,decay,level] of BRONZE)for(const s of [-1,1])ring(out,at,rate,STRIKE*share*(1+s*.0011),decay,level*.5)
    // The clapper itself.
    burst(out,at,rate,3800,.004,.9)
    burst(out,at,rate,900,.012,.4)
    drive(out,.8)
    finish(out,rate,.95,.2)
  }},
  alphorn:{count:1,seconds:4.9,rate:LOW,paint(out,rate){
    const breath=wander(5,rate)
    for(const [over,from,long] of CALL){
      const hz=PIPE*over,edge=u=>limit(Math.min(u*long/.09,(1-u)*long/.3),0,1)
      // Every note is found from below.
      hum(out,step(from,rate),step(long,rate),rate,u=>hz*(1-.03*Math.exp(-u*long*22))*(1+.003*breath(32)),u=>.5*edge(u)*(.9+.1*breath(32)),
        [[1,1],[2,.62],[3,.5],[4,.27],[5,.16],[6,.1],[7,.05]])
      hiss(out,step(from,rate),step(long,rate),rate,300,1500,.05,edge)
    }
    drive(out,1.1)
    finish(out,rate,.95,.1)
  }}
}
const far={exposed:true,send:.8,fade:2.4,radius:()=>46}
export const calls={
  // `size` 1 is a full blow, a splinter only makes it hum.
  churchBell:{...far,gate:.08,sources:1,most:6,weight:1.3,loud:size=>.9*limit(finite(size,1),.3,1.2),play(s){
    const k=limit(finite(s.size,1),.3,1.2)
    s.take('churchbell',{level:.9*k,rate:random(.998,1.002)})
  }},
  alphorn:{...far,gate:5,sources:1,most:1,weight:1.6,loud:()=>1,play(s){s.take('alphorn',{level:.95})}}
}
