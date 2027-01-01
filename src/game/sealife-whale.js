import {vec} from './common.js'
import {openWater,surfaceAt} from './sealife-waters.js'

// One whale, far out where the water is wide. It breathes a few times, a column of
// spray over its back each time, then it arches, shows its flukes and is gone for
// more than a minute.
const {sin,cos,min,max,hypot,abs,PI}=Math
export const AWAY=0,BREATH=1,DIVE=2
// Where it can be met: the sound south of Meridian, and the open sea behind the airport.
const WATERS=[{x:1120,z:432,rx:250,rz:46},{x:0,z:1596,rx:1080,rz:26}]
const PACE=1.7,ROUND=12.5             // m/s, seconds from one breath to the next
const LOW=-6.5,BACK=-1.05             // metres of its spine, between two breaths and on top
const NEAR=120,WIDE=90                // metres from the player, and metres more
const LOST=300
// Who is heard. Not the animal itself: its `pitch` is the slope of its back, while that
// of a voice is how fast the recording runs, see audio-animals.js.
const VOICE={kind:'whale'}
const ease=x=>{x=min(1,max(0,x));return x*x*(3-2*x)}

export class Whale{
  constructor(sea){
    Object.assign(this,{sea,kind:'whale',alive:false,state:AWAY,quiet:12,due:0,left:0,clock:0,blown:false,rel:LOW,size:1,shade:1,one:3,
      x:0,y:0,z:0,vx:0,vy:0,vz:0,yaw:0,pitch:0,roll:0,beat:0,turn:0,bend:0,phase:0,way:1})
  }
  arrive(eye){
    const {sea}=this,{arena}=sea
    for(const w of WATERS){
      if(abs(eye.x-w.x)>w.rx+130||abs(eye.z-w.z)>w.rz+190||eye.y>150)continue
      const dice=arena.random,side=dice()<.5?-1:1,x=min(w.x+w.rx,max(w.x-w.rx,eye.x+side*(NEAR+WIDE*dice()))),z=w.z+(dice()-.5)*2*w.rz
      if(hypot(x-eye.x,z-eye.z)<NEAR*.6||!openWater(x,z,20))continue
      Object.assign(this,{alive:true,state:BREATH,x,z,way:-side,yaw:side>0?PI:0,left:3+Math.floor(dice()*3),clock:0,blown:false,rel:LOW,pitch:0,bend:0})
      return
    }
  }
  scare(x,z){
    if(this.state!==BREATH||hypot(this.x-x,this.z-z)>420)return 0
    this.state=DIVE
    this.clock=0
    this.quiet=this.sea.time+150
    return 1
  }
  step(dt,eye){
    const {sea}=this
    if(this.state===AWAY){
      if(sea.time<this.quiet||(this.due-=dt)>0)return
      this.due=1.3
      return this.arrive(eye)
    }
    if(hypot(eye.x-this.x,eye.z-this.z)>LOST)return this.leave(8)
    const level=surfaceAt(sea.arena,this.x,this.z),before=this.rel
    this.clock+=dt
    this.phase+=dt*1.3
    this.beat=.34*sin(this.phase)
    this.vx=cos(this.yaw)*PACE;this.vz=-sin(this.yaw)*PACE
    this.x+=this.vx*dt;this.z+=this.vz*dt
    if(this.state===BREATH)this.breathe(level)
    else this.dive()
    this.vy=(this.rel-before)/dt
    this.y=level+this.rel
  }
  breathe(level){
    // Up in four seconds, along the surface, and down again.
    const t=this.clock,up=ease(t/4.2)*(1-ease((t-6.2)/4)),slope=ease(t/2)*(1-ease((t-2.4)/2))-ease((t-6)/1.6)*(1-ease((t-8)/2.4))
    this.rel=LOW+(BACK-LOW)*up
    this.pitch=.3*slope
    this.bend=.34*up
    if(!this.blown&&t>3.7){
      this.blown=true
      const {sea}=this,p=vec(this.x+cos(this.yaw)*4.9,level+.25,this.z-sin(this.yaw)*4.9)
      sea.arena.emit?.('seaBlow',p,4.6)
      sea.arena.emit?.('animalCall',p,1,null,VOICE)
    }
    if(t<ROUND)return
    this.clock=0
    this.blown=false
    if(--this.left>0)return
    this.state=DIVE
    this.quiet=max(this.quiet,this.sea.time+60+50*this.sea.arena.random())
  }
  // The back goes round like a wheel, and at the end the tail stands over the water.
  dive(){
    const t=this.clock,up=ease(t/3.6),over=ease((t-2.8)/3.4),gone=ease((t-6.4)/4.5)
    this.rel=this.rel<BACK-.4&&t<3.6?this.rel+.03:BACK-.5*over-13*gone
    if(t<3.6)this.rel=LOW+(BACK-LOW)*up
    this.pitch=.24*up*(1-over)-.95*over
    this.bend=.9*ease((t-2)/2.2)*(1-.6*gone)
    this.beat=-.5*over
    if(t>11)this.leave(0)
  }
  leave(seconds){
    this.state=AWAY
    this.alive=false
    this.quiet=max(this.quiet,this.sea.time+seconds)
  }
}
