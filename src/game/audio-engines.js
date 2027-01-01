import {TAU,limit,random} from './audio-space.js'
import {MID,rand,ring,burst,hiss,hum,shock,wander,drive,finish} from './audio-paint.js'

// Everything with a motor and what belongs to it: exhausts, tracks, water at
// the bow, the siren of an ambulance, hatches and doors. Which vehicle sounds,
// and how fast it turns, is decided in audio-drive.js.

// Revolutions a minute at which the two engines are painted. A loop holds a
// whole number of working cycles, so its speed can follow the crankshaft.
export const PAINTED={diesel:900,petrol:3000}
// Four strokes take two turns of the shaft, in samples at the given rate.
const cycle=(rpm,rate)=>rate*120/rpm
const step=(t,rate)=>Math.floor(t*rate)
const PURE=[[1,1]]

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
    hiss(out,0,out.length,rate,150,620,.55,()=>1)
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
    const strokes=4*out.length/turn
    hiss(out,0,out.length,rate,420,1500,.34,u=>1+.5*Math.sin(TAU*strokes*u))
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
      const long=rand(.05,.16),hz=rand(1150,2100),bend=rand(-.12,.2),flutter=rand(26,41)*long
      hum(out,step(rand(0,span),rate),step(long,rate),rate,u=>hz*(1+bend*u)*(1+.03*Math.sin(TAU*flutter*u)),
        u=>Math.sin(Math.PI*Math.min(1,u))**.6,[[1,.1],[2.01,.05]])
    }
    drive(out,1.3)
  }},
  // Water that a hull pushes aside: it hisses, folds over and swallows air.
  // A bubble rings higher while it shrinks.
  wash:{seconds:3.2,rate:MID,late:true,paint(out,rate){
    const surge=wander(1.1,rate),curl=wander(5,rate),span=out.length/rate
    hiss(out,0,out.length,rate,330,1900,.85,()=>.55+.3*surge(32)+.2*curl(32))
    hiss(out,0,out.length,rate,20,260,1,()=>.65+.1*surge(8))
    for(let i=0;i<110;i++){
      const hz=rand(0,1)**2*1500+320,decay=8/hz+.004,level=rand(.03,.17)
      hum(out,step(rand(0,span-.06),rate),step(decay*4,rate),rate,u=>hz*(1+.28*u),u=>level*Math.exp(-4*u),PURE)
    }
  }},
  // Two notes a fourth apart, the first of them twice, then a whoop. Neither
  // the wail of the police nor that of a fire engine has steps in it.
  hilo:{seconds:2.2,rate:MID,exact:true,late:true,paint(out,rate){
    const HIGH=772,DEEP=579,notes=[[HIGH,0,.5],[DEEP,.5,1],[HIGH,1,1.5],[DEEP,1.5,2.2]]
    // A horn loudspeaker driven hard adds odd overtones.
    for(const [hz,from,to] of notes){
      const long=to-from,whoop=to===2.2?.95:0
      hum(out,step(from,rate),step(long,rate),rate,u=>hz*(1+whoop*Math.sin(Math.PI*limit((u-.12)/.88,0,1))**1.4),
        u=>limit(Math.min(u*long/.009,(1-u)*long/.012),0,1),[[1,.55],[2,.1],[3,.2],[5,.09]])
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
    const grip=wander(60,rate)
    hiss(out,step(.08,rate),step(.27,rate),rate,700,1700,.5,u=>Math.sin(Math.PI*u)*(.6+.4*grip(32)))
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
const STEEL={tank:true,apc:true},LARGE={truck:true,engine:true,tanker:true,coach:true,bus:true,tractor:true,combine:true,groomer:true}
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
const lengthOf=obj=>obj?.s?.x??30
// The horn of a launch is a toy beside that of a freighter.
const blare=obj=>limit((lengthOf(obj)/85)**.5,.25,1.1)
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
  shipHorn:{gate:.8,sources:5,most:2,fade:1.6,weight:1.6,deep:true,exposed:true,send:.7,radius:()=>10,loud:(size,obj)=>.9*blare(obj),play(s){
    const long=lengthOf(s.obj),hz=limit(118*(42/Math.max(12,long))**.55,68,300),length=random(1.9,2.3),loud=.42*blare(s.obj)
    for(const [ratio,level] of [[1,.3],[1.007,.24],[1.5,.13]])s.sweep('sawtooth',hz*ratio*.985,hz*ratio,loud*level,length,0,.13,0,length-.45)
    s.sweep('sine',hz*.99,hz,loud*.4,length,0,.1,0,length-.4)
    s.sweep('air',hz*7,hz*6,loud*.05,length,0,.1,.8,length-.5)
  }},
  // The air of the brakes escapes when a heavy truck has stopped.
  airBrake:{gate:.6,sources:3,most:2,fade:.2,send:.3,loud:()=>.3,play(s){
    s.sweep('air',3100,2300,.3,.34,0,.006,.6,.12)
    s.sweep('air',6400,5200,.16,.42,.004,.006,.7,.1)
    s.sweep('air',3800,2900,.13,.17,random(.46,.6),.005,.7,.05)
  }},
  // The ramp of a landing craft on its way up or down: the chain runs over the
  // drum. audio-drive.js asks for it while the ramp moves.
  rampChain:{gate:.9,sources:2,most:2,fade:.5,deep:true,send:.35,loud:()=>.5,play(s){
    s.take('chain',{level:.42,rate:random(.95,1.05)})
  }},
  // The plate is down: steel on concrete, and the last links rattle after it.
  rampDown:{gate:.5,sources:4,most:2,fade:.7,weight:1.4,deep:true,send:.6,loud:()=>1,play(s){
    s.take('slab',{level:.8,rate:random(.94,1.04)})
    s.take('thump',{level:.48,rate:1.05,deep:true})
    s.take('debris',{level:.14,rate:1.1,at:.05})
    s.take('chain',{level:.2,rate:1.2,at:.1})
  }},
  // A folding stretcher on rough ground: a tube frame, straps and small wheels.
  stretcher:{gate:.2,sources:2,most:2,fade:.25,send:.2,loud:()=>.24,play(s){
    s.take('trolley',{level:.36,rate:random(.93,1.08)})
  }}
}
machinery.trolley={count:2,seconds:.85,rate:MID,late:true,paint(out,rate){
  const frame=rand(1500,1900)
  for(let i=0,t=0;t<.7;i++,t+=rand(.016,.085)){
    const at=step(t,rate),level=rand(.2,1)**1.6
    for(const ratio of [1,1.83,2.77])ring(out,at,rate,frame*ratio*rand(.82,1.2),rand(.003,.012),level*rand(.06,.2))
    burst(out,at,rate,rand(2600,6800),.0018,level*.55)
    burst(out,at,rate,rand(700,1500),.006,level*.4)
    if(i%3===0)burst(out,at,rate,420,.014,level*.6)
  }
  // Small hard wheels.
  const jolt=wander(22,rate)
  hiss(out,0,out.length,rate,260,900,.5,u=>(.6+.4*jolt(32))*Math.sin(Math.PI*u))
  finish(out,rate)
}}
