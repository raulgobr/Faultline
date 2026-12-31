import {TAU,limit,finite,random,afar} from './audio-space.js'
import {WATER} from './world.js'
import {MID,LOW,rand,ring,burst,hiss,hum,shock,stone,strike,slide,wander,step,drive,finish} from './audio-paint.js'

// Goliath, the walking machine of the seventh star. Every sound of it is low,
// slow and heavy, and says from afar where it is and what it is about to do.

const LEG=[1,2.76,5.4,8.93,13.3]
// Strokes a second of its engine.
const STROKES=7.5
export const giant={
  // Its horn. Two notes a fourth apart from pipes as thick as a man, so rough
  // that the single beats can be heard.
  bellow:{count:2,seconds:6,rate:LOW,paint(out,rate){
    const rough=wander(26,rate),sway=wander(2.2,rate),climb=u=>limit((u-.42)/.07,0,1)
    const loud=u=>limit(u/.045,0,1)*limit((1-u)/.2,0,1)*(1-.42*Math.exp(-(((u-.445)/.02)**2)))
    // The overtones around three hundred hertz carry it across the city.
    const partials=Array.from({length:18},(_,i)=>[i+1,(.35+1.1*Math.exp(-(((i-6)/4.2)**2)))/(1+i*.05)])
    for(const [base,part] of [[45.5,1],[46.1,.8],[68.6,.42]]){
      hum(out,0,out.length,rate,u=>base*(1+.335*climb(u))*(1-.05*Math.exp(-u*40))*(1+.006*sway(32)),
        u=>.16*part*loud(u)*(.8+.34*rough(32)),partials)
    }
    hiss(out,0,out.length,rate,220,2400,.32,u=>loud(u)*(.6+.4*rough(32)))
    drive(out,2.2)
    finish(out,rate,.95,.08)
  }},
  // A foot of some hundred tonnes comes down: the street gives, the leg rings
  // up to the hip, and the dampers let their oil through.
  stomp:{count:3,seconds:2.4,rate:MID,paint(out,rate){
    shock(out,0,rate,rand(.015,.019),1.5)
    burst(out,0,rate,3600,.013,.7)
    burst(out,0,rate,520,.075,1)
    burst(out,0,rate,120,.24,1.2)
    for(const hz of [31,44,63,92])ring(out,0,rate,hz*rand(.94,1.06),rand(.14,.26),.6)
    const base=rand(66,84)
    strike(out,step(.018,rate),rate,LEG.map(r=>base*r),.42,.55)
    strike(out,step(rand(.09,.13),rate),rate,LEG.map(r=>base*1.31*r),.2,.3)
    for(let i=0;i<50;i++){
      const t=.02-.17*Math.log(rand(.012,1)),size=rand(.02,1)**1.8
      stone(out,step(t,rate),rate,size,rand(.08,.4)*Math.exp(-t/.5))
    }
    hiss(out,step(.26,rate),step(1.15,rate),rate,420,2900,.3,u=>limit(u/.08,0,1)*(1-u)**1.5)
    const clank=step(rand(1.28,1.42),rate)
    strike(out,clank,rate,[210,520,980,1700],.05,.24)
    burst(out,clank,rate,2600,.004,.24)
    drive(out,1.9)
    finish(out,rate)
  }},
  // Its cannon charges: a tone that climbs out of the engine, in beats that run
  // together. When it stops there is no more time.
  charging:{count:1,seconds:3,rate:MID,paint(out,rate){
    const hz=u=>82*18**(u**1.25),spit=wander(40,rate)
    let beat=0
    const pulse=n=>{beat+=n;return .62+.38*Math.cos(TAU*beat)}
    hum(out,0,out.length,rate,hz,u=>(.18+.8*u)*pulse((4+34*u*u)*32/rate)*limit((1-u)/.012,0,1),[[1,.6],[2,.34],[3,.22],[5,.12]])
    hum(out,0,out.length,rate,u=>hz(u)*1.012,u=>(.1+.4*u)*limit((1-u)/.012,0,1),[[1,.5],[4,.14]])
    hiss(out,0,out.length,rate,900,6500,.3,u=>u*u*(.6+.5*spit(32))*limit((1-u)/.012,0,1))
    for(let i=0;i<70;i++){
      const u=rand(0,1)**.5
      burst(out,step(u*2.95,rate),rate,rand(4000,9500),.0016,u*rand(.1,.6))
    }
    drive(out,1.5)
    finish(out,rate,.95,.005)
  }},
  // The shot. The air closes behind it with a crack, and the discharge dies away
  // in the hull.
  lance:{count:2,seconds:3.2,rate:MID,paint(out,rate){
    shock(out,0,rate,.0042,1.9)
    burst(out,0,rate,9800,.011,1.4)
    burst(out,0,rate,2600,.06,1.2)
    slide(out,0,rate,460,43,.1,.36,1.4)
    const flap=wander(44,rate),swell=wander(6,rate)
    hiss(out,0,out.length,rate,500,7200,.8,u=>Math.exp(-u*11)*(1+.5*flap(32)))
    hiss(out,0,out.length,rate,40,420,1.3,u=>Math.exp(-u*4.6)*(1+.3*swell(32)))
    for(let n=0,t=.05;t<1.5;n++,t=.05+n/60){
      const level=.55*Math.exp(-t*2.6)
      burst(out,step(t,rate),rate,rand(3000,8000),.0018,level)
      ring(out,step(t,rate),rate,181,.007,level*.6)
    }
    drive(out,2.1)
    finish(out,rate)
  }},
  // Oil under pressure through long pipes, while a limb moves.
  servo:{seconds:3,rate:MID,paint(out,rate){
    const load=wander(2.4,rate),purr=wander(34,rate)
    hum(out,0,out.length,rate,()=>286*(1+.03*load(32)),()=>.5*(.7+.25*purr(32)),[[1,1],[2,.5],[3,.42],[4.02,.2],[6.03,.14]])
    hiss(out,0,out.length,rate,900,4200,.3,()=>.7+.3*load(32))
    hiss(out,0,out.length,rate,60,300,.5,()=>1)
  }},
  // The engine: great cylinders, a turn that takes its time, and the hum of
  // what they drive.
  reactor:{seconds:4,rate:LOW,turns:true,paint(out,rate){
    const n=Math.ceil(out.length/rate*STROKES),pull=[1,.78,.92,.7,.86]
    for(let i=0;i<n;i++){
      const at=step(i/STROKES,rate),level=pull[i%5]
      if(at>=out.length)break
      shock(out,at,rate,.0105,level)
      ring(out,at,rate,rand(50,54),.05,level*.7)
      burst(out,at,rate,420,.02,level*.35)
      ring(out,at+step(.03,rate),rate,164,.02,level*.3)
    }
    hiss(out,0,out.length,rate,55,260,.42,()=>1)
    drive(out,1.4)
  }}
}

