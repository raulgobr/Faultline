import {limit,random} from './audio-space.js'
import {MID,LOW,rand,burst,hiss,hum,shock,slide,wander,rolling,howl,step,drive,finish} from './audio-paint.js'
import {utter} from './audio-people.js'

// The end of the nuclear power station: sirens on masts, a calm voice that
// counts, and the largest bang of the game with the wind behind it.
// audio-blast.js knows when each of them comes.

// Up, hold and down of a siren that never ends, 0 to 1 at a time in seconds.
const turn=(t,up,hold,down)=>{
  const x=t%(up+hold+down)
  return x<up?1-(1-x/up)**2:x<up+hold?1:(1-(x-up-hold)/down)**1.5
}
const ROTOR=[[1,1],[2,.52],[3,.34],[4,.17],[5,.12],[7,.06]]
export const meltdown={
  // Rotors on masts. Two rows of ports chop the air a minor third apart.
  wail:{seconds:9,rate:LOW,paint(out,rate){
    const long=out.length/rate,speed=u=>turn(u*long,2.7,2,4.3)
    for(const [ratio,part] of [[1,.5],[1.2,.42]]){
      hum(out,0,out.length,rate,u=>(232+238*speed(u))*ratio,u=>part*(.24+.76*speed(u)**1.4),ROTOR)
    }
    hiss(out,0,out.length,rate,300,1500,.1,u=>speed(u)**2)
    drive(out,.8)
  }},
  // The same masts when there is no time left.
  urgent:{seconds:3.6,rate:LOW,paint(out,rate){
    const long=out.length/rate,speed=u=>turn(u*long,.42,.2,.58)
    for(const [ratio,part] of [[1,.5],[1.2,.4]]){
      hum(out,0,out.length,rate,u=>(410+250*speed(u))*ratio,u=>part*(.5+.5*speed(u)),ROTOR)
    }
    drive(out,.95)
  }},
  // A woman who has read this text many times and is not afraid. Nobody can
  // tell the words, but everybody knows that they are numbers.
  tell:{count:3,seconds:1.3,rate:MID,paint(out,rate){
    const hz=rand(196,208),vowels=['o','e','a','i','u'],one=vowels[Math.floor(rand(0,4.99))],two=vowels[Math.floor(rand(0,4.99))]
    const voice=new Float32Array(out.length)
    utter(voice,step(.01,rate),rate,{throat:1.15,length:.6,effort:.22,rough:.03,level:.9,pitch:[[0,hz*1.05],[.3,hz*1.1],[1,hz*.86]],
      mouth:[[0,'m'],[.18,one],[.55,two],[1,'m']],loud:[[0,0],[.1,1],[.7,.8],[1,0]],breath:[[0,.1],[.5,.07],[1,.2]]})
    hum(voice,0,step(.72,rate),rate,()=>hz*2.99,u=>.05*Math.sin(Math.PI*u),[[1,1]])
    // Horn loudspeakers have no bass, and the next mast is a little late.
    let low=0
    for(let i=0;i<voice.length;i++){low+=(voice[i]-low)*.1;voice[i]=Math.tanh((voice[i]-low)*2.4)}
    for(const [late,part] of [[0,1],[.16,.4],[.33,.22],[.52,.1]]){
      const from=step(late,rate)
      for(let i=from;i<out.length;i++)out[i]+=voice[i-from]*part
    }
    finish(out,rate)
  }},
  // The front. Pressure jumps at once, tears the air, and comes back from the
  // ground, from every house and from the hills.
  shockfront:{count:1,seconds:5,rate:MID,paint(out,rate){
    shock(out,0,rate,.0032,2.2)
    shock(out,step(.004,rate),rate,.011,1.6)
    burst(out,0,rate,10500,.02,1.7)
    burst(out,0,rate,4200,.07,1.4)
    burst(out,0,rate,1100,.24,1.3)
    burst(out,0,rate,300,.5,1.2)
    for(let i=0,at=.018;i<34&&at<3.8;i++,at+=rand(.02,.07)*(1+i*.12)){
      const j=step(at,rate),level=rand(.3,1)*Math.exp(-at*.85)
      shock(out,j,rate,rand(.003,.014),level)
      burst(out,j,rate,rand(1100,5200)*Math.exp(-at*.55),rand(.03,.12),level*.8)
      burst(out,j,rate,240,rand(.1,.3),level*.8)
    }
    const arrivals=Array.from({length:9},(_,i)=>({at:.05+i*rand(.2,.42),rise:rand(.02,.1),fall:rand(.3,.8),level:rand(.5,1)*Math.exp(-i*.16)}))
    rolling(out,rate,arrivals,t=>100+640*Math.exp(-t/.8),.7)
    finish(out,rate,2.4)
    drive(out,1)
    finish(out,rate)
  }},
  // What makes it the largest bang of all is how long it lasts: a push of low
  // air, a second one, and thunder that rolls around the bay.
  twinboom:{count:1,seconds:15,rate:LOW,paint(out,rate){
    for(const [t,level] of [[0,1],[1.6,.9]]){
      const at=step(t,rate)
      shock(out,at,rate,.03,1.5*level)
      slide(out,at,rate,120,31,.14,.95,1.1*level)
      burst(out,at,rate,170,.55,1.2*level)
      burst(out,at,rate,64,1.5,1.3*level)
    }
    const arrivals=[]
    for(let at=.3;at<11;at+=rand(.28,.85))arrivals.push({at,rise:rand(.08,.4),fall:rand(.5,1.5),level:rand(.4,1)*Math.exp(-at/5)})
    rolling(out,rate,arrivals,t=>56+190*Math.exp(-t/2.6),.85)
    finish(out,rate,2.3,.3)
    drive(out,1)
    finish(out,rate,.95,.3)
  }},
  // Air that is pushed out of the way, with all that was lying in the streets.
  outrush:{seconds:6,rate:MID,paint(out,rate){
    const gust=wander(2.1,rate),flap=wander(19,rate),bend=wander(1.1,rate),span=out.length/rate
    hiss(out,0,out.length,rate,36,240,1.7,()=>.7+.3*gust(32))
    hiss(out,0,out.length,rate,240,2700,.8,()=>.62+.3*flap(32))
    howl(out,rate,n=>390*(1+.36*bend(n)),()=>.42,.1)
    for(let i=0;i<420;i++)burst(out,step(rand(0,span),rate),rate,rand(2400,8200),rand(.0008,.003),rand(.05,1)**3*.55)
    drive(out,1.3)
  }}
}

