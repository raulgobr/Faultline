import {limit,random} from './audio-space.js'
import {HI,MID,rand,ring,burst,hiss,shock,stone,strike,slide,step,wander,drive,finish} from './audio-paint.js'

// Structures made of steel: girders that groan and part, tanks that tear open,
// demolition charges on a column, and what a fire does to the floors above it.
// Fields of a recipe are explained in audio-destruction.js.

// The tones of a beam that hangs free lie at these ratios. That is why steel
// clangs and does not ring like a bell.
const BEAM=[1,2.76,5.4,8.93,13.34,18.64,24.8]

export const steel={
  // A girder of some tonnes parts at its joint. The bolts go first, then the
  // whole length of it sounds, and the loose end beats against its plate.
  girder:{count:3,seconds:2.7,rate:MID,paint(out,rate){
    const base=rand(56,82)
    shock(out,0,rate,rand(.002,.0034),1.3)
    burst(out,0,rate,6800,.006,1)
    burst(out,0,rate,1500,.028,.85)
    BEAM.forEach((ratio,i)=>{
      const hz=base*ratio*rand(.98,1.02),decay=.5/(1+i*.6),level=rand(.6,1)/(1+i*.32)
      ring(out,0,rate,hz,decay,level)
      // Two flanges are never quite alike, so the tone beats.
      ring(out,0,rate,hz*rand(1.008,1.02),decay*.8,level*.55)
    })
    for(let i=0;i<5;i++){
      const at=step(rand(.004,.12),rate)
      burst(out,at,rate,rand(5200,9000),.0016,rand(.2,.6))
      ring(out,at,rate,rand(1900,4200),rand(.01,.04),rand(.1,.25))
    }
    for(let at=.07,gap=rand(.06,.085),level=.62;at<1.7&&level>.03;at+=gap*rand(.85,1.15),gap*=.93,level*=rand(.72,.86)){
      const i=step(at,rate)
      strike(out,i,rate,[base*5.4,base*8.93,base*13.3,base*24],.035,level*.55)
      burst(out,i,rate,4200,.002,level*.6)
      ring(out,i,rate,base*1.6,.05,level*.6)
    }
    drive(out,1.7)
    finish(out,rate)
  }},
  // A cutting charge. Its explosive is thin and detonates in a tenth of a
  // millisecond, so it cracks where a rocket booms. Copper and slag spit
  // against the walls, and the column answers.
  cutter:{count:3,seconds:.75,rate:HI,paint(out,rate){
    shock(out,0,rate,rand(.0003,.00044),1.8)
    burst(out,0,rate,15000,rand(.0017,.0025),1.5)
    burst(out,0,rate,5200,.0095,1.15)
    burst(out,0,rate,1500,.032,.95)
    slide(out,0,rate,250,rand(66,78),.02,.065,.95)
    for(let i=0,at=.003;i<10;i++,at+=rand(.004,.015)){
      const j=step(at,rate),left=Math.exp(-at*21)
      shock(out,j,rate,rand(.0004,.001),rand(.25,.75)*left)
      burst(out,j,rate,rand(2500,9000),.005,.45*left)
    }
    strike(out,0,rate,[410,760,1190,1810,2650,3900],.075,.4)
    for(let i=0;i<30;i++){
      const t=.02-.1*Math.log(rand(.02,1))
      ring(out,step(t,rate),rate,rand(2600,7800),rand(.003,.013),rand(.04,.22)*Math.exp(-t*4))
    }
    drive(out,2.3)
    finish(out,rate)
  }},
  // The seam of a tank unzips. It tears faster and faster, the plate opens like
  // a tin, and what was inside rushes out through the gap.
  seam:{count:2,seconds:3,rate:MID,paint(out,rate){
    let at=0
    for(let gap=.052;at<.78;at+=gap*rand(.6,1.3),gap=Math.max(.0085,gap*.955)){
      const i=step(at,rate),level=.3+.7*at,base=rand(150,420)*(1.25-.5*at)
      burst(out,i,rate,rand(2600,7600),rand(.0016,.005),level*.8)
      strike(out,i,rate,[base,base*1.52,base*2.3,base*3.6,base*5.7],rand(.012,.04),level*.5)
      shock(out,i,rate,rand(.0008,.002),level*.5)
    }
    const open=step(at,rate)
    shock(out,open,rate,.007,1.2)
    burst(out,open,rate,640,.11,1)
    strike(out,open,rate,[47,78,126,199,317,506,811],.24,1.1)
    const surge=wander(5,rate)
    hiss(out,open,out.length-open,rate,70,900,1.5,u=>Math.min(1,u/.05)*(1-u)**1.8*(1+.3*surge(32)))
    hiss(out,open,out.length-open,rate,900,5200,.5,u=>Math.min(1,u/.09)*(1-u)**2.4)
    drive(out,1.6)
    finish(out,rate)
  }},
  // Floors that have burnt through drop into the storey below: joists snap, the
  // boards and the screed follow, and it all lands on the next one.
  cavein:{count:2,seconds:3.2,rate:MID,paint(out,rate){
    for(let i=0,at=0;i<9;i++,at+=rand(.05,.16)){
      const j=step(at,rate),level=.4+.06*i
      burst(out,j,rate,rand(1700,3600),.005,level*.8)
      ring(out,j,rate,rand(190,420),.02,level*.6)
      ring(out,j,rate,rand(520,900),.01,level*.4)
    }
    for(const [at,level] of [[.62,.7],[.95,1],[1.42,.75]]){
      const j=step(at+rand(-.05,.05),rate)
      shock(out,j,rate,rand(.006,.009),level)
      burst(out,j,rate,420,.12,level*.9)
      burst(out,j,rate,1500,.03,level*.5)
      for(const hz of [41,59,88])ring(out,j,rate,hz*rand(.92,1.08),.13,level*.5)
      for(let n=0;n<26;n++)stone(out,j+step(-.16*Math.log(rand(.01,1)),rate),rate,rand(.03,1)**1.7,level*rand(.08,.34))
    }
    // Embers and plaster trickle after it.
    hiss(out,step(.6,rate),step(2.5,rate),rate,1400,6000,.16,u=>Math.min(1,u/.2)*(1-u)**1.5)
    drive(out,1.6)
    finish(out,rate)
  }}
}

