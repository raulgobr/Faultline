import {TAU,SOUND,limit,random} from './audio-space.js'
import {HI,MID,LOW,rand,white,pole,ring,burst,hiss,shock,wander,stone,drive,finish} from './audio-paint.js'

// Guns, large charges and burning fuel: the recordings and how each event
// layers them. Fields of a recipe are explained in audio-destruction.js.

// A row of partials that start together, such as a piece of steel that is hit.
function strike(out,at,rate,partials,decay,level){
  partials.forEach((hz,i)=>ring(out,at,rate,hz*rand(.97,1.03),decay/(1+i*.4),level*rand(.55,1)/(1+i*.35)))
}
// A pitch that falls while it dies away. The turbulence of the gas shakes it,
// or it would ring like a drum.
function slide(out,at,rate,from,to,glide,decay,level){
  const end=Math.min(out.length,at+Math.ceil(decay*rate*6.5)),fall=Math.exp(-1/(decay*rate)),near=Math.exp(-1/(glide*rate))
  const rough=wander(to*.8,rate),heave=wander(to*.45,rate)
  let phase=0,bend=from-to,amp=level
  for(let i=at;i<end;i++){
    phase+=TAU*(to*(1+.42*rough(1))+bend)/rate
    out[i]+=amp*(1+.45*heave(1))*Math.sin(phase)
    bend*=near
    amp*=fall
  }
}
const step=(t,rate)=>Math.floor(t*rate)

