import {limit,finite,random} from './audio-space.js'
import {MID,rand,white,pole,ring,burst,wander,drive,finish} from './audio-paint.js'
import {gasp} from './audio-people.js'

// The breathing mask: rubber, straps and valves when it goes on or off, and
// the wearer's own breath while it is worn.

const step=(t,rate)=>Math.floor(t*rate)
// Rubber that is stretched sticks and slips in small jerks.
function stretch(out,rate,from,to,level){
  const first=step(from,rate),n=step(to,rate)-first,grip=wander(9,rate)
  let phase=0
  for(let i=0;i<n;i++){
    const u=i/n
    phase+=(70+150*u+26*grip(1))/rate
    if(phase<1)continue
    phase-=1
    const hard=level*Math.sin(Math.PI*u)*rand(.4,1)
    ring(out,first+i,rate,rand(560,760)*(1+.5*u),.0045,hard*.5)
    ring(out,first+i,rate,rand(1500,2100),.002,hard*.26)
    burst(out,first+i,rate,1400,.0016,hard*.3)
  }
}
const snap=(out,rate,t,level)=>{
  const at=step(t,rate)
  burst(out,at,rate,3800,.0032,level*.7)
  burst(out,at,rate,640,.016,level*.6)
  ring(out,at,rate,rand(330,420),.012,level*.5)
}
// A disc of rubber lets the air through one way.
const valve=(out,rate,t,level)=>{
  for(const late of [0,.021]){
    const at=step(t+late,rate)
    ring(out,at,rate,rand(1700,2100),.0036,level*.5)
    ring(out,at,rate,rand(3300,4000),.002,level*.35)
    burst(out,at,rate,5200,.001,level*.5)
  }
}
export const gear={
  maskOn:{count:2,seconds:1.05,rate:MID,paint(out,rate){
    stretch(out,rate,.02,.27,.62)
    snap(out,rate,rand(.3,.34),.72)
    snap(out,rate,rand(.44,.49),.5)
    // The seal closes over the face.
    const at=step(rand(.6,.64),rate)
    ring(out,at,rate,104,.03,.8)
    burst(out,at,rate,430,.03,.7)
    valve(out,rate,.82,.55)
    drive(out,1.4)
    finish(out,rate)
  }},
  maskOff:{count:2,seconds:.75,rate:MID,paint(out,rate){
    snap(out,rate,0,.6)
    stretch(out,rate,.05,.17,.45)
    // It comes off the skin with a small pop, and fresh air follows.
    const at=step(.2,rate)
    ring(out,at,rate,210,.012,.8)
    ring(out,at,rate,420,.007,.45)
    burst(out,at,rate,1100,.014,.6)
    gasp(out,step(.27,rate),rate,{length:.42,mouth:'a',level:.8,bright:1.3})
    drive(out,1.3)
    finish(out,rate)
  }},
  // Air is drawn through a canister of felt and coal: an even hiss, coloured by
  // the hollow of the mask. The valve ticks as it opens.
  inhale:{count:3,seconds:1.35,rate:MID,late:true,paint(out,rate){
    const swirl=wander(17,rate),k=pole(3100,rate),low=pole(520,rate),k2=pole(1150,rate),low2=pole(560,rate)
    let a=0,b=0,c=0,d=0
    for(let i=0;i<out.length;i++){
      const u=i/out.length,x=white(),flow=Math.min(1,u/.2)*Math.min(1,(1-u)/.28)
      a+=(x-a)*k;b+=(a-b)*low
      c+=(x-c)*k2;d+=(c-d)*low2
      out[i]=((a-b)*.55+(c-d)*1.5*(.8+.2*u))*flow*flow*(3-2*flow)*(1+.12*swirl(1))
    }
    valve(out,rate,.03,.1)
    finish(out,rate,.95,.04)
  }},
  // It leaves through a flap at the chin: darker, stronger at the start, with
  // the flap fluttering in the stream.
  exhale:{count:3,seconds:1.5,rate:MID,late:true,paint(out,rate){
    const flap=rand(27,36),swirl=wander(12,rate),k=pole(900,rate),low=pole(210,rate),k2=pole(2300,rate),low2=pole(1300,rate)
    let a=0,b=0,c=0,d=0,phase=0
    for(let i=0;i<out.length;i++){
      const u=i/out.length,x=white(),flow=Math.min(1,u/.07)*(1-u)**1.7
      phase+=flap*(1-.35*u)/rate
      const flutter=1-.38*Math.exp(-u*4)*(.5+.5*Math.cos(phase*2*Math.PI))
      a+=(x-a)*k;b+=(a-b)*low
      c+=(x-c)*k2;d+=(c-d)*low2
      out[i]=((a-b)*1.5+(c-d)*.35)*flow*flutter*(1+.15*swirl(1))
    }
    valve(out,rate,.01,.07)
    finish(out,rate,.95,.04)
  }}
}
const face={at:'ear',sources:1,most:1,send:0}
export const breathing={
  maskOn:{...face,gate:.25,fade:.35,weight:2.4,loud:()=>.3,play(s){s.take('maskOn',{level:.42})}},
  maskOff:{...face,gate:.25,fade:.25,weight:2.4,loud:()=>.3,play(s){s.take('maskOff',{level:.42})}},
  // `size` is the level, `obj` the tempo.
  breathIn:{...face,gate:.1,fade:.4,weight:3,loud:size=>.07*size,play(s){s.take('inhale',{level:.074*s.size,rate:finite(s.obj?.tempo,1)})}},
  breathOut:{...face,gate:.1,fade:.4,weight:3,loud:size=>.07*size,play(s){s.take('exhale',{level:.082*s.size,rate:finite(s.obj?.tempo,1)*.97})}}
}

