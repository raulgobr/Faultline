import {landAt} from './world.js'
import {surfaceAt} from './sealife-waters.js'
import {SHAPES} from './sealife-models.js'

// What a blast leaves on the water: fish on their sides, now and then a duck or a
// dolphin on its back. They drift for a minute, then they sink.
const {PI,sin,cos,min,abs}=Math
const MOST=28,STAYS=52,SINKS=.07      // bodies, seconds on the surface, m/s
const RAIN=9.81
const newBody=()=>({on:false,name:'silver',one:0,size:1,x:0,y:0,z:0,vx:0,vy:0,vz:0,yaw:0,pitch:0,roll:0,over:PI,low:0,
  beat:0,turn:0,bend:0,shade:1,phase:0,age:0,wait:0,wet:false})

export class Drift{
  constructor(sea){
    this.sea=sea
    this.bodies=Array.from({length:MOST},newBody)
    this.count=0
  }
  // The oldest makes room for a new one.
  free(){
    let best=this.bodies[0]
    for(const b of this.bodies){
      if(!b.on){this.count++;return b}
      if(b.age>best.age)best=b
    }
    return best
  }
  add(name,x,y,z,{size=1,one=0,yaw=0,shade=1,wait=0,vx=0,vy=0,vz=0}={}){
    const b=this.free(),dice=this.sea.arena.random
    Object.assign(b,{on:true,name,size,one,x,y,z,vx,vy,vz,yaw,shade,wait,wet:false,age:0,roll:0,pitch:0,phase:dice()*9})
    const fish=SHAPES[name].name==='fish'
    // A fish lies on its side, all others on their backs.
    b.over=(fish?PI*.5:PI)*(dice()<.5?-1:1)*(.93+.14*dice())
    b.low=fish?-.015:-.05*SHAPES[name].size.y
    b.beat=dice()*.4-.2;b.turn=dice()*.8-.4;b.bend=fish?0:.15+dice()*.3
    return b
  }
  step(dt){
    if(!this.count)return
    const {arena}=this.sea
    for(let i=0;i<MOST;i++){
      const b=this.bodies[i]
      if(!b.on||(b.wait-=dt)>0)continue
      b.age+=dt
      const level=surfaceAt(arena,b.x,b.z)+b.low
      if(level===-Infinity){this.drop(b);continue}   // the lake has gone
      b.roll+=(b.over-b.roll)*min(1,dt*2.2)
      if(b.y>level+.03&&!b.wet){
        b.vy-=RAIN*dt
        b.x+=b.vx*dt;b.y+=b.vy*dt;b.z+=b.vz*dt
        if(b.y<=level&&!landAt(b.x,b.z)){b.wet=true;this.sea.splash(b.x,b.z,level,.5+b.size*.3)}
        else if(b.y<0&&landAt(b.x,b.z))this.drop(b)
        continue
      }
      // Up from below at first, then it only goes along with the water.
      b.wet=true
      const sunk=Math.max(0,b.age-STAYS),want=level+sin(b.age*1.5+b.phase)*.02-sunk*SINKS
      b.y+=(want-b.y)*min(1,dt*(b.y<want?1.6:5))
      b.vx*=1-dt*.8;b.vz*=1-dt*.8
      b.x+=(b.vx+.05*cos(b.phase))*dt;b.z+=(b.vz+.05*sin(b.phase))*dt
      b.yaw+=.03*sin(b.phase*3)*dt
      if(sunk*SINKS>abs(SHAPES[b.name].r)*b.size+.15)this.drop(b)
    }
  }
  drop(b){b.on=false;this.count--}
  clear(){for(const b of this.bodies)b.on=false;this.count=0}
}