export const armory={
  // Twelve gauge beside the ear. A lot of gas behind a slow load of shot: the
  // pressure lasts longer than that of a rifle, and the body lies at 60 to
  // 120 Hz. It is dry. The street adds its own answer.
  shotgun:{count:3,seconds:.85,rate:HI,paint(out,rate){
    shock(out,0,rate,rand(.0008,.0011),1.5)
    burst(out,0,rate,12000,rand(.0045,.006),1.15)
    burst(out,0,rate,4400,rand(.012,.016),.95)
    burst(out,0,rate,1700,rand(.026,.034),.8)
    burst(out,step(.002,rate),rate,620,rand(.045,.06),.8)
    burst(out,step(.004,rate),rate,190,rand(.07,.085),.62)
    slide(out,0,rate,rand(190,215),rand(74,84),.028,rand(.075,.09),.95)
    // The ground answers after the way down and up again.
    const ground=step(rand(.0062,.0075),rate)
    shock(out,ground,rate,.0015,.6)
    burst(out,ground,rate,3000,.014,.5)
    // Hot gas still streams from the barrel.
    burst(out,step(rand(.03,.045),rate),rate,2600,.06,.14)
    drive(out,2.1)
    finish(out,rate)
  }},
  // The slide goes back against its stop, throws the hull out, comes forward
  // and locks. Two clacks, and the second one is the heavier.
  pump:{count:3,seconds:.46,rate:MID,paint(out,rate){
    const back=rand(.052,.066),forward=back+rand(.135,.165)
    const scrape=(from,to,level)=>hiss(out,step(from,rate),step(to-from,rate),rate,1500,5200,level*2.6,u=>u*Math.sqrt(1-u)*rand(.6,1))
    // No clack is one blow. Slide, bolt and shell stop one after another.
    const clack=(t,base,level)=>{
      for(let n=0,late=0;n<5;n++,late+=rand(.0016,.006)){
        const at=step(t+late,rate),part=level*[1,.7,.85,.5,.3][n]*rand(.75,1)
        burst(out,at,rate,rand(5200,9000),rand(.0012,.0026),part*.8)
        burst(out,at,rate,base*1.6,.006,part*.42)
        for(const ratio of [1,1.63,2.31,3.4,4.62])ring(out,at,rate,base*ratio*rand(.86,1.16),rand(.004,.012),part*rand(.12,.34))
      }
      ring(out,step(t,rate),rate,base*.23,.011,level*.34)
    }
    burst(out,0,rate,3400,.003,.2)
    scrape(.004,back,.3)
    clack(back,1150,.72)
    scrape(back+.04,forward,.34)
    clack(forward,860,1)
    drive(out,1.8)
    finish(out,rate)
  }},
  // An empty hull: a hollow plastic tube with a small brass foot. It turns as
  // it bounces, so no two contacts sound alike.
  hull:{count:3,seconds:.6,rate:MID,paint(out,rate){
    const tube=rand(1750,2300),brass=rand(4700,6100)
    for(let at=0,gap=rand(.09,.13),level=1;at<.44&&level>.03;at+=gap,gap*=rand(.55,.82),level*=rand(.4,.72)){
      const i=step(at,rate),foot=rand(0,1)**2
      for(const ratio of [.62,1,1.47,2.2])ring(out,i,rate,tube*ratio*rand(.88,1.13),rand(.0018,.0042),level*rand(.25,.6)*(1-.5*foot))
      ring(out,i,rate,brass*rand(.98,1.02),.009,level*.55*foot)
      ring(out,i,rate,brass*1.43,.006,level*.3*foot)
      burst(out,i,rate,7000,.0011,level*.7)
    }
    finish(out,rate)
  }},
  // A small charge behind a small bullet. The pressure is over in a third of
  // a millisecond, so most of it lies well above 300 Hz.
  rifle:{count:4,seconds:.3,rate:HI,paint(out,rate){
    shock(out,0,rate,rand(.00034,.00046),1.6)
    burst(out,0,rate,10500,rand(.0026,.0036),1.1)
    burst(out,0,rate,4200,rand(.007,.0095),1)
    burst(out,step(.0008,rate),rate,1500,rand(.015,.02),.95)
    burst(out,step(.002,rate),rate,520,rand(.02,.027),.62)
    slide(out,0,rate,rand(330,390),rand(165,190),.009,rand(.02,.026),.62)
    const ground=step(rand(.0035,.0065),rate)
    shock(out,ground,rate,.0005,.6)
    burst(out,ground,rate,3600,.007,.5)
    drive(out,2)
    finish(out,rate)
  }},
  // The bullet itself. It drags a cone of pressure along that jumps up, falls
  // evenly through zero and jumps back within a quarter of a millisecond.
  // What stands near the listener scatters it for some milliseconds more.
  whip:{count:4,seconds:.15,rate:HI,paint(out,rate){
    const wave=(t,length,level)=>{
      const at=step(t,rate),n=Math.max(4,Math.round(length*rate))
      for(let i=0;i<=n;i++)out[at+i]+=level*(1-2*i/n)
    }
    wave(0,rand(.00024,.00032),1)
    burst(out,0,rate,9000,rand(.0022,.0032),.85)
    for(let i=0,at=rand(.0009,.002);i<8;i++,at+=rand(.0012,.0055))wave(at,rand(.00026,.0005),rand(.2,.62)*Math.exp(-at*80))
    // Its wake tears on for a moment.
    hiss(out,step(.001,rate),out.length,rate,2100,7600,.42,u=>Math.exp(-u*9.4))
    drive(out,2.6)
    finish(out,rate)
  }},
  // The breech of a tank gun: the block drops, the case is thrown against its
  // guard and the next round is rammed home.
  breech:{count:2,seconds:1.5,rate:MID,late:true,paint(out,rate){
    const clank=(t,partials,body,decay,level)=>{
      const at=step(t,rate)
      burst(out,at,rate,4200,.004,level*.7)
      strike(out,at,rate,partials,decay,level*.5)
      ring(out,at,rate,body,.05,level*.9)
    }
    clank(0,[310,560,910,1480,2350,3300],96,.075,.8)
    clank(rand(.1,.13),[1230,1960,2870,4100,5600],240,.16,.5)
    clank(rand(.24,.28),[980,1640,2520,3900],210,.1,.28)
    hiss(out,step(.62,rate),step(.24,rate),rate,60,1100,.8,u=>Math.sin(Math.PI*u))
    clank(.87,[270,480,840,1350,2100],82,.06,1)
    drive(out,1.6)
    finish(out,rate)
  }},
  // Tonnes of vapour burn at once. The ball needs a quarter of a second to
  // open and rolls upwards for three more, darker all the time.
  inferno:{count:2,seconds:4.6,rate:LOW,late:true,paint(out,rate){
    const flutter=wander(rand(9,13),rate),heave=wander(2.3,rate),lick=wander(24,rate),swell=rand(.2,.28)
    let a=0,b=0,c=0,d=0,k=0,h=0,deep=0,high=0
    for(let i=0;i<out.length;i++){
      if(i%32===0){
        const t=i/rate,open=1-Math.exp(-t/swell),burn=open*(Math.exp(-t/.75)+.3*Math.exp(-t/1.9))
        const stir=(1+.34*flutter(32))*(1+.3*heave(32))
        k=pole(68+330*Math.exp(-t/.5),rate)
        h=pole(520+3300*Math.exp(-Math.abs(t-.22)/.33),rate)
        deep=burn*stir*1.9/Math.sqrt(k/(2-k))
        high=.6*burn*Math.exp(-t/.55)*stir*(1+.55*lick(32))*1.9/Math.sqrt(h/(2-h))
      }
      const x=white()
      a+=(x-a)*k;b+=(a-b)*k
      c+=(x-c)*h;d+=(c-d)*h
      out[i]=b*deep+(d-b)*high
    }
    drive(out,1.35)
    finish(out,rate)
  }},
  // What was a canopy comes back down: sheets that boom and flap, struts that
  // ring, and bolts. The heavy ones land first.
  scrap:{count:2,seconds:3.6,rate:MID,late:true,paint(out,rate){
    for(let i=0;i<34;i++){
      const t=.05+3*rand(0,1)**1.35,size=rand(0,1)**1.7*Math.exp(-t*.28),at=step(t,rate)
      const base=1500-1180*Math.sqrt(size),level=(.16+.8*size)*rand(.5,1)
      strike(out,at,rate,[1,1.52,2.27,3.16,4.4].map(r=>base*r*rand(.9,1.1)),.012+.05*size,level*.5)
      burst(out,at,rate,base*3.2,.005+.012*size,level*.8)
      burst(out,at,rate,base*.8,.02+.03*size,level*.5)
      if(size>.3)ring(out,at,rate,rand(62,120),.05,level*.7)
      // It bounces and rattles to rest.
      for(let n=0,gap=rand(.05,.16)*(.6+size),late=t+gap,soft=level*.4;n<5&&late<3.4;n++,gap*=.72,late+=gap,soft*=.55){
        strike(out,step(late,rate),rate,[base*1.4,base*2.3,base*3.7],.01+.022*size,soft*.5)
        burst(out,step(late,rate),rate,base*3,.004,soft*.6)
      }
    }
    for(let i=0;i<46;i++)stone(out,step(.1+3*rand(0,1)**1.5,rate),rate,rand(0,1)**3,rand(.05,.24))
    drive(out,1.5)
    finish(out,rate)
  }}
}

