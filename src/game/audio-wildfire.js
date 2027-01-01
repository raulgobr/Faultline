import {limit,finite,random,carry,afar} from './audio-space.js'
import {MID,LOW,rand,ring,burst,hiss,shock,wander,step,drive,finish} from './audio-paint.js'

// A forest on fire. What burns adds to one deep roar, which comes from where
// most of the heat is, with the crackle of what stands nearest on top. Resin
// boils and trunks burst, burning trees crack and come down, and crowns go up in
// one breath. The birds have left long before (see audio-ambience.js).

// Fibres part one after the other, faster and faster.
function splinter(out,rate,t,span,level){
  for(let u=0;u<1;u+=rand(.02,.11)*(1.1-u)){
    const at=step(t+u*span,rate),x=level*rand(.25,1)*(.35+.65*u)
    shock(out,at,rate,rand(.0006,.002),x)
    burst(out,at,rate,rand(1500,5200),rand(.002,.009),x*.8)
    ring(out,at,rate,rand(260,820),rand(.008,.022),x*.5)
  }
}
export const woodfire={
  // A front of flames breathes. Every breath draws air in from all around.
  firestorm:{seconds:8,rate:LOW,paint(out,rate){
    const surge=wander(.8,rate),beat=wander(5.5,rate),lick=wander(13,rate)
    hiss(out,0,out.length,rate,34,170,1.5,()=>.7+.34*surge(32)+.14*beat(32))
    hiss(out,0,out.length,rate,170,760,.75,()=>.55+.3*surge(32)+.26*beat(32))
    hiss(out,0,out.length,rate,760,3200,.28,()=>.45+.3*beat(32)+.35*lick(32))
    drive(out,1.2)
  }},
  // Wet wood spits, dry wood snaps, and now and then a trunk bursts.
  timber:{seconds:7,rate:MID,paint(out,rate){
    const span=out.length/rate,sizzle=wander(3,rate)
    for(let i=0;i<620;i++)burst(out,step(rand(0,span),rate),rate,rand(1900,7600),rand(.0006,.003),rand(.05,.8)**1.8)
    for(let i=0;i<60;i++){
      const at=step(rand(0,span),rate),level=rand(.2,1)
      shock(out,at,rate,rand(.0008,.002),level*.8)
      burst(out,at,rate,rand(700,1700),rand(.004,.013),level*.7)
    }
    hiss(out,0,out.length,rate,3800,8800,.05,()=>.6+.5*sizzle(32))
    drive(out,1.3)
  }},
  trunk:{count:3,seconds:1.5,rate:MID,paint(out,rate){
    splinter(out,rate,.01,rand(.35,.6),.7)
    const at=step(rand(.4,.62),rate)
    shock(out,at,rate,.004,1.4)
    burst(out,at,rate,2900,.02,1)
    burst(out,at,rate,480,.07,.9)
    strike2(out,at,rate)
    splinter(out,rate,.66,.5,.35)
    drive(out,1.4)
    finish(out,rate)
  }},
  // Wood that bends before it breaks: it sticks, slips and sticks again.
  creak:{count:3,seconds:2,rate:MID,paint(out,rate){
    const wood=rand(.8,1.25),sway=wander(3,rate)
    for(let t=.01,pace=rand(9,15);t<1.75;){
      const u=t/1.75,level=(.3+.7*u)*rand(.6,1)
      for(const [hz,decay,part] of [[310,.014,1],[545,.01,.7],[960,.006,.4],[1720,.003,.24]])ring(out,step(t,rate),rate,hz*wood*(1+.3*u),decay,level*part*.6)
      burst(out,step(t,rate),rate,1500,.0015,level*.4)
      pace*=1.03
      t+=1/(pace*(1+.35*sway(1200)))
    }
    finish(out,rate,.95,.1)
  }},
  // The crown rushes through the air and through its neighbours.
  swish:{count:2,seconds:2.2,rate:MID,paint(out,rate){
    const flutter=wander(26,rate)
    hiss(out,0,out.length,rate,700,6400,.9,u=>u<.8?(u/.8)**2.2*(.75+.35*flutter(32)):(1-u)/.2)
    hiss(out,0,out.length,rate,120,700,.7,u=>u<.82?(u/.82)**2.6:(1-u)/.18)
    for(let i=0;i<46;i++){const u=rand(.2,1)**.6;burst(out,step(u*1.9,rate),rate,rand(1600,4600),rand(.002,.007),u*rand(.1,.6))}
    finish(out,rate)
  }},
  // The trunk meets the ground, and the branches below it give way.
  landing:{count:2,seconds:1.8,rate:MID,paint(out,rate){
    for(const [t,level] of [[0,1],[rand(.12,.2),.5]]){
      const at=step(t,rate)
      shock(out,at,rate,.014,level)
      burst(out,at,rate,130,.12,1.3*level)
      ring(out,at,rate,58,.11,.8*level)
      burst(out,at,rate,820,.04,.5*level)
    }
    for(let i=0;i<34;i++){const t=rand(0,1)**2*1.2;burst(out,step(t,rate),rate,rand(1300,4800),rand(.002,.01),rand(.1,.7)*Math.exp(-t*2.4))}
    hiss(out,0,step(1.6,rate),rate,900,5200,.5,u=>limit(u/.02,0,1)*(1-u)**2.6)
    finish(out,rate)
  }},
  // A crown goes up like a torch.
  torching:{count:2,seconds:3,rate:MID,paint(out,rate){
    const lick=wander(17,rate)
    hiss(out,0,out.length,rate,60,420,1.3,u=>limit(u/.1,0,1)**1.5*(1-u)**1.2*(.8+.3*lick(32)))
    hiss(out,0,out.length,rate,420,3400,.7,u=>limit(u/.13,0,1)**2*(1-u)**1.7*(.7+.4*lick(32)))
    for(let i=0;i<120;i++){const t=.1+rand(0,1)**1.4*2.5;burst(out,step(t,rate),rate,rand(2200,8000),rand(.0007,.004),rand(.1,.8)*Math.exp(-t*.8))}
    drive(out,1.3)
    finish(out,rate,.95,.2)
  }},
  // Some tonnes of water out of the sky: a wall of spray, then rain, then steam.
  deluge:{count:2,seconds:5,rate:MID,paint(out,rate){
    const patter=wander(21,rate)
    hiss(out,0,step(2.2,rate),rate,45,360,1.5,u=>limit(u/.12,0,1)**1.4*(1-u)**1.5)
    hiss(out,0,step(2.8,rate),rate,360,4200,1,u=>limit(u/.14,0,1)**1.6*(1-u)**1.6*(.85+.2*patter(32)))
    for(let i=0;i<420;i++){const t=.4+rand(0,1)**1.6*3.2;burst(out,step(t,rate),rate,rand(1200,5200),rand(.001,.006),rand(.05,.5)*Math.exp(-(t-.4)*.9))}
    hiss(out,step(1,rate),step(3.9,rate),rate,3300,9000,.34,u=>limit(u/.2,0,1)*(1-u)**1.2)
    finish(out,rate,.95,.2)
  }}
}
function strike2(out,at,rate){for(const [hz,decay] of [[182,.05],[395,.03],[730,.02]])ring(out,at,rate,hz*rand(.9,1.1),decay,.6)}

