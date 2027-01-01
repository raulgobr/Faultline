import {vec,quat} from './common.js'
import {NATURE_OF,RIGS,COATS} from './livestock-kinds.js'
import {newStance,facing} from './livestock-rig.js'
import {stride} from './livestock-poses.js'

const {sin,cos,atan2,abs,min,max,sqrt,PI}=Math
export const wrap=a=>a>PI?a-2*PI:a<-PI?a+2*PI:a
// A stream of numbers of our own: the city's own dice stay as they are.
export function dice(seed){
  let a=seed>>>0
  const roll=()=>{
    a=a+0x6d2b79f5|0
    let t=Math.imul(a^a>>>15,1|a)
    t=t+Math.imul(t^t>>>7,61|t)^t
    return ((t^t>>>14)>>>0)/4294967296
  }
  return {roll,range:(lo,hi)=>lo+(hi-lo)*roll(),pick:list=>list[Math.floor(roll()*list.length)]}
}
const jitter=(color,k)=>[16,8,0].reduce((n,s)=>n|min(255,max(0,Math.round((color>>s&255)*k)))<<s,0)
const DOGS=new Set(['collie','labrador','terrier'])
const TURN={cow:1.5,horse:2.1,sheep:3,goat:3.2,collie:5,labrador:4.4,terrier:5.5,cat:6,hen:6,rooster:6}
let serial=0

// One animal: where it is, what its legs do, and what it wants. It costs nothing
// until its herd wakes it. `list` of the system holds all of them.
export class Animal{
  constructor(kind,{x,z,yaw,coat,luck,bells=false}){
    const coats=COATS[kind],[color,row]=coats[(coat??serial)%coats.length]
    this.id=serial++
    this.kind=kind
    // The sound of the city knows voices by such words.
    this.species=DOGS.has(kind)?'dog':kind
    this.rig=RIGS[kind]
    this.nature=NATURE_OF[kind]
    this.size=luck.range(.93,1.06)
    this.color=jitter(color,luck.range(.86,1.07))
    this.row=row
    this.bells=bells
    this.p=vec(x,0,z)
    this.q=quat()
    this.yaw=this.heading=yaw
    this.v=this.want=0
    this.stance=newStance()
    this.stance.phase=luck.roll()
    this.round=1
    // What the head and the body ease to.
    this.down=this.lie=this.sit=this.look=this.nod=this.raise=this.chew=0
    this.state='graze'
    this.until=0
    this.gx=x
    this.gz=z
    this.fear=0
    this.pt=0             // until when it pushes through a fence
    this.out=false        // has left its pasture
    this.loose=null       // the body of the solver while it tumbles
    this.dead=false
    this.tick=serial*5%13
    this.wag=luck.range(0,6)
    this.parts=null
  }
  // Goes to a place at a speed.
  go(x,z,speed){
    this.gx=x
    this.gz=z
    this.want=speed
    this.heading=atan2(this.p.x-x,this.p.z-z)
  }
  stop(){this.want=0}
  turnTo(x,z){this.heading=atan2(this.p.x-x,this.p.z-z)}
  // Where another thing lies as seen from its nose: 0 ahead, left positive.
  bearing(x,z){return wrap(atan2(this.p.x-x,this.p.z-z)-this.yaw)}
  away(x,z){const u=this.p.x-x,v=this.p.z-z;return sqrt(u*u+v*v)}
}

const ease=(from,to,k)=>from+(to-from)*k
// Moves an animal by `dt` seconds. `ground(x,z)` is the height of the land.
export function advance(a,dt,time,ground){
  const {p,stance:s,nature}=a,lying=s.lie>.12||s.sit>.3,want=lying?0:a.want
  const push=want>a.v?nature.run*.75:nature.run*1.5
  a.v+=max(-push*dt,min(push*dt,want-a.v))
  const off=wrap(a.heading-a.yaw),most=TURN[a.kind]*(.35+.65*min(1,a.v/nature.walk+(want===0&&abs(off)>.5&&!lying?.3:0)))*dt
  if(a.v>.02||abs(off)>.45&&!lying)a.yaw=wrap(a.yaw+max(-most,min(most,off)))
  if(a.v>.01){
    const u=sin(a.yaw),w=cos(a.yaw)
    // Nobody runs sideways: a sharp turn takes speed away.
    const v=a.v*(1-.45*min(1,abs(off)))
    p.x-=u*v*dt
    p.z-=w*v*dt
    const round=stride(s,a.kind,v)*a.size
    s.phase=(s.phase+v*dt/round)%1
  }else{
    s.reach*=1-min(1,dt*6)
    s.lift*=1-min(1,dt*6)
    s.bob=s.rock=0
  }
  // The feet of the new gait come in by and by.
  for(let i=0;i<4;i++){
    const d=((s.gait??NO).off[i]-s.off[i]+1.5)%1-.5
    s.off[i]=(s.off[i]+d*min(1,dt*7)+1)%1
  }
  // Hens flutter up, and who jumps from a roof comes down.
  if(a.rig.bird)a.flap=a.fear>.3&&a.v>1.2?1:0
  if(a.drop>0){a.fell=(a.fell||0)+14*dt;a.drop=max(0,a.drop-a.fell*dt)}else a.fell=0
  const up=a.flap?max(0,sin(time*4.1+a.id*1.7))*.75*min(1,a.fear*1.6):0,h=ground(p.x,p.z)+(a.drop||0)+up
  p.y+=(h-p.y)*(abs(h-p.y)>.6?1:min(1,dt*14))
  if((a.tick&3)===0){
    const l=a.rig.long*.38,u=sin(a.yaw)*l,w=cos(a.yaw)*l
    a.slope=max(-.6,min(.6,atan2(ground(p.x-u,p.z-w)-ground(p.x+u,p.z+w),2*l)))
  }
  settle(a,dt,time)
  facing(a.q,a.yaw)
}
const NO={off:[.25,.75,0,.5]}
// Head, ears, tail and jaw. They move while the rest of it stands.
export function settle(a,dt,time){
  const s=a.stance,k=min(1,dt*3.2),slow=min(1,dt*1.5),t=time+a.wag
  s.slope=ease(s.slope,a.slope||0,min(1,dt*5))
  s.down=ease(s.down,a.v>a.nature.walk*1.3?0:a.down,k)
  s.lie=max(0,min(1,s.lie+max(-dt*.55,min(dt*.42,a.lie-s.lie))))
  s.sit=max(0,min(1,s.sit+max(-dt*2.2,min(dt*1.8,a.sit-s.sit))))
  s.look=ease(s.look,max(-1.25,min(1.25,a.look)),k)
  s.nod=ease(s.nod,a.nod+(a.v>.3?.05*sin(s.phase*4*PI):0),k)
  s.raise=ease(s.raise,a.raise,k)
  // Grass is torn off and ground between the teeth, then nothing for a while.
  const chewing=a.chew>0&&(t%11<8)
  s.chew=ease(s.chew,chewing?.5+.5*sin(t*(a.down>.5?9:6.5)):0,min(1,dt*14))
  s.ears=ease(s.ears,a.fear>.2?-.9:sin(t*.7)>.93?sin(t*22)*.8:0,min(1,dt*10))
  // The tail swings at flies, a dog's with joy.
  const joy=a.joy||0
  s.wag=joy>0?sin(t*(9+6*joy))*(.35+.6*joy):sin(t*.45)>.55?sin(t*4.2)*.55:ease(s.wag,0,slow)
  s.flap=ease(s.flap,a.flap||0,min(1,dt*9))
}
