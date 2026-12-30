import {TAU,limit,random} from './audio-space.js'
import {MID,rand,white,pole,ring,burst,shock,wander,drive,finish} from './audio-paint.js'

// Everything with a motor and what belongs to it: exhausts, tracks, water at
// the bow, the siren of an ambulance, hatches and doors. Which vehicle sounds,
// and how fast it turns, is decided in audio-drive.js.

// Revolutions a minute at which the two engines are painted. A loop holds a
// whole number of working cycles, so its speed can follow the crankshaft.
export const PAINTED={diesel:900,petrol:3000}
// Four strokes take two turns of the shaft, in samples at the given rate.
const cycle=(rpm,rate)=>rate*120/rpm
const step=(t,rate)=>Math.floor(t*rate)

export const motors={
  // Six large cylinders. Every one of them is a little different, and that
  // difference, not the noise, makes an engine lope. The fuel ignites with a
  // knock before the exhaust opens.
  diesel:{seconds:2.4,rate:MID,turns:true,late:true,paint(out,rate){
    const turn=cycle(PAINTED.diesel,rate),pull=Array.from({length:6},()=>rand(.72,1.1)),knock=Array.from({length:6},()=>rand(.4,1))
    for(let i=0,n=out.length/turn*6;i<n;i++){
      const at=Math.floor(i*turn/6+rand(-.012,.012)*turn/6),k=i%6,level=pull[k]*rand(.9,1.08)
      if(at<0)continue
      shock(out,at,rate,rand(.0042,.005),level)
      ring(out,at,rate,rand(104,118),.011,level*.5)
      const early=Math.max(0,at-Math.floor(turn*.018)),hard=knock[k]*rand(.6,1.2)
      ring(out,early,rate,rand(1050,1500),.0026,hard*.42)
      ring(out,early,rate,rand(2300,3300),.0014,hard*.32)
      burst(out,early,rate,2100,.0022,hard*.3)
      // Valves and injectors tick in between.
      burst(out,at+Math.floor(turn*rand(.05,.11)),rate,5200,.0008,.12)
    }
    const k=pole(620,rate),low=pole(150,rate)
    let a=0,b=0
    for(let i=0;i<out.length;i++){a+=(white()-a)*k;b+=(a-b)*low;out[i]+=(a-b)*.55}
    drive(out,1.25)
  }},
  // Four small cylinders at a brisk pace, through a silencer.
  petrol:{seconds:2,rate:MID,turns:true,late:true,paint(out,rate){
    const turn=cycle(PAINTED.petrol,rate),pull=Array.from({length:4},()=>rand(.62,1.12))
    for(let i=0,n=out.length/turn*4;i<n;i++){
      const at=Math.floor(i*turn/4+rand(-.035,.035)*turn/4),level=pull[i%4]*rand(.84,1.12)
      if(at<0)continue
      shock(out,at,rate,rand(.0016,.0019),level)
      ring(out,at,rate,rand(196,238),.005,level*.44)
      ring(out,at,rate,rand(480,690),.0028,level*.4)
      burst(out,at,rate,2600,.0016,level*.26)
    }
    // The intake breathes with every stroke.
    const k=pole(1500,rate),low=pole(420,rate)
    let a=0,b=0
    for(let i=0;i<out.length;i++){
      a+=(white()-a)*k;b+=(a-b)*low
      out[i]+=(a-b)*.34*(1+.5*Math.sin(TAU*4*i/turn))
    }
    drive(out,1.1)
  }},
  // Steel links run over the sprocket and slap the road, a little unevenly.
  // Now and then a dry pin squeals. Painted for six metres a second.
  tracks:{seconds:3,rate:MID,late:true,paint(out,rate){
    const span=out.length/rate
    for(const side of [0,1])for(let t=side*.011;t<span;t+=.0262*rand(.88,1.12)){
      const at=step(t,rate),level=rand(.3,1)**1.4,base=rand(620,1180)
      burst(out,at,rate,rand(2600,5600),rand(.0012,.003),level*.6)
      for(const ratio of [1,1.58,2.35,3.6])ring(out,at,rate,base*ratio*rand(.94,1.06),rand(.004,.013),level*rand(.12,.36))
      ring(out,at,rate,rand(92,165),.014,level*.5)
    }
    for(let i=0;i<9;i++){
      const from=step(rand(0,span),rate),n=step(rand(.05,.16),rate),hz=rand(1150,2100),bend=rand(-.12,.2),flutter=rand(26,41)
      let phase=0
      for(let j=0;j<n&&from+j<out.length;j++){
        const u=j/n
        phase+=TAU*hz*(1+bend*u)*(1+.03*Math.sin(TAU*flutter*j/rate))/rate
        out[from+j]+=Math.sin(Math.PI*u)**.6*(.1*Math.sin(phase)+.05*Math.sin(phase*2.01))
      }
    }
    drive(out,1.3)
  }},
  // Water that a hull pushes aside: it hisses, folds over and swallows air.
  // A bubble rings higher while it shrinks.
  wash:{seconds:4,rate:MID,late:true,paint(out,rate){
    const surge=wander(1.1,rate),curl=wander(5,rate),k=pole(1900,rate),low=pole(330,rate),deep=pole(260,rate)
    let a=0,b=0,c=0,amp=1
    for(let i=0;i<out.length;i++){
      if(i%32===0)amp=.55+.3*surge(32)+.2*curl(32)
      const x=white()
      a+=(x-a)*k;b+=(a-b)*low;c+=(x-c)*deep
      out[i]=(a-b)*amp*.85+c*(.5+.25*amp)
    }
    for(let i=0;i<150;i++){
      const at=step(rand(0,out.length/rate-.06),rate),hz=rand(0,1)**2*1500+320,decay=8/hz+.004,n=step(decay*4,rate),level=rand(.03,.17)
      let phase=0
      for(let j=0;j<n;j++){
        phase+=TAU*hz*(1+.28*j/n)/rate
        out[at+j]+=level*Math.exp(-j/(decay*rate))*Math.sin(phase)
      }
    }
  }},
  // Two notes a fourth apart, the first of them twice, then a whoop. Neither
  // the wail of the police nor that of a fire engine has steps in it.
  hilo:{seconds:2.2,rate:MID,exact:true,late:true,paint(out,rate){
    const HIGH=772,DEEP=579,notes=[[HIGH,0,.5],[DEEP,.5,1],[HIGH,1,1.5],[DEEP,1.5,2.2]]
    let phase=0
    for(let i=0;i<out.length;i++){
      const t=i/rate,[hz,from,to]=notes.find(n=>t<n[2])??notes[3],u=(t-from)/(to-from)
      const whoop=to===2.2?1+.95*Math.sin(Math.PI*limit((u-.12)/.88,0,1))**1.4:1
      const gate=Math.min(1,(t-from)/.009,(to-t)/.012)
      phase+=TAU*hz*whoop/rate
      // A horn loudspeaker driven hard adds odd overtones.
      out[i]=gate*(.55*Math.sin(phase)+.1*Math.sin(2*phase)+.2*Math.sin(3*phase)+.09*Math.sin(5*phase))
    }
  }}
}