// Real bullets are several times as fast as the streaks on the screen. The
// crack belongs to the real one: it must come before the shot that made it.
const BULLET=830,CONE=Math.sqrt(1-(SOUND/BULLET)**2)
// Metres from the ear beyond which a passing bullet no longer cracks, and
// within which it is meant for the listener.
const PASS=16,CLOSE=4
// Where and when the shock wave of a bullet reaches the ear. It leaves the
// path at a right angle to the cone, a little ahead of the closest point.
// Without a direction the shot is taken as aimed at the listener.
export function passing(muzzle,dir,ear){
  const x=ear.x-muzzle.x,y=ear.y-muzzle.y,z=ear.z-muzzle.z,range=Math.hypot(x,y,z)
  if(!(range>4))return null
  const size=dir?Math.hypot(dir.x,dir.y,dir.z):0
  if(!(size>0)){
    const back=range-random(1,2.5)
    return {p:{x:muzzle.x+x/range*back,y:muzzle.y+y/range*back,z:muzzle.z+z/range*back},miss:1,after:back/BULLET}
  }
  const ux=dir.x/size,uy=dir.y/size,uz=dir.z/size,along=x*ux+y*uy+z*uz
  const miss=Math.sqrt(Math.max(0,range*range-along*along)),left=along-miss*(SOUND/BULLET)/CONE
  if(left<2||miss>PASS)return null
  return {p:{x:muzzle.x+ux*left,y:muzzle.y+uy*left,z:muzzle.z+uz*left},miss,after:left/BULLET}
}

