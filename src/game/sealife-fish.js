import {isSalty,openWater,surfaceAt} from './sealife-waters.js'

// Fish. One jumps now and then where the player looks at the water, a school glints
// below the surface beside a quay, and a blast in the water brings some of them up.
const {sin,cos,min,atan2,PI}=Math
const TAU=PI*2,G=9.81
const MOST=5,NEAR=10,WIDE=26          // jumpers, metres from the player, and metres more
const EVERY=[2.2,7]                   // seconds between two looks, and between two jumps
const SCHOOL=4.6,STAYS=70             // metres, seconds
const STUNNED=9,PAUSE=.7             // fish at most, seconds
const jumper=()=>({on:false,name:'silver',one:0,size:1,x:0,y:0,z:0,vx:0,vy:0,vz:0,yaw:0,pitch:0,roll:0,beat:0,turn:0,bend:0,shade:1,age:0,hops:0,level:0})

export class Fish{
  constructor(sea){
    Object.assign(this,{sea,jumpers:Array.from({length:MOST},jumper),active:0,due:2,tries:0,struck:0,
      school:{x:0,z:0,shown:0,till:-1,yaw:0}})
  }
  step(dt,eye){
    const {sea}=this
    if((this.due-=dt)<=0)this.due=this.look(eye)?EVERY[1]*(.5+sea.arena.random()):EVERY[0]
    if(this.active)for(let i=0;i<MOST;i++)if(this.jumpers[i].on)this.fly(this.jumpers[i],dt)
    const s=this.school
    if(s.till>0){
      const there=sea.time<s.till&&(s.x-eye.x)**2+(s.z-eye.z)**2<70**2
      s.shown=there?min(1,s.shown+dt*.25):s.shown-dt*.5
      s.yaw+=dt*.07
      s.x+=cos(s.yaw)*.14*dt;s.z+=sin(s.yaw)*.14*dt
      if(s.shown<=0){s.shown=0;s.till=-1}
    }
  }
  // Is there water near the player? No dice until there is.
  look(eye){
    const a=this.tries++*2.39996,d=NEAR+(this.tries*7)%WIDE,x=eye.x+cos(a)*d,z=eye.z+sin(a)*d
    if(!openWater(x,z,2.2))return false
    const {arena}=this.sea,level=surfaceAt(arena,x,z),dice=arena.random
    if(eye.y-level>34)return false
    this.jump(x,z,level,dice()<.3?2:0)
    if(this.school.till<0&&openWater(x,z,SCHOOL*.7))Object.assign(this.school,{x,z,shown:.01,till:this.sea.time+STAYS*(.6+.7*dice()),yaw:dice()*TAU})
    return true
  }
  jump(x,z,level,hops=0,yaw=null){
    const f=this.jumpers.find(a=>!a.on),dice=this.sea.arena.random
    if(!f)return
    const a=yaw??dice()*TAU,v=1.1+dice()*1.3
    Object.assign(f,{on:true,name:isSalty(z)?'silver':'trout',one:dice()*16|0,size:.55+.45*dice(),shade:.9+.15*dice(),x,z,y:level-.15,level,
      vx:cos(a)*v,vz:-sin(a)*v,vy:2.7+dice()*1.3,yaw:a,age:0,hops})
    this.active++
  }
  fly(f,dt){
    f.age+=dt
    f.vy-=G*dt
    f.x+=f.vx*dt;f.y+=f.vy*dt;f.z+=f.vz*dt
    f.pitch=atan2(f.vy,2.2)
    f.roll=sin(f.age*9)*.5
    f.beat=sin(f.age*46)*.8
    f.turn=sin(f.age*23+1)*.4
    if(f.vy>0||f.y>f.level-.1)return
    f.on=false
    this.active--
    this.sea.splash(f.x,f.z,f.level,.42)
    if(f.hops)this.jump(f.x+f.vx*.25,f.z+f.vz*.25,f.level,f.hops-1,f.yaw)
  }
  // A blast in the water, r metres wide.
  stun(x,z,r){
    // A bridge that comes down piece by piece is one blow to them.
    if(this.sea.time<this.struck)return
    this.struck=this.sea.time+PAUSE
    const {arena,drift}=this.sea,dice=arena.random,level=surfaceAt(arena,x,z),name=isSalty(z)?'silver':'trout'
    for(let n=min(STUNNED,2+Math.floor(r*.8));n>0;n--){
      const a=dice()*TAU,d=r*(.25+.95*dice()),px=x+cos(a)*d,pz=z+sin(a)*d
      if(openWater(px,pz,.6))drift.add(name,px,level-.5,pz,{size:.5+.55*dice(),one:dice()*16|0,yaw:dice()*TAU,wait:.7+dice()*3.6,shade:.95+.1*dice()})
    }
    this.school.till=min(this.school.till,this.sea.time)
  }
}