export const machinery={
  // The chain of a ramp runs off its drum link by link, slowly at first.
  chain:{count:2,seconds:1.7,rate:MID,late:true,paint(out,rate){
    for(let t=0,gap=.07;t<1.52;t+=gap*rand(.8,1.2),gap=Math.max(.031,gap*.955)){
      const at=step(t,rate),level=rand(.35,1)*Math.min(1,.4+t),base=rand(1500,2500)
      burst(out,at,rate,rand(5000,9000),.0014,level*.5)
      for(const ratio of [1,1.41,2.18,2.9])ring(out,at,rate,base*ratio*rand(.95,1.05),rand(.006,.02),level*rand(.12,.3))
      ring(out,at,rate,rand(230,430),.009,level*.2)
      burst(out,at+step(.009,rate),rate,3300,.002,level*.2)
    }
    drive(out,1.4)
    finish(out,rate,.95,.05)
  }},
  // Six tonnes of steel plate fall flat on stone, and bounce once.
  slab:{count:2,seconds:1.4,rate:MID,late:true,paint(out,rate){
    const hit=(t,level)=>{
      const at=step(t,rate)
      shock(out,at,rate,rand(.0055,.007),level*.8)
      burst(out,at,rate,3200,.012,level*.5)
      burst(out,at,rate,640,.075,level*.75)
      burst(out,at,rate,1500,.035,level*.4)
      for(const [hz,decay,part] of [[46,.13,.8],[71,.15,.72],[113,.16,.6],[169,.17,.5],[262,.15,.42],[395,.13,.36],[610,.11,.28],[940,.08,.2],[1480,.055,.14],[2300,.04,.09]]){
        ring(out,at,rate,hz*rand(.93,1.07),decay*rand(.8,1.2),level*part)
      }
    }
    hit(0,1)
    hit(rand(.15,.2),.36)
    for(let i=0;i<16;i++)burst(out,step(rand(.02,.5),rate),rate,rand(1500,5000),rand(.001,.004),rand(.05,.2))
    drive(out,1.9)
    finish(out,rate)
  }},
  // A steel hatch: the handle, the hinge, the lid on its rubber, the latch.
  hatch:{count:2,seconds:1.05,rate:MID,paint(out,rate){
    const clank=(t,base,decay,level,body)=>{
      const at=step(t,rate)
      burst(out,at,rate,5200,.0025,level*.5)
      for(const ratio of [1,1.51,2.14,2.96,4.1])ring(out,at,rate,base*ratio*rand(.95,1.05),decay*rand(.6,1.2)/Math.sqrt(ratio),level*rand(.2,.42))
      if(body){ring(out,at,rate,body,.045,level*.9);burst(out,at,rate,420,.03,level*.6)}
    }
    clank(0,1300,.018,.32)
    // The hinge grates.
    const from=step(.08,rate),n=step(.27,rate),k=pole(1700,rate),low=pole(700,rate),grip=wander(60,rate)
    let a=0,b=0
    for(let i=0;i<n;i++){a+=(white()-a)*k;b+=(a-b)*low;out[from+i]+=(a-b)*.5*Math.sin(Math.PI*i/n)*(.6+.4*grip(1))}
    clank(.43,370,.085,1,rand(84,98))
    clank(rand(.6,.66),1650,.022,.4)
    drive(out,1.5)
    finish(out,rate)
  }},
  // A car door pulled shut: latch, rubber seal, a panel that drums briefly.
  door:{count:2,seconds:.62,rate:MID,paint(out,rate){
    burst(out,0,rate,4200,.0016,.34)
    ring(out,0,rate,1900,.004,.2)
    burst(out,step(.03,rate),rate,2600,.0014,.2)
    const shut=step(rand(.24,.28),rate)
    burst(out,shut,rate,900,.022,.7)
    burst(out,shut,rate,5200,.0022,.3)
    for(const [hz,decay,level] of [[74,.045,1],[118,.035,.6],[196,.022,.35],[415,.012,.2]])ring(out,shut,rate,hz*rand(.94,1.06),decay,level)
    for(const late of [.006,.017]){burst(out,shut+step(late,rate),rate,6400,.0012,.26);ring(out,shut+step(late,rate),rate,rand(2300,3100),.005,.16)}
    drive(out,1.4)
    finish(out,rate)
  }}
}

