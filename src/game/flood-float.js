import {vec,quat,clamp} from './common.js'
import {gravity} from './gravity.js'
import {onLand} from './world.js'
import {pavement} from './crowd-routing.js'
import {abandonCar,retireDriver} from './drivers.js'
import {inView} from './spawn-sight.js'

// What the water carries off. Near the player cars and light things of the
// street become bodies of the solver: lift, drag and a righting moment act on
// them, the solver does the walls and the pile-ups at the corners. Farther away
// cars drift on the surface without any body, which costs next to nothing.
const SIGHT=300           // metres within which cars drift at all
const STILL=100           // beyond this a body that swims is put to sleep where it is
const LIGHT_REACH=60,MOST_LIGHT=18
// How many cars may be bodies, for one that is so far away: the nearest go first.
const roomFor=d2=>d2<26*26?24:d2<45*45?18:d2<75*75?10:0
const LAUNCHES=2          // new bodies in one step, or a full street makes it stutter
// Things of the street that float, and up to what mass.
const LIGHT=new Set(['bin','newsbox','bags','cone','barrier','cafe','vendor','picnic','rack','bench','forecourt bin','forecourt goods'])
const HEAVIEST=.3
// A body displaces this share of its box. Tanks take in water at once.
const FULLNESS=.45,OPEN={tank:.35,apc:.6}
const LOOKS=8             // cars are looked at once in so many steps, things in LOOKS*12
const TURNS=3,IDLE=24     // steps between two pushes, for what moves and what lies still
const AIR=new Set(['helicopter','fighter'])
const none=[]
const flow=vec(),spin=vec(),speed=vec(),turn=quat()

// How deep a thing lies in the water once it swims.
export function draftOf(o,soaked=0){
  const full=o.mass/(o.s.x*o.s.z*FULLNESS*(OPEN[o.kind]??1))
  return (o.vehicle||o.military?.24:0)+full*(1+soaked)
}
const wheeled=o=>o.vehicle||o.military

export class Floats{
  constructor(flood){
    this.flood=flood
    this.arena=flood.arena
    this.drifting=[]
    this.stranded=[]
    this.begin()
  }
  begin(){
    this.clock=this.cars=this.light=this.quota=0
    this.sinks=false
  }
  // Everything stays where it is. What lies far away and out of sight is
  // cleared little by little, and the traffic finds its way again.
  end(){
    const {arena,drifting,stranded}=this
    this.wake()
    for(const d of drifting){
      d.car.drift=null
      // Out in the harbour a car goes down, on land it stands on its wheels.
      if(onLand(d.car.p.x,d.car.p.z)){
        this.beach(d)
        stranded.push(d.car)
      }else if(d.car.body)arena.activate(d.car)
    }
    for(const o of arena.active)if(o.floated!==undefined){
      if(o.vehicle)stranded.push(o)
      o.floated=undefined
    }
    drifting.length=0
  }
  dispose(){this.drifting.length=this.stranded.length=0}

  step(dt){
    const {arena,clock}=this,eye=arena.viewer??this.flood.origin
    this.clock++
    this.quota=LAUNCHES
    if(!this.sinks&&this.flood.phase==='draining'){
      this.sinks=true
      this.wake()
    }
    this.count()
    this.embark(eye)
    let i=0
    for(const o of arena.active){
      if((++i+clock)%(o.resting?IDLE:TURNS))continue
      if(o.body&&!o.rubble&&!o.submerged&&o.kind!=='section'&&o!==arena.held)this.push(o,dt*TURNS,eye)
    }
    this.slide(dt,eye)
  }
  // Only what moves costs anything.
  count(){
    this.cars=this.light=0
    for(const o of this.arena.active)if(!o.resting){
      if(o.vehicle)this.cars++
      else if(o.floated!==undefined)this.light++
    }
  }
  // Bodies that were put to sleep in the water must not hang in the air.
  wake(){
    for(const o of this.arena.active)if(o.hung){
      o.hung=false
      o.body?.wakeUp()
    }
  }

