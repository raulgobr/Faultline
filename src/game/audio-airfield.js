import {TAU,limit,random} from './audio-space.js'
import {HI,MID,LOW,rand,ring,burst,hiss,hum,shock,wander,step,drive,finish} from './audio-paint.js'
import {utter} from './audio-people.js'

// What the large airport sounds like: fans, propellers, tyres that meet the
// runway, vehicles that beep while they back up, the voice in the terminal and
// the alarm after a crash. audio-airliners.js decides when and where.

// Turns of the painted fan and blades of the painted propeller that pass in one
// second, in hertz.
const FAN=43,BLADES=68
// The chime before somebody reads out a flight.
const CHIME=[659.3,523.3]
const VOWELS=['a','u','o','e','i','s','e','o']
export const airfield={
  // The tips of a large fan run faster than sound at full power. No two blades
  // are alike, so every turn sends the same row of uneven shocks: a buzz saw.
  fanbuzz:{seconds:3,rate:MID,paint(out,rate){
    const waver=wander(5,rate),swell=wander(9,rate)
    const teeth=Array.from({length:34},(_,i)=>{const n=i+3;return [n,rand(.2,1)*Math.exp(-(((n-17)/11)**2))]})
    teeth.push([24,.5],[48,.2])
    hum(out,0,out.length,rate,()=>FAN*(1+.004*waver(32)),()=>.2*(.8+.2*swell(32)),teeth)
    drive(out,1.2)
  }},
  // Engines that only idle, and the small turbine in the tail that gives the
  // parked plane its air and light. A whistle with a floor of warm wind.
  jetidle:{seconds:4,rate:MID,paint(out,rate){
    const waver=wander(4,rate),warm=wander(2,rate)
    hum(out,0,out.length,rate,()=>2050*(1+.003*waver(32)),()=>.2,[[1,1],[1.51,.42],[.5,.3],[2.02,.16]])
    hiss(out,0,out.length,rate,500,5200,.42,()=>.85+.12*warm(32))
    hiss(out,0,out.length,rate,60,240,.5,()=>.8+.2*warm(32))
  }},
  // Four broad blades and a turbine behind them.
  propeller:{seconds:2,rate:MID,exact:true,paint(out,rate){
    for(let i=0;i<2*BLADES;i++){
      const at=step(i/BLADES,rate),level=[1,.88,.96,.84][i%4]
      shock(out,at,rate,.0026,level)
      burst(out,at,rate,900,.0035,level*.4)
      ring(out,at,rate,BLADES*2,.011,level*.3)
    }
    for(let i=0;i<out.length;i++){
      const w=i/rate*TAU
      out[i]+=.05*Math.sin(w*1720)+.03*Math.sin(w*2580)+.05*rand(-1,1)
    }
    drive(out,1.2)
    const top=out.reduce((m,x)=>Math.max(m,Math.abs(x)),1e-6)
    for(let i=0;i<out.length;i++)out[i]*=.9/top
  }},
  // Rubber that stands still meets a runway at seventy metres a second. The left
  // leg first, then the right one, and smoke. Then the wheels roll.
  tyres:{count:3,seconds:1.5,rate:HI,paint(out,rate){
    for(const [t,level] of [[0,1],[rand(.11,.2),rand(.7,.95)]]){
      const n=step(rand(.16,.24),rate),grip=wander(52,rate),hz=rand(980,1250)
      hum(out,step(t,rate),n,rate,u=>hz*(1.12-.4*u)*(1+.05*grip(32)),u=>.34*level*limit(u/.05,0,1)*(1-u)**.7*(.7+.4*grip(32)),[[1,1],[1.48,.6],[2.13,.45],[3.2,.25]])
      hiss(out,step(t,rate),n,rate,1300,7200,.75*level,u=>limit(u/.04,0,1)*(1-u)**.8)
      burst(out,step(t,rate),rate,210,.045,.7*level)
    }
    const roll=wander(24,rate)
    hiss(out,step(.2,rate),step(1.3,rate),rate,70,520,.5,u=>limit(u/.15,0,1)*(1-u)*(.7+.3*roll(32)))
    drive(out,1.4)
    finish(out,rate)
  }},
  // Two soft tones out of the ceiling.
  dingdong:{count:1,seconds:2.4,rate:LOW,paint(out,rate){
    for(const [i,hz] of CHIME.entries()){
      const at=step(i*.62,rate)
      for(const [ratio,decay,level] of [[1,.52,1],[2.003,.32,.28],[3.01,.2,.14],[4.1,.08,.07]])ring(out,at,rate,hz*ratio,decay,level)
    }
    finish(out,rate,.95,.2)
  }},
  // Somebody reads out a flight, a gate and a request to hurry. The hall answers
  // so late and so often that nobody has ever understood a word of it.
  announce:{count:3,seconds:6,rate:MID,paint(out,rate){
    const base=rand(182,206),voice=new Float32Array(out.length)
    let t=.02
    for(let phrase=0;phrase<3&&t<4.6;phrase++){
      const n=Math.floor(rand(5,8.9))
      for(let k=0;k<n&&t<4.9;k++){
        const u=k/n,long=k===n-1?rand(.24,.32):rand(.11,.17),lift=1.16-.3*u+rand(-.05,.07),pick=()=>VOWELS[Math.floor(rand(0,7.99))]
        // A consonant opens most syllables.
        if(rand(0,1)<.6)hiss(voice,step(t,rate),step(.05,rate),rate,2300,7000,.2,x=>Math.sin(Math.PI*x))
        utter(voice,step(t+.03,rate),rate,{throat:1.16,length:long,effort:.36,rough:.04,level:.8,pitch:[[0,base*lift],[1,base*lift*(k===n-1?.82:rand(.96,1.03))]],
          mouth:[[0,'m'],[.25,pick()],[.8,pick()],[1,'s']],loud:[[0,.1],[.2,1],[.75,.8],[1,0]],breath:[[0,.3],[.3,.06],[1,.2]]})
        t+=long+rand(.01,.04)
      }
      t+=rand(.24,.42)
    }
    let low=0,dull=0
    for(let i=0;i<voice.length;i++){low+=(voice[i]-low)*.12;dull+=(voice[i]-low-dull)*.62;voice[i]=Math.tanh(dull*2)}
    for(const [late,part] of [[0,.8],[.071,.62],[.128,.5],[.21,.4],[.33,.27],[.47,.17],[.66,.1]]){
      const from=step(late,rate)
      for(let i=from;i<out.length;i++)out[i]+=voice[i-from]*part
    }
    finish(out,rate,.95,.08)
  }},
  // Whoever drives backwards on an apron says so.
  beeper:{seconds:1,rate:LOW,exact:true,paint(out,rate){
    const n=step(.5,rate)
    hum(out,0,n,rate,()=>1244,u=>limit(Math.min(u/.02,(1-u)/.02),0,1),[[1,.7],[2,.16],[3,.12]])
  }},
  // The crash alarm of the fire station: two horns that never agree.
  klaxon:{seconds:1.4,rate:MID,exact:true,paint(out,rate){
    for(const [k,hz] of [587.3,440].entries()){
      hum(out,step(k*.7,rate),step(.69,rate),rate,()=>hz,u=>.34*limit(Math.min(u/.02,(1-u)/.03),0,1),[[1,1],[2,.55],[3,.5],[4,.22],[5,.24],[7,.12]])
    }
    drive(out,1.3)
  }}
}