const tree={family:'tree',exposed:true,deep:true,send:.55,fade:1.6,weight:1.1}
// Metres of a tree, or of the flames that stand above it.
const tall=size=>limit(finite(size,12),3,34)/15
const flood=size=>limit(finite(size,90)/90,.3,1)**.5
// How hard a tree lands, from the 1 to 8 of its message.
const hard=size=>limit(finite(size,3)/3.4,.4,1.9)
export const burning={
  // Its fibres part, and it leans over. See Fellings below: the forest itself only
  // tells when it lands.
  treeCrack:{...tree,family:'crack',gate:.12,sources:4,most:3,loud:size=>.4+.4*tall(size),play(s){
    const big=tall(s.size),slow=big**.2
    s.take('trunk',{level:.75*big**.5,rate:random(.9,1.1)/slow})
    if(s.distance<190)s.take('creak',{level:.42,rate:random(.85,1.1)/slow,at:.16})
    s.take('swish',{level:.4*big,rate:random(.85,1)/slow,at:.75*slow})
  }},
  treeFall:{...tree,gate:.14,sources:4,most:4,loud:size=>.5+.42*hard(size),play(s){
    const big=hard(s.size)
    s.take('landing',{level:.95*big,rate:random(.9,1.06)/big**.25,deep:true})
    s.take('thump',{level:.5*big,rate:.95,deep:true})
    if(s.distance<260)s.take('swish',{level:.2,rate:1.6})
    if(big>.8)s.take('trunk',{level:.35*big,rate:random(.7,.9),at:.04})
  }},
  treeBurn:{...tree,family:'flare',gate:.35,sources:2,most:3,loud:size=>.45+.3*tall(size),play(s){
    s.take('torching',{level:.5+.3*tall(s.size),rate:random(.85,1.1)/tall(s.size)**.2})
    if(s.distance<130&&Math.random()<.5)s.take('trunk',{level:.4,rate:random(.9,1.2),at:random(.3,1.2)})
  }},
  // The fire is no longer a small one. Towns near it sound their horn, see townSiren.
  forestFire:{...tree,gate:6,family:'fire',sources:3,most:1,fade:4,weight:1.5,loud:()=>.9,play(s){
    s.take('torching',{level:.9,rate:.72,deep:true})
    s.take('fireball',{level:.4,rate:.6,deep:true})
    s.take('trunk',{level:.5,rate:.7,at:.5})
  }},
  // The doors open some thirty metres up, so the water needs a while to arrive.
  // `size` is the length of the wet strip: a bucket makes a short one, from lower down.
  waterDrop:{exposed:true,deep:true,send:.4,radius:()=>14,gate:.5,sources:5,most:2,fade:2.5,weight:1.4,loud:size=>flood(size),play(s){
    const big=flood(s.size),down=1.7*big**.6
    s.take('hatch',{level:.3*big,rate:.7/big**.3})
    s.sweep('air',1900,700,.35*big,1.15*down,.05,.5,.4,.3*down)
    s.take('deluge',{level:big,rate:big**-.3,at:down})
    s.take('thump',{level:.5*big,rate:.7/big**.4,deep:true,at:down+.25})
    s.take('roll',{level:.4*big,rate:.9,deep:true,at:down+.2})
  }},
  // Sap boils inside a trunk until it bursts.
  sap:{...tree,gate:.2,sources:1,most:3,weight:.8,loud:()=>.55,play(s){s.take('trunk',{level:.5,rate:random(.95,1.35)})}}
}

