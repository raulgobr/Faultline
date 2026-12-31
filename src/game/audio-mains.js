import {TAU,limit,finite,nearest,random} from './audio-space.js'
import {HI,MID,LOW,rand,ring,burst,hiss,shock,wander,step,drive,finish} from './audio-paint.js'

// What runs under and beside the streets: water, gas and electricity. The
// flame of a gas main is one of the torches in audio-arms.js.

// Mains hum is twice the frequency of the grid, and its overtones.
const GRID=120
export const mains={
  // A column of water as high as a house. It roars where it leaves the pipe,
  // breaks up in the air and comes down as heavy drops.
  gush:{seconds:4,rate:MID,paint(out,rate){
    const span=out.length/rate,surge=wander(6,rate),sway=wander(1.4,rate),spray=wander(13,rate)
    hiss(out,0,out.length,rate,90,620,1.1,()=>.7+.22*surge(32)+.16*sway(32))
    hiss(out,0,out.length,rate,700,5200,.62,()=>.7+.26*spray(32))
    for(let i=0;i<950;i++){
      const at=step(rand(0,span),rate),size=rand(0,1)**2.2
      burst(out,at,rate,7200-5200*size,.0012+.005*size,rand(.1,.5)*(.4+size))
      if(i%7===0)ring(out,at,rate,rand(420,1500),.006,.16*size)
    }
    drive(out,1.1)
  }},
  // Current jumps through the air. It lights and dies a hundred and twenty
  // times a second, and every time it is a small bang.
  arc:{count:2,seconds:1.5,rate:HI,paint(out,rate){
    const heave=wander(7,rate),again=[rand(.34,.42),rand(.6,.74),rand(.9,1.05)]
    shock(out,0,rate,.0011,1.6)
    burst(out,0,rate,9500,.007,1.2)
    burst(out,0,rate,760,.055,1)
    burst(out,0,rate,190,.09,.8)
    for(let n=0,t=.02;t<1.3;n++,t=.02+n/GRID){
      const from=again.filter(a=>a<=t).at(-1)??0,level=Math.exp(-(t-from)*(from?11:5.5))*(from?.75:1)*(.75+.25*heave(rate/GRID))
      if(level<.03)continue
      const at=step(t,rate)
      burst(out,at,rate,rand(5500,11000),rand(.0012,.0028),level*.85)
      burst(out,at,rate,1100,.0022,level*.55)
      ring(out,at,rate,GRID*5.03,.004,level*.3)
    }
    drive(out,1.9)
    finish(out,rate)
  }},
  // Transformers and busbars, felt as much as heard.
  grid:{seconds:2,rate:LOW,exact:true,paint(out,rate){
    let low=0
    for(let i=0;i<out.length;i++){
      const w=i/rate*TAU*GRID
      low+=(rand(-1,1)-low)*.08
      out[i]=.42*Math.sin(w)+.3*Math.sin(2*w+.6)+.13*Math.sin(3*w+1.1)+.15*Math.sin(4*w+.2)+.07*Math.sin(6*w+2)+.05*Math.sin(.5*w)+.12*low
    }
  }}
}