// Sizes come from the simulation in metres or as a plain 1.
const span=(size,middle=6)=>limit((size/middle)**.4,.62,1.5)
// What a pipe or a vessel holds blows off when it breaks: pitch at first and at
// last, and seconds. See `burst` in steelwork.js.
const LEAK={steam:[6200,1700,2.6],gas:[3600,1100,1.9],water:[1700,520,1.5]}
const world={gate:.09,fade:.6,deep:true,exposed:true,send:.5}
export const steelwork={
  // Magnets clamp to the column, the safety pin comes out, and it answers.
  chargeSet:{gate:.12,sources:5,most:2,fade:.15,weight:2,send:.2,near:()=>true,loud:()=>.35,play(s){
    s.take('knock',{level:.34,rate:1.7})
    s.take('hatch',{level:.2,rate:1.75})
    s.sweep('air',5200,2400,.12,.05,.05)
    s.sweep('sine',1568,1568,.07,.07,.2,.004,0,.045)
    s.sweep('sine',2093,2093,.08,.1,.29,.004,0,.07)
  }},
  chargeBeep:{gate:.045,sources:2,most:4,fade:.06,weight:2,send:.25,loud:()=>.28,play(s){
    s.sweep('sine',2489,2489,.15,.075,0,.004,0,.045)
    s.sweep('triangle',4978,4978,.03,.06,0,.004,0,.035)
  }},
  // They go off in a row, so each one is its own crack and none hides the next.
  chargeBlow:{...world,gate:.035,sources:6,most:6,fade:.55,weight:1.8,radius:()=>2,loud:()=>1.25,play(s){
    s.take('cutter',{level:1.5,rate:random(.92,1.06)})
    s.take('crack',{level:.5,rate:1.4})
    s.take('thump',{level:.95,rate:1.28,deep:true})
    s.take('roll',{level:.2+.32*s.built,rate:1.2,deep:true,at:.05})
    if(s.distance<170)s.take('girder',{level:.3,rate:1.35,at:.012})
    if(s.distance<110)s.take('debris',{level:.3,rate:1.1,at:random(.08,.2)})
  }},
  // Long members complain deeper and longer than the columns of a tower.
  steelGroan:{...world,family:'creak',gate:.5,sources:3,fade:1.6,loud:size=>.32*span(size),play(s){
    const big=span(s.size)
    s.take('groan',{level:.5*big,rate:.78/big})
    if(big>.9)s.take('groan',{level:.3*big,rate:.5/big,at:random(.2,.7)})
    if(Math.random()<.4)s.take('girder',{level:.12*big,rate:1.5/big,at:random(.4,1.4)})
  }},
  steelBreak:{...world,gate:.07,sources:6,most:5,fade:.7,weight:1.3,loud:size=>.75*span(size),play(s){
    const big=span(s.size)
    s.take('girder',{level:.85*big,rate:limit(1.12/big,.6,1.5)})
    s.take('crumple',{level:.4*big,rate:.72/big,at:.02})
    s.take('thump',{level:.55*big,rate:1.2/big,deep:true})
    if(big>.95)s.take('roll',{level:.22*big,rate:1,deep:true,at:.05})
    if(s.distance<90)s.take('groan',{level:.24*big,rate:1.05/big,at:random(.05,.3)})
    const leak=LEAK[s.obj?.burst]
    if(leak&&s.distance<170)s.sweep('air',leak[0],leak[1],.62*big,leak[2],.03,.03,.45)
  }},
  // Boards and beams: a dry crack, splinters, no ring of metal.
  timberBreak:{...world,gate:.05,sources:5,most:5,fade:.5,weight:1.2,loud:size=>.75*span(size),play(s){
    const big=span(s.size)
    s.take('knock',{level:.6*big,rate:random(.8,1)/big})
    s.sweep('crackle',3900,900,.6*big,.2)
    s.sweep('triangle',223,66,.3*big,.12)
    s.sweep('air',1560,395,.35*big,.16)
    s.take('debris',{level:.34*big,rate:1.35,at:random(.03,.1)})
    s.take('thump',{level:.3*big,rate:1.5/big,deep:true,at:.02})
  }},
  // Rails are thinner and longer than girders. They twang.
  trackBreak:{...world,gate:.12,sources:6,most:3,fade:.8,weight:1.6,loud:()=>1,play(s){
    s.take('girder',{level:1,rate:random(1,1.1)})
    s.take('girder',{level:.5,rate:1.7,at:random(.05,.11)})
    s.take('thump',{level:.6,rate:1.05,deep:true})
    s.sweep('triangle',1480,196,.12,.6,.004)
    s.sweep('sine',620,212,.1,1.1,.01,.004)
    s.take('groan',{level:.35,rate:.8,at:.2})
  }},
  tankRupture:{...world,gate:.2,sources:5,most:3,fade:1.4,weight:1.6,radius:size=>limit(size*.4,2,14),loud:size=>1.1*span(size,10),play(s){
    const big=span(s.size,10)
    s.take('seam',{level:1.1*big,rate:.95/big})
    s.take('slab',{level:.5*big,rate:.62/big,at:.35})
    s.take('thump',{level:.9*big,rate:.75/big,deep:true,at:.6})
    s.take('groan',{level:.35*big,rate:.6})
    s.take('roll',{level:(.25+.25*s.built)*big,rate:.8,deep:true,at:.7})
  }},
  // Something begins to burn: the air is drawn in, then it catches.
  ignite:{gate:.7,sources:2,most:2,fade:.4,send:.2,loud:size=>.2*limit(size/3,.5,1.6),play(s){
    const big=limit(s.size/3,.5,1.6)
    s.sweep('air',260,900,.24*big,.75,0,.22)
    s.take('fireball',{level:.2*big,rate:1.25,at:.16})
  }},
  // A whole storey catches at once and blows its windows out.
  blazeRoar:{...world,gate:.9,sources:5,most:2,fade:1.5,weight:1.2,radius:size=>limit(size,4,16),loud:size=>.8*span(size,10),play(s){
    const big=span(s.size,10)
    s.take('inferno',{level:.8*big,rate:random(.92,1.05)})
    s.take('fireball',{level:.45*big,rate:.75,at:.05})
    s.take('thump',{level:.45*big,rate:.9,deep:true})
    s.take('shards',{level:.3*big,rate:.9,at:.03})
    s.sweep('crackle',1500,900,.4*big,2.4,.2,.2,.4)
  }},
  floorCave:{...world,gate:.28,sources:5,most:3,fade:1,weight:1.4,radius:size=>limit(size*.6,3,14),loud:size=>.85*span(size,12),play(s){
    const big=span(s.size,12)
    s.take('cavein',{level:1*big,rate:random(.86,.98)/big})
    s.take('rupture',{level:.4*big,rate:.8})
    s.take('thump',{level:.8*big,rate:.85/big,deep:true,at:.5})
    s.take('roll',{level:.35*big,rate:.85,deep:true,at:.6})
    s.sweep('crackle',2200,1300,.3*big,2,.5,.1,.5)
  }}
}