const mast={deep:true,exposed:true,send:.8,radius:()=>500}
export const fallout={
  // Contactors drop, three blares in the control room, and the first mast starts.
  reactorAlarm:{...mast,gate:2,sources:6,most:1,fade:3,weight:3,loud:()=>.9,play(s){
    s.take('hatch',{level:.35,rate:.72})
    for(let k=0;k<3;k++)s.sweep('sawtooth',247,247,.13,.44,.12+k*.6,.01,.68,.32)
    s.take('warden',{level:.5,rate:1.04,at:.5})
  }},
  reactorCritical:{...mast,gate:2,sources:8,most:1,fade:3,weight:3,loud:()=>1,play(s){
    for(let k=0;k<4;k++){
      s.sweep('sawtooth',k%2?294:392,k%2?294:392,.15,.34,k*.36,.01,.68,.24)
    }
    s.take('groan',{level:.7,rate:.42,at:.3})
    s.take('thump',{level:.8,rate:.5,deep:true,at:.2})
    s.take('roll',{level:.6,rate:.55,deep:true,at:.3})
  }},
  // `size` is the number, in seconds. The last five come a step higher.
  reactorCount:{at:'ear',gate:.3,sources:2,most:2,fade:.5,weight:2.4,send:.5,loud:()=>.34,play(s){
    s.take('tell',{level:.3,rate:s.size<=5?1.12:1})
  }},
  // At the moment of the flash there is nothing to hear but what electricity
  // does to every loudspeaker. Its light is here long before its sound.
  reactorBlast:{at:'ear',gate:2,sources:3,most:1,fade:.2,weight:4,send:0,loud:()=>.3,play(s){
    s.sweep('air',9000,2600,.2,.12)
    s.sweep('triangle',2900,48,.09,.55,.02)
    s.sweep('crackle',5200,3000,.25,.2)
  }},
  // The front is here. It passes the whole world by: nothing else is this near.
  reactorShock:{prompt:true,near:()=>true,exposed:true,deep:true,gate:4,sources:10,most:1,fade:4.5,weight:5,send:.5,radius:()=>1100,loud:()=>3.4,play(s){
    const far=limit((s.distance-500)/2400,0,1),hard=1-far
    s.take('shockfront',{level:3.6*hard+.5,rate:1.02-.3*far})
    s.take('crack',{level:3*hard**2,rate:.62})
    s.take('twinboom',{level:4.4-1.2*far,rate:1-.08*far,deep:true})
    s.take('thump',{level:3*hard+.6,rate:.36,deep:true})
    s.take('thump',{level:2.4*hard+.5,rate:.32,deep:true,at:1.6})
    s.take('roll',{level:2*hard+.7,rate:.42,deep:true,at:.2})
    s.take('roll',{level:1.8,rate:.36,deep:true,at:2.4})
    if(s.distance<1500)s.take('shards',{level:.8*hard,rate:.7,at:.05})
    if(s.distance<900)s.take('debris',{level:1.1*hard,rate:.6,at:.9})
    // Ears that have heard this ring for a while.
    if(s.distance<1400)s.sweep('sine',3520,3480,.02*hard,8,.5,.8,.68,2.5)
  }},
  // It runs through a street: panes, doors and roofs, one row after the other.
  reactorFront:{gate:.9,sources:4,most:2,fade:.9,weight:1.2,deep:true,exposed:true,send:.4,radius:()=>40,loud:()=>.8,play(s){
    s.sweep('air',420,1500,.7,1.4,0,.5,.4)
    s.take('shards',{level:.4,rate:.78,at:.4})
    s.take('thump',{level:.8,rate:.6,deep:true,at:.38})
    s.take('debris',{level:.4,rate:.85,at:.6})
  }},
  // The counter on the belt of whoever stays near the pit. `size` is the dose from 0 to
  // 1. Chance says when its clicks fall within the next quarter of a second.
  reactorDose:{at:'ear',gate:.2,sources:7,most:2,fade:.04,weight:1.2,send:0,loud:()=>.16,play(s){
    for(let left=.5+6.5*s.size**1.6;left>random(0,1);left--)
      s.sweep('air',4700,2300,random(.1,.2),.008,random(0,.25),.0005,1.6)
  }}
}