  // Some of the cars and things at a time.
  embark(eye){
    const {arena,clock}=this,{cars,objects}=arena,units=arena.response?.units??none
    for(let i=clock%LOOKS;i<cars.length;i+=LOOKS)this.take(cars[i],eye)
    if(clock%LOOKS===0)for(let i=0;i<units.length;i++)this.loosen(units[i])
    for(let i=clock%(LOOKS*12);i<objects.length&&this.light<MOST_LIGHT;i+=LOOKS*12){
      const o=objects[i]
      if(o.active||!LIGHT.has(o.kind))continue
      const x=o.p.x-eye.x,z=o.p.z-eye.z
      if(x*x+z*z>LIGHT_REACH*LIGHT_REACH||this.flood.levelAt(o.p.x,o.p.z)<o.p.y)continue
      arena.activate(o)
      o.unpaid=true
      if(!(o.mass<HEAVIEST))continue
      o.floated=this.flood.time
      this.light++
    }
  }
  take(car,eye){
    if(!car||car.active||car.drift||!car.body||car.pile)return
    const {p}=car,x=p.x-eye.x,z=p.z-eye.z,d2=x*x+z*z
    if(d2>SIGHT*SIGHT)return
    const low=p.y-car.s.y*.5
    if(this.flood.levelAt(p.x,p.z)-low<draftOf(car)*.9)return
    if(this.cars<roomFor(d2)){
      if(this.quota>0)this.launch(car,0,0,true)
      return
    }
    this.leave(car,false)
    Object.assign(car,{speed:0,velocity:0,accel:0,abandoned:true,unpaid:true,turn:null,nerve:null})
    car.drift={car,x:0,y:0,z:0,rest:low-pavement(p.x,p.z,this.arena.craters),yaw:yawOf(car.q),wet:true}
    this.drifting.push(car.drift)
  }
  // Whoever sits in it climbs out while there is time.
  leave(car,seen){
    if(car.occupied&&!(seen&&abandonCar(this.arena,car,car.p)))retireDriver(this.arena,car)
  }
  launch(car,vx,vz,seen){
    this.quota--
    this.leave(car,seen)
    this.arena.activate(car)
    car.drift=null
    if(!car.active)return
    car.unpaid=true
    car.body.setLinvel(speed.set(vx,0,vz),true)
    this.cars++
  }
  // Police, medics and soldiers lose their vehicle to the water like everybody
  // else: from then on it is a body that a crew can still hold on to.
  loosen(u){
    if(u.active||!u.body||u.aboard||u.failing||u.hp<=0||AIR.has(u.kind))return
    const {p,s}=u,low=p.y-s.y*.5,deep=this.flood.levelAt(p.x,p.z)-low
    if(deep<Math.min(draftOf(u)*.8,u.kind==='tank'?2.6:1.7))return
    this.arena.activate(u)
    if(!u.active)return
    u.body.setLinvel(u.v,true)
    u.floated=this.flood.time
    u.unpaid=u.dislodged=true
    u.route=null
    u.stopped=u.reversing=false
  }

  // Lift, drag and the moment that turns the roof up again.
  push(o,dt,eye){
    const {flood}=this,{p,s,body}=o
    if(o.kind==='falling')return
    const level=flood.levelAt(p.x,p.z),deep=level-p.y+s.y*.5
    if(deep<=.05)return
    // Whatever lies in the water was not set in motion by the player.
    o.unpaid=true
    if(o.vehicle)this.soak(o)
    const x=p.x-eye.x,z=p.z-eye.z,floats=o.floated!==undefined
    if(x*x+z*z>STILL*STILL&&!this.sinks){
      if(floats&&!o.resting){
        o.hung=true
        body.sleep()
      }
      return
    }
    const v=body.linvel(),wet=Math.min(deep,s.y)
    const draft=Math.min(draftOf(o,o.vehicle?clamp((flood.time-o.floated)/60,0,.5):0),s.y*3)
    flood.current(p.x,p.z,flow)
    const area=wet*(s.x+s.z)*.5,rx=flow.x-v.x,rz=flow.z-v.z,rel=Math.hypot(rx,rz)
    const drag=.55*area/Math.max(o.mass,.03)*rel,swims=wet>=draft*.92
    // Whatever stands firm may fall asleep.
    if(o.resting&&!o.hung&&!swims&&drag*rel<3.2)return
    o.hung=false
    const share=drag*dt/(1+drag*dt)
    const lift=Math.min(24,gravity*wet/draft)*Math.min(1,deep/.3)
    speed.set(v.x+rx*share,v.y+(lift-v.y*(swims?2.6:1.2))*dt,v.z+rz*share)
    if(speed.y>4.5)speed.y=4.5
    body.setLinvel(speed,true)
    if(swims)this.trim(o,dt,rel)
  }
  // `floated` is when a thing got into the water. No fuse burns there.
  soak(car){
    car.fuse=undefined
    if(car.floated!==undefined)return
    car.floated=this.flood.time
    this.leave(car,true)
  }
  trim(o,dt,rel){
    const {x,y,z,w}=o.q,a=o.body.angvel(),t=this.flood.time+(o.serial??o.p.x)*.7
    // The up axis of the body, and how far it leans.
    const ux=2*(x*y-w*z),uz=2*(y*z+w*x),keep=Math.exp(-1.3*dt),right=wheeled(o)?5.5:3
    spin.set((a.x-uz*right*dt+Math.sin(t*1.1)*.24*dt)*keep,(a.y+Math.sin(t*.37)*(.25+.12*rel)*dt)*keep,(a.z+ux*right*dt+Math.sin(t*.9+2)*.24*dt)*keep)
    o.body.setAngvel(spin,true)
  }