const huge={deep:true,exposed:true,send:.45}
// The reactor winds down while the joints give way one after the other.
function kneel(s){
  s.sweep('sawtooth',118,34,.2,2.2,0,.02,.68,.3)
  s.take('groan',{level:1,rate:.42})
  s.take('girder',{level:1,rate:.72,at:.3})
  s.take('stomp',{level:1.5,rate:.8,at:.85})
  s.take('thump',{level:1.2,rate:.55,deep:true,at:.85})
  s.take('groan',{level:.9,rate:.5,at:1.2})
}
function strikeGround(s){
  s.take('stomp',{level:1.9,rate:.62})
  s.take('girder',{level:1.4,rate:.52,at:.02})
  s.take('slam',{level:1.6,rate:.5,at:.05})
  s.take('thump',{level:2,rate:.42,deep:true,at:.02})
  s.take('roll',{level:1.4,rate:.5,deep:true,at:.1})
  s.take('debris',{level:.7,rate:.7,at:.4})
  s.take('scrap',{level:.8,rate:.72,at:.5})
}
function burstOpen(s){
  s.take('crack',{level:1.6,rate:.6})
  s.take('fireball',{level:1.4,rate:.55,at:.01})
  s.take('inferno',{level:1.3,rate:.72,at:.04})
  s.take('thump',{level:2,rate:.4,deep:true})
  s.take('roll',{level:1.5,rate:.48,deep:true,at:.1})
  s.take('girder',{level:.9,rate:.6,at:.15})
  s.take('debris',{level:.9,rate:.8,at:.6})
  s.take('scrap',{level:.9,rate:.68,at:1.1})
}
// Its feet weigh 1, in water less, and more when it stamps.
const weight=size=>limit(size**.35,.75,1.35)
const blow=size=>limit(Math.sqrt(size/300),.12,1.6)
export const titan={
  bossArrive:{...huge,gate:3,sources:3,most:1,fade:4,weight:3.2,send:.8,radius:()=>420,loud:()=>1.6,play(s){
    s.take('bellow',{level:1.1,rate:random(.98,1.02)})
    s.take('roll',{level:.55,rate:.55,deep:true})
    s.take('groan',{level:.25,rate:.42,at:.4})
  }},
  // Near, a step is a crash. From some streets away it is a push of low air and
  // panes that answer it.
  // In the harbour, where the step has a size of .6, it wades.
  bossStep:{...huge,gate:.2,sources:5,most:3,fade:.8,weight:1.8,radius:()=>9,loud:size=>1.35*weight(size),play(s){
    const big=weight(s.size)
    s.take('stomp',{level:1.4*big,rate:random(.92,1.04)/big**.3})
    s.take('thump',{level:1.4*big,rate:.56,deep:true})
    s.take('roll',{level:(.25+.25*s.built)*big,rate:.62,deep:true,at:.05})
    if(s.size<.8)s.sweep('air',1900,380,.6,1.3,.03,.03,.4)
    else if(s.distance<240)s.sweep('rattle',1700,1300,.4*big,.7,.04,.02,.3)
  }},
  // `size` is what the hit has cost it. Bullets only ring on its plates, shells
  // make the whole hull boom. One that goes into an open radiator, where it is
  // weak, cracks the hot metal and lets the steam out.
  bossHit:{...huge,gate:.11,sources:6,most:3,fade:.5,weight:1.9,radius:()=>14,loud:size=>.9*blow(size),play(s){
    const hard=blow(s.size)
    s.take('girder',{level:.8*hard,rate:1.4-.5*limit(hard,0,1),at:.02})
    if(hard>.3){
      s.take('slam',{level:.9*hard,rate:.62,at:.03})
      s.take('thump',{level:.9*hard,rate:.7,deep:true})
    }
    if(!s.obj?.vent)return
    s.take('crack',{level:.5+.4*hard,rate:.9,at:.02})
    s.sweep('air',5200,1300,.5+.35*hard,1.5,.04,.02,.6)
  }},
  // A knee breaks, and the hull drops on the legs that are left.
  bossKnee:{...huge,gate:.6,sources:6,most:2,fade:2,weight:2.4,radius:()=>16,loud:()=>1.6,play(s){
    s.take('girder',{level:1.5,rate:.62})
    s.take('slam',{level:1.2,rate:.55,at:.03})
    s.take('groan',{level:1,rate:.5,at:.12})
    s.take('stomp',{level:1.3,rate:.74,at:.55})
    s.take('thump',{level:1.2,rate:.5,deep:true,at:.55})
  }},
  // It climbs until the shot, 2.1 seconds later (CHARGE in boss-guns.js).
  bossCharge:{...huge,gate:.8,sources:2,most:1,fade:3,weight:2.6,radius:()=>30,loud:()=>1.1,play(s){
    const time=2.1
    s.take('charging',{level:1.2,rate:3/time})
    s.sweep('sine',46,92,.4,time,0,time*.7,.7,time*.2)
  }},
  bossFire:{...huge,gate:.25,sources:7,most:2,fade:1.5,weight:2.8,radius:()=>30,loud:()=>2.2,play(s){
    s.take('lance',{level:2.1,rate:random(.96,1.03)})
    s.take('crack',{level:1.6,rate:.72})
    s.take('thump',{level:1.6,rate:.58,deep:true})
    s.take('inferno',{level:.9,rate:1.15,at:.05})
    s.take('roll',{level:.6+.5*s.built,rate:.72,deep:true,at:.1})
    s.take('roll',{level:.3+.4*s.built,rate:.9,deep:true,at:.9})
  }},
  // Three moments: its knees give way, the hull comes down, and some seconds
  // later the magazines go up. Their sizes are 1, 2 and 3, see boss-fall.js.
  bossFall:{...huge,gate:.4,sources:9,most:3,fade:4,weight:3.2,radius:()=>22,loud:size=>size>1?2.2:1.4,play(s){
    ;(s.size<1.5?kneel:s.size<2.5?strikeGround:burstOpen)(s)
  }}
}

