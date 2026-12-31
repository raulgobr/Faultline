import {limit,finite} from './audio-space.js'
import {HI,MID,LOW,rand,ring,burst,hiss,shock,wander,rolling,howl,step,drive,finish} from './audio-paint.js'
import {lighting} from './looks.js'

// Weather: thunder, rain on the street, on a roof and on the car, and wind that
// finds the edges of the houses.

export const storm={
  // Lightning close by. The channel is kilometres long and full of bends, and
  // each of them sends its own bang. First the air tears like canvas.
  clap:{count:3,seconds:3.8,rate:MID,paint(out,rate){
    const lead=rand(.08,.13),main=step(lead,rate)
    for(let i=0;i<70;i++){
      const u=rand(0,1)**.6
      shock(out,step(u*lead,rate),rate,rand(.0003,.0009),(.1+.5*u*u)*rand(.3,1))
    }
    shock(out,main,rate,rand(.0036,.0046),1.7)
    burst(out,main,rate,9500,.016,1.4)
    burst(out,main,rate,3200,.05,1.05)
    burst(out,main,rate,800,.13,.9)
    for(let i=0,at=lead+.04;i<16&&at<2.5;i++,at+=rand(.03,.1)*(1+i*.22)){
      const j=step(at,rate),level=rand(.3,1)*Math.exp(-at*1.1)
      shock(out,j,rate,rand(.003,.011),level)
      burst(out,j,rate,rand(1000,4600)*Math.exp(-at*.7),rand(.03,.1),level*.9)
      burst(out,j,rate,260,rand(.08,.2),level*.8)
    }
    const arrivals=Array.from({length:7},(_,i)=>({at:lead+i*rand(.22,.42),rise:rand(.02,.09),fall:rand(.25,.6),level:rand(.4,1)*Math.exp(-i*.24)}))
    rolling(out,rate,arrivals,t=>85+430*Math.exp(-t/.6),.6)
    finish(out,rate,2.4)
    drive(out,1)
    finish(out,rate)
  }},
  // The rest of the channel, and the clouds that send it back. It rolls for as
  // long as the lightning was far across the sky.
  thunder:{count:3,seconds:9.5,rate:LOW,paint(out,rate){
    const arrivals=[{at:rand(0,.08),rise:rand(.1,.28),fall:rand(.5,.9),level:.85}]
    for(let at=rand(.4,.8);at<6.8;at+=rand(.24,.85)){
      arrivals.push({at,rise:rand(.05,.28),fall:rand(.22,.8),level:rand(.3,1.1)**1.6*(at<1.8?1:Math.exp(-(at-1.8)/2.2))})
    }
    rolling(out,rate,arrivals,t=>60+100*Math.exp(-t/2.4))
    // Each swell has to stay a swell, so only the highest of them saturate.
    finish(out,rate,1.5,.2)
    drive(out,1)
    finish(out,rate,.95,.2)
  }},
  // Heavy rain on asphalt: far too many drops to tell apart, a few beside the
  // ear, and the bubbles that they shut in puddles.
  rain:{seconds:4,rate:HI,paint(out,rate){
    const span=out.length/rate,sway=wander(.9,rate)
    hiss(out,0,out.length,rate,1400,9800,.5,()=>.84+.12*sway(32))
    hiss(out,0,out.length,rate,160,1300,.24,()=>1)
    for(let i=0;i<5200;i++){
      const at=step(rand(0,span),rate),near=rand(0,1)**6
      burst(out,at,rate,rand(3800,11000),rand(.0004,.0013),.08+.6*near)
      if(i%9===0)ring(out,at,rate,rand(1500,5200),rand(.002,.007),.03+.16*near)
    }
  }},
  // The same rain on something thin and hollow over the head. The mixer makes it
  // a roof or a bonnet by its pitch.
  drum:{seconds:4,rate:MID,paint(out,rate){
    const span=out.length/rate
    hiss(out,0,out.length,rate,130,900,.34,()=>1)
    for(let i=0;i<2700;i++){
      const at=step(rand(0,span),rate),near=rand(0,1)**4,base=rand(240,640)
      ring(out,at,rate,base,rand(.006,.017),.08+.46*near)
      ring(out,at,rate,base*2.3*rand(.9,1.1),.005,.04+.24*near)
      burst(out,at,rate,3200,.0009,.06+.45*near)
    }
    drive(out,1.1)
  }},
  // Wind around corners, wires and railings. The harder it blows the higher it
  // sings, and never two of them together.
  gale:{seconds:9,rate:LOW,paint(out,rate){
    for(const [base,part] of [[285,1],[450,.7],[735,.4]]){
      const gust=wander(.34,rate),bend=wander(.9,rate),flutter=wander(5,rate)
      let blow=0
      howl(out,rate,n=>{blow=.5+.5*gust(n);return base*(.78+.55*blow+.07*bend(n))},
        n=>part*blow**2.3*(1+.22*flutter(n)),.05)
    }
    const push=wander(.7,rate)
    hiss(out,0,out.length,rate,40,330,.2,()=>(.5+.5*push(32))**2)
  }}
}