const own={at:'ear',sources:4,fade:.25,weight:1.6,send:.5,duck:true}
// A station holds more than a tank lorry. 10 is one pump, 25 the whole tank.
const might=size=>limit((size/16)**.45,.78,1.25)
export const arms={
  shotgun:{...own,gate:.2,favour:{depth:.4,hold:.11},loud:()=>1.1,play(s){
    s.take('shotgun',{level:.98,rate:random(.97,1.03)})
    s.take('thump',{level:.6,rate:1.34})
    // Walls send it back. In the open there is little more than the shot.
    s.take('roll',{level:.03+.17*s.built,rate:1.5,at:.05})
  }},
  pump:{at:'ear',gate:.12,sources:1,most:2,fade:.12,weight:2,send:.16,loud:()=>.3,play(s){s.take('pump',{level:.42})}},
  shellDrop:{gate:.06,sources:1,most:2,fade:.1,send:.12,loud:()=>.12,play(s){s.take('hull',{level:.2,rate:random(.92,1.1)})}},
  // One shot of a soldier. Many fire at once, so each costs a single source,
  // and shots that arrive together count as one.
  // A gun on a vehicle or a deck says how much larger it is, up to 3.
  // The street answers softly, or the bursts of a platoon would run together.
  rifle:{gate:.045,sources:2,most:5,fade:.06,weight:1.3,send:.2,loud:size=>.52*limit(size,1,3)**.5,play(s){
    const large=limit(s.size,1,3)
    s.take('rifle',{level:.66*large**.5,rate:random(.95,1.08)*large**-.4})
    if(large>1.6)s.take('round',{level:.22*large,rate:1.35-.14*large})
  }},
  // `size` is how far the bullet misses the ear, in metres. One that nearly
  // hits comes through any battle.
  bulletPass:{gate:.06,sources:1,most:3,fade:.035,weight:1.6,send:.08,near:miss=>miss<CLOSE,favour:{depth:.6,hold:.045},
    loud:miss=>.4*limit(miss,.7,PASS)**-.6,play(s){
    s.take('whip',{level:.5*limit(s.size,.7,PASS)**-.6,rate:random(.93,1.12)})
  }},
  // The main gun fires three metres from the head of the one who drives.
  tankShot:{...own,gate:.3,sources:6,fade:.7,weight:2.2,send:.7,favour:{depth:.35,hold:.22},loud:()=>1.5,play(s){
    s.take('crack',{level:1.3,rate:.74})
    s.take('shotgun',{level:1.15,rate:.52})
    s.take('thump',{level:1.35,rate:.76})
    s.take('fireball',{level:.8,rate:1.12,at:.006})
    s.take('roll',{level:.36+.5*s.built,rate:.94,at:.09})
    s.take('breech',{level:.3,at:random(.4,.46)})
  }},
  // The largest bang of the game short of a nuclear one: the shock, the ball
  // of fire that opens behind it, thunder between the houses, falling steel.
  // The plain explosion that comes with it is part of this one.
  petrolBlast:{family:'blast',gate:.12,sources:8,most:2,fade:1.6,weight:2.4,deep:true,exposed:true,send:.6,radius:size=>size*.75,
    loud:size=>1.7*might(size),play(s){
      const big=might(s.size),slow=limit((s.size/16)**-.3,.86,1.16)
      s.take('thump',{level:1.5*big,rate:.62*slow,deep:true})
      if(s.distance<420)s.take('crack',{level:1.75*big,rate:.76*slow})
      s.take('inferno',{level:1.9*big,rate:random(.94,1)*slow,at:.03})
      s.take('fireball',{level:1.15*big,rate:.7*slow,at:.015})
      s.take('roll',{level:(.55+.4*s.built)*big,rate:.66*slow,deep:true,at:.12})
      s.take('roll',{level:(.25+.4*s.built)*big,rate:.88*slow,deep:true,at:random(.8,1.1)})
      if(s.distance<260)s.take('scrap',{level:.55*big,at:random(.75,1.1)})
      if(s.distance<130)s.take('debris',{level:.4*big,rate:.9,at:.35})
    }},
  // A pump or a broken main catches. The flame itself is in audio-scape.js.
  petrolBurn:{gate:.5,sources:2,most:2,fade:.5,send:.3,deep:true,loud:size=>.4*limit(size/6,.6,1.5),play(s){
    const big=limit(s.size/6,.6,1.5)
    s.take('fireball',{level:.5*big,rate:.86})
    s.sweep('air',900,240,.3*big,.9,0,.12)
  }}
}

// Where fuel burns. An event lights a flame. A jet knows itself when it is
// out, anything else has to be lit again in time.
const HELD=2.6,FLAMES=8
export class Torches{
  constructor(){this.list=[];this.arena=null}
  light(p,size,obj,t){
    const old=this.list.find(a=>obj?a.obj===obj:Math.hypot(a.p.x-p.x,a.p.y-p.y,a.p.z-p.z)<1.5)
    if(old)Object.assign(old,{p,size,until:t+HELD})
    else if(this.list.length<FLAMES)this.list.push({p,size,obj,until:t+HELD})
  }
  // The flames of one city do not burn in the next.
  burning(arena,t){
    const {list}=this
    if(arena!==this.arena){
      if(this.arena)list.length=0
      this.arena=arena
    }
    for(let i=list.length-1;i>=0;i--){
      const {obj,until}=list[i]
      if(typeof obj?.out==='boolean'?obj.out:t>until)list.splice(i,1)
    }
    return list
  }
}