// How a type sounds beside the others: its share of the roar and its pitch.
const CRAFT={
  bizjet:{loud:.55,pitch:1.28},regional:{loud:.66,pitch:1,prop:true},narrow:{loud:.82,pitch:1.08},wide:{loud:1.06,pitch:.9},
  heavy:{loud:1.28,pitch:.8},freighter:{loud:1.16,pitch:.84},light:{loud:.34,pitch:1.2,prop:true},bomber:{loud:.8,pitch:.86,prop:true}
}
const NAMED=[[/bomb|tanker|amphib/i,'bomber'],[/turbo|prop|regional/i,'regional'],[/light|kite|glider|sport/i,'light'],[/biz|business/i,'bizjet'],
  [/freight|cargo/i,'freighter'],[/heavy|jumbo/i,'heavy'],[/wide/i,'wide']]
export function craftOf(plane){
  const known=CRAFT[plane?.type]
  if(known)return known
  const name=`${plane?.type??''} ${plane?.name??''} ${plane?.kind??''}`,found=NAMED.find(([word])=>word.test(name))
  return CRAFT[found?.[1]??'narrow']
}

const large=obj=>craftOf(obj).loud
const runway={deep:true,exposed:true,send:.35,radius:()=>10}
export const runways={
  touchdown:{...runway,gate:.3,sources:4,most:2,fade:.8,weight:1.6,loud:(size,obj)=>.95*large(obj),play(s){
    const big=large(s.obj)
    s.take('tyres',{level:1.1*big,rate:random(.95,1.08)/big**.25})
    s.take('thump',{level:.9*big,rate:.95/big**.4,deep:true})
    s.take('roll',{level:.4*big,rate:.9,deep:true,at:.12})
    s.take('chain',{level:.12,rate:1.3,at:.1})
  }},
  // The brakes let go. The engines themselves are in the trails below.
  takeoff:{...runway,gate:1,sources:4,most:2,fade:2.4,weight:1.3,loud:(size,obj)=>.7*large(obj),play(s){
    const big=large(s.obj)
    s.sweep('air',3100,2300,.2*big,.5,0,.01,.6,.12)
    s.take('roll',{level:.8*big,rate:.62,deep:true,at:.1})
    s.sweep('air',260,1250,.6*big,4.6,.2,2.6,.35,.6)
  }},
  // An engine swallows a rocket. Its blades fly, and what is left of it bangs,
  // slower and slower, while it runs down.
  planeHit:{...runway,family:'blast',gate:.3,sources:8,most:2,fade:1.6,weight:1.8,radius:()=>14,loud:(size,obj)=>1+.3*large(obj),play(s){
    const big=large(s.obj),{pitch}=craftOf(s.obj)
    s.take('crack',{level:1*big**.3,rate:.8})
    s.take('wreck',{level:.7*big,rate:1.1,at:.03})
    for(let i=0;i<4;i++)s.take('thump',{level:(.9-.17*i)*big,rate:1.3,deep:true,at:.34+.2*i*(1+.17*i)})
    s.sweep('sawtooth',1650*pitch,260*pitch,.05*big,3.4,.1,.05)
    s.sweep('air',2600*pitch,420,.42*big,3.2,.1,.08,1.1)
  }},
  // A wing is gone. It rolls over, and the engines that still run push it down.
  planeFall:{...runway,gate:1,sources:5,most:2,fade:1.2,weight:1.8,radius:()=>20,loud:(size,obj)=>1*large(obj),play(s){
    const big=large(s.obj),{pitch}=craftOf(s.obj)
    s.take('crumple',{level:.8*big,rate:.7})
    s.take('groan',{level:.6*big,rate:.75,at:.3})
    s.sweep('sawtooth',300*pitch,620*pitch,.07*big,4.6,.3,1.6)
    s.sweep('air',520,1900,.7*big,4.8,.2,2.2,.5)
    s.take('roll',{level:.6*big,rate:.8,deep:true,at:.1})
  }},
  // A bird hits a plane that flies at seventy metres a second.
  birdStrike:{exposed:true,gate:.15,sources:3,most:2,send:.25,loud:()=>.45,play(s){
    s.take('thump',{level:.4,rate:1.7})
    s.take('knock',{level:.3,rate:.9})
    s.take('flutter',{level:.3,rate:1.2,at:.06})
  }},
  // Cloth fills with air, and the feet leave the slope.
  gliderStart:{near:()=>true,gate:1,sources:3,most:1,send:.2,loud:()=>.4,play(s){
    s.take('flutter',{level:.3,rate:.6})
    s.sweep('air',380,1500,.28,1.5,.1,.5,.5,.3)
  }},
  // Hot engines under water, and the air that leaves the cabin.
  planeSunk:{...runway,gate:1,sources:4,most:2,fade:3,weight:1.5,radius:()=>20,loud:(size,obj)=>1*large(obj),play(s){
    const big=large(s.obj)
    s.take('deluge',{level:.9*big,rate:.72})
    s.take('thump',{level:1.3*big,rate:.5,deep:true})
    s.take('groan',{level:.5*big,rate:.55,at:1.1})
    s.sweep('air',3800,700,.24*big,5.5,.6,.5,.5)
  }},
  // Everybody has to leave the terminal. The belts stop, and somebody explains why.
  terminalAlarm:{gate:6,sources:5,most:1,fade:2,weight:1.4,send:1,radius:()=>30,loud:()=>.5,play(s){
    for(let k=0;k<3;k++)s.sweep('triangle',988,520,.11,.62,k*.72,.02,.68,.3)
    s.take('announce',{level:.36,rate:1.05,at:2.3})
  }},
  // Kerosene for some thousand kilometres and a hull of thin metal.
  planeCrash:{...runway,family:'blast',gate:.25,sources:11,most:2,fade:2.4,weight:2.8,send:.6,radius:()=>30,loud:(size,obj)=>1.6+.7*large(obj),play(s){
    const big=.75+.35*large(s.obj)
    s.take('thump',{level:2*big,rate:.48,deep:true})
    s.take('crumple',{level:1.4*big,rate:.5})
    s.take('girder',{level:.9*big,rate:.62,at:.05})
    if(s.distance<600)s.take('crack',{level:1.7*big,rate:.66,at:.04})
    s.take('inferno',{level:2.1*big,rate:.86,at:.12})
    s.take('fireball',{level:1.2*big,rate:.6,at:.1})
    s.take('roll',{level:1.1*big,rate:.55,deep:true,at:.15})
    s.take('wreck',{level:1*big,rate:.84,at:.35})
    if(s.distance<400)s.take('scrap',{level:.9*big,rate:.8,at:1.1})
    s.take('roll',{level:.8*big,rate:.75,deep:true,at:1.5})
  }},
  // Two tones and a voice. The airport asks for it now and then, see below.
  flightCall:{gate:9,sources:2,most:1,fade:4,weight:1.1,send:1.1,loud:()=>.3,play(s){
    s.take('dingdong',{level:.24})
    s.take('announce',{level:.25,rate:random(.97,1.04),at:1.45})
  }}
}