// Trees that begin to lean, as the forest lists them while they fall.
export class Fellings{
  constructor(){this.seen=new Set()}
  reset(){this.seen.clear()}
  step(ear,arena){
    const falling=arena?.forest?.falls?.bodies,{seen}=this
    if(!falling?.length){if(seen.size)seen.clear();return}
    for(const f of falling){
      const {o}=f
      if(!o||seen.has(o))continue
      seen.add(o)
      if(!f.landed)ear.play('treeCrack',o.p,finite(o.s?.y,12))
    }
    if(seen.size>90)seen.clear()
  }
}

const NAMES=['forest roar','forest draught','forest crackle']
const LOOK=.3,CLOSE=240           // seconds between two looks, and metres at which no bird stays
const RINGS=[[0,1],[14,6],[34,8],[70,10],[130,12],[230,14],[400,16],[650,16]]
const spot=()=>({level:1,high:1,pan:0,rate:1,distance:0,cut:20000})

export class Woodfire{
  constructor(){
    this.at={x:0,y:0,z:0}
    this.close={x:0,y:0,z:0}
    this.from=spot();this.beside=spot()
    this.reset()
  }
  reset(){this.next=0;this.burst=0;this.heat=0;this.live=false;this.near=Infinity}
  // One burning square. `power` is how high its flames stand, 0 to 1.
  add(eye,x,z,power){
    if(!(power>0))return
    const d=Math.hypot(x-eye.x,z-eye.z),share=power*carry(d)**2,{at,close}=this
    this.heat+=share
    at.x+=x*share
    at.z+=z*share
    if(d<this.near){this.near=d;close.x=x;close.z=z}
  }
  look(eye,fire,t){
    this.next=t+LOOK
    const {at}=this,{front,land}=fire
    this.heat=at.x=at.z=0
    this.near=Infinity
    // The fire keeps a list of what burns. Without one the land has to be asked.
    if(front?.k&&front.power&&land?.x)for(let i=0;i<front.count;i++)this.add(eye,land.x(front.k[i]),land.z(front.k[i]),front.power[i])
    else if(fire.heat)for(const [r,n] of RINGS)for(let k=0;k<n;k++){
      const a=k/n*Math.PI*2+r,x=eye.x+Math.cos(a)*r,z=eye.z+Math.sin(a)*r
      this.add(eye,x,z,fire.heat(x,z)*Math.max(1,r*r/n/300))
    }
    if(!this.heat)return
    at.x/=this.heat
    at.z/=this.heat
    at.y=this.close.y=Math.max(0,eye.y-20)
  }
  step(ear,loops,arena,ambience,t){
    const fire=arena?.wildfire
    if(!(fire?.burning>0)&&!this.live)return
    if(fire?.burning>0&&t>=this.next)this.look(ear.eye,fire,t)
    if(!(fire?.burning>0)||!this.heat){
      loops.hush(NAMES,1.2)
      this.live=NAMES.some(name=>loops.live.has(name))
      return
    }
    this.live=true
    const {from,beside,at,close}=this,force=limit((this.heat/34)**.5,0,1.35),lick=.84+.16*Math.sin(t*2.3+2*Math.sin(t*.9))
    afar(ear,at,20,from)
    afar(ear,close,8,beside)
    // The sum above has lost its share to the distance already.
    const {high}=from,wall=ear.home&&from.cut<1000?.6:1
    from.level=beside.level=wall
    loops.set('forest roar',{texture:'firestorm',hz:115,q:.12,level:1.15*force*lick,pitch:1.02-.2*force,smooth:.35,from,solid:true,send:.15})
    loops.set('forest draught',{texture:'air',hz:300+120*lick,q:.4,level:.3*force*high*lick,smooth:.35,from})
    loops.set('forest crackle',{texture:'timber',hz:1900,q:.14,level:.75*beside.high*limit(this.near<400?.35+force:0,0,1.1),smooth:.2,from:beside})
    if(this.near>CLOSE)return
    if(ambience)ambience.alarm=Math.max(ambience.alarm,t-8)
    if(t<this.burst)return
    this.burst=t+random(.7,3.6)/(.4+force)
    ear.play('sap',{x:close.x+random(-9,9),y:close.y+random(0,8),z:close.z+random(-9,9)},1)
  }
}