const large=size=>limit(finite(size,1)**.3,.9,1.75)
// Radius of so many blocks of 56 metres, in metres.
const blocks=count=>limit(32*Math.sqrt(finite(count,1)),30,1500)
export const utility={
  // The cast iron breaks off, flies, and the pipe roars.
  hydrantBurst:{gate:.2,sources:5,most:3,fade:.7,weight:1.4,deep:true,send:.4,loud:()=>.75,play(s){
    s.take('slab',{level:.42,rate:1.75})
    s.take('knock',{level:.5,rate:1.25,at:random(.6,.9)})
    s.take('thump',{level:.45,rate:1.4,deep:true})
    s.sweep('air',2600,1100,.75,1.9,0,.012,.5)
    s.sweep('gush',900,700,.8,2.2,.02,.05,.3)
  }},
  // A main under the road: it lifts the asphalt before anything burns.
  gasBurst:{family:'blast',gate:.12,sources:7,most:2,fade:1.4,weight:2,deep:true,exposed:true,send:.55,radius:()=>4,
    loud:size=>1.4*limit((size/3)**.4,.8,1.3),play(s){
      const big=limit((s.size/3)**.4,.8,1.3)
      s.take('thump',{level:1.35*big,rate:.7,deep:true})
      s.take('crack',{level:1.1*big,rate:.8})
      s.take('inferno',{level:1*big,rate:1.2,at:.04})
      s.take('fireball',{level:.9*big,rate:.8,at:.02})
      s.take('roll',{level:(.3+.4*s.built)*big,rate:.8,deep:true,at:.1})
      if(s.distance<150)s.take('debris',{level:.5*big,rate:.9,at:.2})
      // A manhole cover comes back down.
      if(s.distance<120)s.take('slab',{level:.4,rate:1.5,at:random(1.5,2.2)})
    }},
  // The pipe cracks and the gas whistles out. Mains goes on with the hiss, and
  // the bang comes when it meets a spark.
  gasJet:{gate:.5,sources:4,most:2,fade:.6,send:.3,loud:size=>.45*limit(size,.6,1.5),play(s){
    const big=limit(s.size,.6,1.5)
    s.take('knock',{level:.4*big,rate:.7})
    s.sweep('grit',1500,900,.5*big,.4,.01,.01)
    s.sweep('air',5600,3300,.3*big,1.5,0,.02,.8,.3)
    s.sweep('air',760,420,.2*big,.7,0,.03)
  }},
  // `size` is 1 for a cabinet at the kerb, 3 for a substation and 6 for the
  // power station.
  transformerBlow:{gate:.16,sources:6,most:3,fade:.9,weight:1.7,deep:true,send:.5,loud:size=>.95*large(size),play(s){
    const big=large(s.size)
    s.take('arc',{level:1*big,rate:random(.97,1.03)/big**.4})
    s.take('crack',{level:.65*big,rate:1.1/big**.5})
    s.take('thump',{level:.7*big,rate:1.15/big**.6,deep:true})
    s.take('roll',{level:(.12+.3*s.built)*big,rate:1.1/big**.4,deep:true,at:.05})
    s.take('shards',{level:.25,rate:.85,at:.06})
    s.sweep('crackle',4200,2100,.35,1.6,.15,.05,.5)
  }},
  // `size` is how many blocks go dark. Relays fall, and the hum that nobody
  // noticed before runs down.
  powerDown:{gate:.4,sources:5,most:2,fade:1,weight:1.6,send:.4,exposed:true,radius:blocks,loud:()=>.45,play(s){
    s.take('hatch',{level:.32,rate:.72})
    s.sweep('sawtooth',118,27,.1,2,.05,.02,.7,.25)
    s.sweep('triangle',240,52,.12,1.7,.05,.02,.7,.2)
    s.sweep('sine',62,24,.3,1.9,.05,.05,.7,.3)
    s.take('knock',{level:.3,rate:.8,at:random(.3,.42)})
  }},
  powerUp:{gate:.4,sources:5,most:2,fade:.8,weight:1.6,send:.4,exposed:true,radius:blocks,loud:()=>.4,play(s){
    s.take('hatch',{level:.34,rate:.95})
    s.sweep('sawtooth',34,120,.07,1.4,.06,.5)
    s.sweep('triangle',70,240,.09,1.5,.06,.45)
    // Tubes flicker before they burn.
    for(const at of [.28,.41,.6])s.sweep('crackle',5200,4200,.18,.07,at)
  }}
}

// Water that keeps coming. An event opens a spring, and its owner or the time
// closes it.
const LASTS=45,SPRINGS=6
export class Mains{
  constructor(){this.springs=[];this.arena=null}
  reset(){}
  notice(kind,p,size,obj,t){
    if(kind!=='hydrantBurst'||this.springs.length>=SPRINGS)return
    this.springs.push({p,size,obj,until:t+LASTS})
  }
  // The city says itself what still runs, if it keeps a list.
  running(arena,t){
    if(arena!==this.arena){
      if(this.arena)this.springs.length=0
      this.arena=arena
    }
    const known=arena?.utilities?.jets
    if(Array.isArray(known))return known
    const {springs}=this
    for(let i=springs.length-1;i>=0;i--){
      const {obj,until}=springs[i]
      if(t>until||obj?.out||obj?.closed||obj?.dry)springs.splice(i,1)
    }
    return springs
  }
  // A broken gas line whistles until something lights it, then it roars.
  gas(ear,loops,leaks,t){
    if(!leaks?.length)return loops.hush(GAS)
    const leak=nearest(ear,leaks,open,30),lit=!!leak.best?.lit,force=limit(finite(leak.best?.r,1),.6,1.5)
    if(leak.best)ear.screenSounds?.(t,[leak])
    loops.set('leak',{texture:'air',hz:lit?700:4600,q:lit?.4:1.1,level:(lit?.22:.13)*force,smooth:.12,from:leak})
    loops.set('leak flame',{texture:'roar',hz:210,q:.2,level:lit?.62*force:0,pitch:1.2+.1*Math.sin(t*7),smooth:.16,from:leak,solid:true})
  }
  step(ear,loops,arena,t){
    this.gas(ear,loops,arena?.utilities?.leaks,t)
    const list=this.running(arena,t)
    if(!list.length&&!loops.live.has('spring'))return
    const spring=nearest(ear,list,wet,34),force=limit(finite(spring.best?.force,1),.2,1.3)
    ear.screenSounds?.(t,[spring])
    loops.set('spring',{texture:'gush',hz:900,q:.12,level:.42*force,smooth:.18,from:spring,send:.12})
  }
}
const wet=o=>!o.out
const open=o=>!o.out
const GAS=['leak','leak flame']