const NAMES=['giant engine','giant hum','giant servo','giant sparks','giant vents']
const STRIDE=5                    // m/s of its hull at which every joint is at work
const TRAVERSE=.62                // rad/s of the gun deck, see boss-guns.js
const SUNK=WATER+1                // height of its hull below which it is under water
const ease=(from,to,dt,time)=>to+(from-to)*Math.exp(-dt/time)
export class Giant{
  constructor(){this.from={level:1,high:1,rate:1,pan:0,distance:0,cut:20000};this.at={x:0,y:0,z:0};this.reset()}
  reset(){this.time=this.hitAt=null;this.motion=this.hp=this.broken=0;this.known=false}
  step(ear,loops,arena,t){
    const boss=arena?.boss
    if(!boss?.alive){
      if(this.known)this.reset()
      return loops.hush(NAMES,.5)
    }
    const dt=limit(t-(this.time??t),0,.25),{at,from}=this,{p,guns}=boss
    this.time=t
    // It wades and climbs, so what counts is how its body really moves.
    if(this.known&&dt>.001)this.motion=ease(this.motion,limit(Math.hypot(p.x-at.x,p.z-at.z)/dt/STRIDE,0,1.3),dt,.35)
    at.x=p.x
    at.y=p.y
    at.z=p.z
    this.suffer(ear,boss)
    this.known=true
    afar(ear,at,10,from)
    // On the floor of the harbour only a dull throb is left of it.
    const sunk=p.y<SUNK,high=sunk?0:from.high
    if(sunk)from.cut=Math.min(from.cut,320)
    const {motion}=this,hurt=1-limit(finite(boss.hp,1)/Math.max(1,finite(boss.maxHp,boss.hp)),0,1)
    const angry=limit(finite(guns?.charge),0,1),open=limit(finite(guns?.vents),0,1)
    // The deck with the great gun turns on motors of the same kind as the legs.
    const joints=Math.max(motion*1.3,.75*Math.abs(finite(guns?.turn))/TRAVERSE)
    loops.set('giant engine',{texture:'reactor',hz:95,q:.14,level:.48*(.72+.28*motion),pitch:.78+.26*motion+.2*angry,smooth:.2,from,solid:true,send:.1})
    loops.set('giant hum',{texture:'grid',hz:260,q:.2,level:.18*high*(1+.8*angry),pitch:.42+.12*angry,smooth:.25,from})
    loops.set('giant servo',{texture:'servo',hz:700,q:.16,level:.32*high*limit(joints,0,1),pitch:.62+.38*Math.min(joints,1.7)+.05*Math.sin(t*2.6),smooth:.14,from,solid:true,send:.15})
    loops.set('giant sparks',{texture:'crackle',hz:2600,q:.3,level:hurt>.5?1.2*(hurt-.5)*high:0,smooth:.3,from})
    // The radiators stand open for the shot and a moment longer. That is the time
    // to hit it, so nobody should miss the hiss.
    loops.set('giant vents',{texture:'air',hz:2700,q:.35,level:.6*open*high,smooth:.12,from,solid:true,send:.1})
  }
  // The simulation keeps when it was hit last and what is left of it.
  suffer(ear,boss){
    const {known,at}=this,hp=finite(boss.hp),broken=finite(boss.broken),harm=this.hp-hp
    if(known&&broken>this.broken)ear.play('bossKnee',at,1)
    else if(known&&harm>0&&boss.hitAt!==this.hitAt)ear.play('bossHit',at,harm,boss.ventedAt===boss.hitAt?VENT:null)
    this.hitAt=boss.hitAt
    this.broken=broken
    this.hp=hp
  }
}
const VENT={vent:true}