// How a vehicle is entered. `obj` is the vehicle.
const STEEL={tank:true,apc:true},LARGE={truck:true,engine:true,tanker:true,coach:true,bus:true}
const doorway=(s,late)=>{
  const {kind}=s.obj||{}
  // Thrown clear: no time for the handle.
  if(late&&s.size>1)return s.sweep('air',420,1500,.4,.5,0,.09)
  if(STEEL[kind])s.take('hatch',{level:.62,rate:random(.95,1.04)})
  else if(kind==='boat'||kind==='ship'||kind==='landing'){
    // Two steps on a deck of planks and steel.
    s.take('stepStone',{level:.4,rate:.68})
    s.take('stepStone',{level:.5,rate:.6,at:random(.3,.36)})
    s.sweep('sine',96,58,.12,.2,.01)
  }else s.take('door',{level:.6,rate:(LARGE[kind]?.76:1)*(late?1.04:1)*random(.96,1.04)})
}
const near={at:'ear',gate:.2,sources:4,most:2,fade:.3,weight:2,send:.25,loud:()=>.4}
export const engineroom={
  board:{...near,play(s){
    doorway(s,false)
    const {kind}=s.obj||{}
    if(STEEL[kind]||kind==='boat'||kind==='ship'||!kind)return
    // The starter turns the engine over until it catches.
    s.sweep('motor',310,520,.12,.62,.5,.05,.7)
    s.sweep('crackle',900,1700,.2,.55,.52,.05)
  }},
  alight:{...near,play(s){doorway(s,true)}},
  // A ship says where it is with one long note, a smaller boat with a higher
  // one. The pipes stand a little apart in pitch and beat slowly.
  shipHorn:{gate:.8,sources:5,most:2,fade:1.6,weight:1.6,deep:true,exposed:true,send:.7,radius:()=>10,loud:()=>1,play(s){
    const long=s.obj?.s?.x??30,hz=limit(118*(42/Math.max(12,long))**.55,68,300),length=random(1.9,2.3)
    for(const [ratio,level] of [[1,.3],[1.007,.24],[1.5,.13]])s.sweep('sawtooth',hz*ratio*.985,hz*ratio,level,length,0,.13,0,length-.45)
    s.sweep('sine',hz*.99,hz,.4,length,0,.1,0,length-.4)
    s.sweep('air',hz*7,hz*6,.05,length,0,.1,.8,length-.5)
  }},
  // The air of the brakes escapes when a heavy truck has stopped.
  airBrake:{gate:.6,sources:3,most:2,fade:.2,send:.3,loud:()=>.3,play(s){
    s.sweep('air',3100,2300,.3,.34,0,.006,.6,.12)
    s.sweep('air',6400,5200,.16,.42,.004,.006,.7,.1)
    s.sweep('air',3800,2900,.13,.17,random(.46,.6),.005,.7,.05)
  }},
  // The craft lowers its ramp: the brake of the winch lets go and the chain
  // runs. The plate lands when the simulation says so, see audio-drive.js.
  rampDown:{gate:.5,sources:3,most:2,fade:.8,weight:1.2,deep:true,send:.4,loud:()=>.75,play(s){
    s.sweep('air',2600,1500,.2,.3,0,.01)
    s.take('chain',{level:.6,rate:random(.95,1.05),at:.05})
  }},
  rampLand:{gate:.4,sources:3,most:2,fade:.7,weight:1.4,deep:true,send:.6,loud:()=>1,play(s){
    s.take('slab',{level:1.1,rate:random(.94,1.04)})
    s.take('thump',{level:.7,rate:1.05,deep:true})
    s.take('debris',{level:.14,rate:1.1,at:.05})
  }},
  // A folding stretcher on rough ground: a tube frame, straps and small wheels.
  stretcher:{gate:.2,sources:2,most:2,fade:.25,send:.2,loud:()=>.24,play(s){
    s.take('trolley',{level:.36,rate:random(.93,1.08)})
  }}
}
machinery.trolley={count:3,seconds:.85,rate:MID,late:true,paint(out,rate){
  const frame=rand(1500,1900)
  for(let i=0,t=0;t<.7;i++,t+=rand(.016,.085)){
    const at=step(t,rate),level=rand(.2,1)**1.6
    for(const ratio of [1,1.83,2.77,3.9])ring(out,at,rate,frame*ratio*rand(.96,1.04),rand(.004,.022),level*rand(.08,.3))
    burst(out,at,rate,rand(2600,6800),.0014,level*.4)
    if(i%3===0)burst(out,at,rate,520,.012,level*.5)
  }
  // Small hard wheels.
  const k=pole(900,rate),low=pole(260,rate),jolt=wander(22,rate)
  let a=0,b=0
  for(let i=0;i<out.length;i++){
    a+=(white()-a)*k;b+=(a-b)*low
    out[i]+=(a-b)*.5*(.6+.4*jolt(1))*Math.sin(Math.PI*Math.min(1,i/out.length))
  }
  finish(out,rate)
}}
