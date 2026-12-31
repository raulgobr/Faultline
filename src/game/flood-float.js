import {vec,quat,clamp} from './common.js'
import {pavement} from './crowd-routing.js'
import {abandonCar,retireDriver} from './drivers.js'
import {inView} from './spawn-sight.js'

// What the water carries off. Near the player cars and light things of the
// street become bodies of the solver: lift, drag and a righting moment act on
// them, the solver does the walls and the pile-ups at the corners. Farther away
// cars drift on the surface without any body, which costs next to nothing.
const NEAR=112,SIGHT=330,LIGHT_REACH=74
const MOST_CARS=30,MOST_LIGHT=18
// Things of the street that float, and up to what mass.
const LIGHT=new Set(['bin','newsbox','bags','cone','barrier','cafe','vendor','picnic','rack','bench','forecourt bin','forecourt goods'])
const HEAVIEST=.3
// A body displaces this share of its box. Tanks take in water at once.
const FULLNESS=.75,OPEN={tank:.35,apc:.6}
const GRAVITY=9.81
const LOOKS=8             // cars are looked at once in so many steps, things in LOOKS*12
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
    this.clock=0
  }
  begin(){
    this.clock=0
    this.cars=this.light=0
  }
  // Everything stays where it is. What lies far away and out of sight is
  // cleared little by little, and the traffic finds its way again.
  end(){
    for(const d of this.drifting)this.beach(d)
    for(const {car} of this.drifting)this.stranded.push(car)
    for(const car of this.arena.cars)if(car.active&&car.floated!==undefined)this.stranded.push(car)
    this.drifting.length=0
  }
  dispose(){
    this.drifting.length=this.stranded.length=0
  }

  step(dt){
    const {arena}=this
    this.clock++
    this.embark()
    this.count()
    let i=0
    for(const o of arena.active)if((i+++this.clock&1)===0&&!(o.rubble||o.kind==='section'||o===arena.held))this.push(o,dt*2)
    if(this.clock%3===0)for(let k=this.drifting.length-1;k>=0;k--)this.drift(k,dt*3)
  }
  count(){
    this.cars=this.light=0
    for(const o of this.arena.active)if(o.vehicle)this.cars++
    else if(o.floated)this.light++
  }

  // Some of the cars and things at a time.
  embark(){
    const {arena,clock}=this,{cars,objects}=arena,eye=arena.viewer??this.flood.origin
    for(let i=clock%LOOKS;i<cars.length;i+=LOOKS)this.take(cars[i],eye)
    const units=arena.response?.units??none
    if(clock%LOOKS===0)for(let i=0;i<units.length;i++)this.loosen(units[i])
    for(let i=clock%(LOOKS*12);i<objects.length;i+=LOOKS*12){
      const o=objects[i]
      if(this.light>=MOST_LIGHT)break
      if(o.active||!LIGHT.has(o.kind))continue
      const x=o.p.x-eye.x,z=o.p.z-eye.z
      if(x*x+z*z>LIGHT_REACH*LIGHT_REACH||this.flood.levelAt(o.p.x,o.p.z)<o.p.y)continue
      arena.activate(o)
      if(!(o.mass<HEAVIEST))continue
      o.floated=o.unpaid=true
      this.light++
    }
  }
  take(car,eye){
    if(!car||car.active||car.drift||!car.body||car.pile||car===this.arena.held)return
    const {p}=car,x=p.x-eye.x,z=p.z-eye.z,d2=x*x+z*z
    if(d2>SIGHT*SIGHT)return
    const low=p.y-car.s.y*.5
    if(this.flood.levelAt(p.x,p.z)-low<draftOf(car)*.9)return
    this.leave(car,d2<NEAR*NEAR)
    if(d2<NEAR*NEAR&&this.cars<MOST_CARS)return this.launch(car,0,0)
    Object.assign(car,{speed:0,velocity:0,accel:0,abandoned:true,turn:null,nerve:null})
    car.drift={car,x:0,z:0,rest:low-pavement(p.x,p.z,this.arena.craters),yaw:yawOf(car.q),since:this.flood.time}
    this.drifting.push(car.drift)
  }
  // Whoever sits in it climbs out while there is time.
  leave(car,seen){
    if(car.occupied&&!(seen&&abandonCar(this.arena,car,car.p)))retireDriver(this.arena,car)
  }
  launch(car,vx,vz){
    this.arena.activate(car)
    if(!car.active)return
    car.drift=null
    car.body.setLinvel(speed.set(vx,0,vz),true)
    this.cars++
  }
  // Police, medics and soldiers lose their vehicle to the water like everybody
  // else: from then on it is a body that a crew can still hold on to.
  loosen(u){
    if(u.active||!u.body||u.aboard||u.failing||u.hp<=0||AIR.has(u.kind))return
    const {p,s}=u,low=p.y-s.y*.5,deep=this.flood.levelAt(p.x,p.z)-low
    if(deep<Math.min(draftOf(u)*.8,1.7))return
    this.arena.activate(u)
    if(!u.active)return
    u.body.setLinvel(u.v,true)
    u.floated=u.unpaid=u.dislodged=true
    u.route=null
    u.stopped=u.reversing=false
  }

  // Lift, drag and the moment that turns the roof up again.
  push(o,dt){
    const {flood}=this,{p,s,body}=o
    if(!body||o.kind==='falling')return
    const level=flood.levelAt(p.x,p.z),half=s.y*.5,deep=level-p.y+half
    if(deep<=.05)return
    // Whatever lies in the water was not set in motion by the player.
    if(o!==this.arena.held)o.unpaid=true
    if(o.vehicle)this.soak(o)
    const v=body.linvel(),draft=Math.min(draftOf(o,o.vehicle?clamp((flood.time-o.floated)/60,0,.5):0),s.y*3)
    flood.flowAt(p.x,p.z,flow)
    const area=Math.min(deep,s.y)*(s.x+s.z)*.5,rx=flow.x-v.x,rz=flow.z-v.z,rel=Math.hypot(rx,rz)
    const drag=.55*area/Math.max(o.mass,.03)*rel
    // Whatever stands firm may fall asleep.
    if(body.isSleeping()&&deep<draft*.92&&drag*rel<3.2)return
    const share=drag*dt/(1+drag*dt),swims=deep>=draft*.92
    const lift=Math.min(24,GRAVITY*deep/draft)*Math.min(1,deep/.3)
    speed.set(v.x+rx*share,v.y+(lift-v.y*(swims?2.6:1.2))*dt,v.z+rz*share)
    if(speed.y>4.5)speed.y=4.5
    body.setLinvel(speed,true)
    if(swims)this.trim(o,dt,rel)
  }
  // `floated` is when a car got into the water. No fuse burns there.
  soak(car){
    car.fuse=undefined
    if(car.floated===undefined){
      car.floated=this.flood.time
      this.leave(car,true)
    }
  }
  trim(o,dt,rel){
    const {x,y,z,w}=o.q,a=o.body.angvel(),t=this.flood.time+(o.serial??o.p.x)*.7
    // The up axis of the body, and how far it leans.
    const ux=2*(x*y-w*z),uz=2*(y*z+w*x),keep=Math.exp(-1.3*dt),right=wheeled(o)?5.5:3
    spin.set((a.x-uz*right*dt+Math.sin(t*1.1)*.24*dt)*keep,(a.y+Math.sin(t*.37)*(.25+.12*rel)*dt)*keep,(a.z+ux*right*dt+Math.sin(t*.9+2)*.24*dt)*keep)
    o.body.setAngvel(spin,true)
  }

  // Far away: with the current, never through a wall.
  drift(k,dt){
    const {arena,flood}=this,d=this.drifting[k],{car}=d,{p,s}=car
    if(car.active||!car.body||!arena.cars.includes(car)){
      car.drift=null
      this.drifting.splice(k,1)
      return
    }
    const eye=arena.viewer??flood.origin,x=p.x-eye.x,z=p.z-eye.z
    const deep=flood.levelAt(p.x,p.z)-pavement(p.x,p.z,arena.craters),draft=draftOf(car,.3)
    if(deep<draft){
      if(d.wet)this.beach(d)
      return
    }
    d.wet=true
    if(x*x+z*z<NEAR*NEAR*.9&&this.cars<MOST_CARS){
      this.drifting.splice(k,1)
      this.launch(car,d.x,d.z)
      return
    }
    flood.flowAt(p.x,p.z,flow)
    const share=1-Math.exp(-.9*dt)
    d.x+=(flow.x*.9-d.x)*share
    d.z+=(flow.z*.9-d.z)*share
    if(flood.field.inside(p.x+d.x*dt+Math.sign(d.x)*4,p.z))d.x=0
    if(flood.field.inside(p.x,p.z+d.z*dt+Math.sign(d.z)*4))d.z=0
    p.x+=d.x*dt
    p.z+=d.z*dt
    d.yaw+=dt*.11*Math.sin(flood.time*.21+car.modelId)
    const t=flood.time*1.1+car.modelId
    p.y+=clamp(flood.levelAt(p.x,p.z)-draft+s.y*.5-p.y,-1.6*dt,4*dt)
    lay(car.q,d.yaw,.035*Math.sin(t),.045*Math.sin(t*.83+1))
  }
  // Aground again, on its wheels.
  beach(d){
    const {car}=d,{p,s}=car
    d.wet=false
    d.x=d.z=0
    p.y=pavement(p.x,p.z,this.arena.craters)+d.rest+s.y*.5
    lay(car.q,d.yaw,0,0)
  }

  // Once a second, long after the water has gone.
  tidy(){
    const {arena,stranded}=this,car=stranded.at(-1)
    if(!car)return
    stranded.pop()
    if(car.drift)car.drift=null
    if(!car.body||!arena.cars.includes(car))return
    const eye=arena.viewer,x=car.p.x-(eye?.x??0),z=car.p.z-(eye?.z??0)
    if(x*x+z*z>150*150&&!inView(arena,car.p,car.p.y+.6,car))arena.remove(car)
    else stranded.unshift(car)
  }
}
const AIR=new Set(['helicopter','fighter'])
const yawOf=q=>Math.atan2(2*(q.w*q.y+q.x*q.z),1-2*(q.y*q.y+q.x*q.x))
// Heading, pitch and roll, without a detour over Euler angles.
function lay(q,yaw,pitch,roll){
  q.set(0,Math.sin(yaw*.5),0,Math.cos(yaw*.5))
  turn.set(Math.sin(pitch*.5),0,Math.sin(roll*.5),1).normalize()
  q.multiply(turn)
}