// Seconds after which the ear has got used to it, and the share that is left.
const NOTICED=7,SETTLED=15,LEFT=.3
// Metres a second on foot from which somebody runs.
const RUN=9
const ease=(from,to,dt,time)=>to+(from-to)*Math.exp(-dt/time)

// When to breathe, how fast and how loud. `fright` comes from hits.
export class Breath{
  constructor(){this.tempo={tempo:1};this.reset()}
  reset(){
    this.worn=this.effort=this.fright=0
    this.time=this.due=null
    this.out=false
  }
  startle(power=1){this.fright=Math.min(1,this.fright+.35+.4*finite(power,1))}
  // Returns whether the mask is on.
  step(ear,player,t){
    const dt=limit(t-(this.time??t),0,.25)
    this.time=t
    this.fright=Math.max(0,this.fright-dt/9)
    if(!player?.mask){
      if(this.due!==null){this.worn=0;this.due=null;this.out=false}
      this.effort=ease(this.effort,this.fright,dt,2)
      return false
    }
    this.worn+=dt
    const {velocity:v}=player,pace=player.craft?0:Math.hypot(finite(v?.x),finite(v?.z))
    const running=player.flying?.45*limit((pace-26)/20,0,1):limit((pace-RUN)/4,0,1)
    const strain=Math.max(running,this.fright)
    this.effort=ease(this.effort,strain,dt,strain>this.effort?1.2:5)
    // The first breath comes after the straps and the valve.
    this.due??=t+.95
    if(t<this.due)return true
    const {effort}=this,fresh=limit((SETTLED-this.worn)/(SETTLED-NOTICED),0,1)
    this.tempo.tempo=(1+.55*effort)*random(.97,1.03)
    ear.play(this.out?'breathOut':'breathIn',null,(LEFT+(1-LEFT)*fresh)*(1+.8*effort)*random(.9,1.08),this.tempo)
    // A rest follows each breath out. Someone who runs does not rest.
    this.due=t+(this.out?1.35+1.45*(1-effort)*random(.8,1.2):1.28)/this.tempo.tempo
    this.out=!this.out
    return true
  }
}