  // Far away: with the current, never through a wall. The water is asked now
  // and then, in between they just slide on.
  slide(dt,eye){
    const {drifting,clock}=this
    for(let k=drifting.length-1;k>=0;k--){
      const d=drifting[k]
      if((k+clock)%LOOKS===0&&!this.steer(d,dt*LOOKS,eye)){
        d.car.drift=null
        drifting[k]=drifting[drifting.length-1]
        drifting.pop()
        continue
      }
      if(!d.wet)continue
      const {p}=d.car
      p.x+=d.x*dt
      p.y+=d.y*dt
      p.z+=d.z*dt
    }
  }
  // False for one that does not drift any longer.
  steer(d,dt,eye){
    const {arena,flood}=this,{car}=d,{p,s}=car
    if(car.active||!car.body)return false
    const level=flood.levelAt(p.x,p.z),dry=onLand(p.x,p.z),draft=draftOf(car,.3)
    if(dry&&level-pavement(p.x,p.z,arena.craters)<draft){
      if(d.wet)this.beach(d)
      return true
    }
    d.wet=true
    const x=p.x-eye.x,z=p.z-eye.z
    if(this.quota>0&&this.cars<roomFor(x*x+z*z)){
      this.launch(car,d.x,d.z,false)
      return false
    }
    flood.current(p.x,p.z,flow)
    const share=1-Math.exp(-.9*dt),{field}=flood
    d.x+=(flow.x*.9-d.x)*share
    d.z+=(flow.z*.9-d.z)*share
    if(field.inside(p.x+d.x*dt+Math.sign(d.x)*4,p.z))d.x=0
    if(field.inside(p.x,p.z+d.z*dt+Math.sign(d.z)*4))d.z=0
    d.y=clamp((level-draft+s.y*.5-p.y)/dt,-1.6,4)
    d.yaw+=dt*.11*Math.sin(flood.time*.21+car.modelId)
    const t=flood.time*1.1+car.modelId
    lay(car.q,d.yaw,.035*Math.sin(t),.045*Math.sin(t*.83+1))
    return true
  }
  // Aground again, on its wheels.
  beach(d){
    const {car}=d,{p,s}=car
    d.wet=false
    d.x=d.y=d.z=0
    p.y=pavement(p.x,p.z,this.arena.craters)+d.rest+s.y*.5
    lay(car.q,d.yaw,0,0)
  }

  // Once a second, long after the water has gone.
  tidy(){
    const {arena,stranded}=this,car=stranded.pop()
    if(!car?.body||!arena.cars.includes(car))return
    const eye=arena.viewer,x=car.p.x-(eye?.x??0),z=car.p.z-(eye?.z??0)
    if(x*x+z*z>150*150&&!inView(arena,car.p,car.p.y+.6,car))arena.remove(car)
    else stranded.unshift(car)
  }
}
const yawOf=q=>Math.atan2(2*(q.w*q.y+q.x*q.z),1-2*(q.y*q.y+q.x*q.x))
// Heading, pitch and roll, without a detour over Euler angles.
function lay(q,yaw,pitch,roll){
  q.set(0,Math.sin(yaw*.5),0,Math.cos(yaw*.5))
  turn.set(Math.sin(pitch*.5),0,Math.sin(roll*.5),1).normalize()
  q.multiply(turn)
}