export const weathering={
  // The channel reaches from the ground into the clouds, so it is near for
  // everybody around it. Beyond that the crack goes first, then all but the roll.
  // The storm sends it when it has arrived.
  thunder:{prompt:true,gate:.5,sources:5,most:3,fade:3,weight:2.6,deep:true,exposed:true,send:.35,radius:()=>500,loud:size=>1.4*power(size),play(s){
    const big=power(s.size),far=limit((s.distance-200)/900,0,1)
    if(far<.75){
      s.take('clap',{level:1.35*big*(1-far),rate:1.04-.22*far})
      s.take('crack',{level:1.1*big*(1-far)**2,rate:.8,at:.1})
    }
    s.take('thunder',{level:1.45*big,rate:1.08-.2*far,deep:true,at:.1*(1-far)})
    s.take('roll',{level:.7*big,rate:.7,deep:true,at:.12})
    if(s.distance<900)s.take('thump',{level:.9*big,rate:.62,deep:true,at:.1})
  }}
}
const power=size=>limit(finite(size,1)**.4,.7,1.4)

// A roof over the head that belongs to no room: a bridge, the railway, a
// station. Rays cost, and nobody runs out from under one in no time.
const LOOKS=.45,ROOF=26
// Vehicles in which one sits dry, and how thin their roof is.
const CABINS={tank:.35,apc:.5,truck:.8,helicopter:.9,jet:.55}
const cabin=craft=>{
  const {obj}=craft??{},kind=obj?.kind??craft?.kind
  if(!craft||kind==='boat'&&!(finite(obj?.s?.x)>14))return 0
  return CABINS[kind]??1
}
const ease=(from,to,dt,time)=>to+(from-to)*Math.exp(-dt/time)

export class Weather{
  constructor(){this.up=null;this.reset()}
  reset(){this.look=0;this.time=null;this.open=1;this.roof=this.pitch=0}
  // How much of the sky is open, and how loud the rain is on what covers it.
  shelter(arena,player,eye,dt){
    let open=1,roof=0,pitch=.8
    const dry=cabin(player?.craft)
    if(dry){open=.12;roof=dry;pitch=1.45}
    else if(arena.inside?.tower){
      const {tower,floor}=arena.inside,above=finite(tower.rows?.length,9)-1-finite(floor)
      open=.2;roof=above<1?.8:.12;pitch=.62
    }else if(this.covered){open=.4;roof=.42;pitch=.72}
    // On top of it all: high over the roofs only the wind is left.
    this.height=Math.max(0,finite(eye.y))
    this.open=ease(this.open,open,dt,.14)
    this.roof=ease(this.roof,roof,dt,.14)
    this.pitch=roof?pitch:this.pitch||pitch
  }
  step(ear,loops,arena,player,t){
    const look=lighting(arena?.look),wind=arena?.weather?.wind,rain=limit(finite(arena?.weather?.rain),0,1)
    const blow=wind?Math.hypot(finite(wind.x),finite(wind.z)):0
    this.gale=limit(Math.max(.5*finite(arena?.weather?.storm,finite(look?.storm)),(blow-CALM)/16),0,1.2)
    const dt=limit(t-(this.time??t),0,.25)
    this.time=t
    if(rain>.01||this.gale>.05)this.sound(ear,loops,arena,player,t,dt,rain)
    else loops.hush(NAMES,.4)
  }
  sound(ear,loops,arena,player,t,dt,rain){
    if(t>=this.look){
      this.look=t+LOOKS
      const {eye}=ear
      this.covered=!arena.inside?.tower&&!player?.craft&&!!eye.clone&&!!arena.physics?.ray?.(eye,this.up??=eye.clone().set(0,1,0),ROOF)
    }
    this.shelter(arena,player,ear.eye,dt)
    const {open,roof,gale}=this,wet=rain**.7,near=.35+.65/(1+(this.height/40)**2)
    loops.set('rain',{texture:'rain',hz:3600,q:.1,level:.21*wet*open*near,smooth:.2,cut:open<.9?1500+9000*open:20000})
    loops.set('rain roof',{texture:'drum',hz:900,q:.12,level:.24*wet*roof,smooth:.15,pitch:this.pitch,cut:roof<.2?700:9000})
    // Water that has run together and falls from gutters and ledges.
    loops.set('gutter',{texture:'wash',hz:1500,q:.3,level:.05*wet*open*near*(this.height<30?1:0),smooth:.4,pitch:1.25})
    // Streets sing, open water does not. A room keeps the deep part of it.
    const walls=arena.inside?.tower?.45:player?.craft?.4:1
    loops.set('gale',{texture:'gale',hz:480,q:.2,level:.24*gale**1.4*walls*(.55+.45*finite(ear.built)),smooth:.5,cut:walls<1?620:20000,pitch:.85+.3*gale})
    loops.set('storm',{texture:'bass',hz:88,q:.4,level:.42*gale**1.6*(walls<1?.6:1),smooth:.6})
  }
}
// Metres a second of the wind on an ordinary day, which audio-scape.js plays.
const CALM=5
const NAMES=['rain','rain roof','gutter','gale','storm']
