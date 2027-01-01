import {UP,clamp,rot} from './common.js'
import {carOf} from './traffic.js'
import {join} from './newcomers.js'
import {follow} from './road-course.js'
import {RAMP} from './ramp-boxes.js'
import {LOOKS} from './ramp-vehicles.js'
import {FLOOR,figures} from './ramp-plan.js'
import {bendAt,onWay} from './ramp-path.js'

// Everybody who drives on the apron. A unit is an ordinary car of the city that is led
// along a way instead of a lane. As soon as something hits it, it is on its own like any
// other car, and the fleet lets go of it.
//   unit  {car,kind,moves,way,s,goal,v,top,tail,wait,lift,liftTo,stand}
//   moves what it still has to do: {way,from,to,top}. From a larger to a smaller place on
//         a way it reverses.
//   tail  what it pulls: units that follow on the same way
const GAIN=1.3,BRAKE=2.6,SIDEWAYS=1.5   // m/s²
const PATIENCE=7,PASSES=5               // seconds before somebody squeezes past, and for how long
const LOOK=[1.6,4.2,8,13]               // metres in front of the bumper that are looked at
const TURNS=4                           // everybody looks ahead every so many steps
let serial=0
const a={x:0,z:0},b={x:0,z:0}
export const yawTo=(from,to)=>Math.atan2(from.x-to.x,from.z-to.z)

// Is this place under a vehicle, or so close that one would touch it? The heading of an
// upright box is all that counts.
function covers({p,q,s},x,z,wide){
  const dx=x-p.x,dz=z-p.z
  if(dx*dx+dz*dz>64+s.z*s.z*.25)return false
  const sin=2*q.y*q.w,cos=1-2*q.y*q.y
  return Math.abs(dx*cos-dz*sin)<s.x*.5+wide&&Math.abs(dx*sin+dz*cos)<s.z*.5+.8
}

export class Fleet{
  constructor(arena){
    this.arena=arena
    this.units=[]
    // Hit, stolen or burnt out, and still to be seen with everything that is on them.
    this.strays=[]
    this.tick=0
    this.player=null
  }
  // `kind` may be any road vehicle, `at` is {x,z} and the heading as for a car.
  add(kind,at,yaw,{paint,top=4.6,...more}={}){
    const {arena}=this,look=LOOKS[kind]
    const car=carOf({kind,paint:paint??look?.paint??0xe9ebe8,serial:serial++%900,axis:1,sign:1,street:-1,speed:0,x:at.x,z:at.z,
      q:rot(0,yaw),outside:true,listed:false},arena.trafficGrid)
    car.p.y=FLOOR+car.s.y*.5+.01
    car.apron=true
    join(arena,car)
    const unit={car,kind,moves:[],way:null,s:0,goal:0,v:0,top,tail:[],wait:0,passes:0,clear:Infinity,lift:0,liftTo:0,
      base:(RAMP[kind]?RAMP[kind].wheels.z.at(-1)-RAMP[kind].wheels.z[0]:2.7)*.5,bend:{travel:0,left:false,radius:1e6},turn:this.units.length,...more}
    car.unit=unit
    this.units.push(unit)
    return unit
  }
  drop(unit){
    const i=this.units.indexOf(unit)
    if(i<0)return
    this.units.splice(i,1)
    unit.gone=true
    if(!unit.car.active&&unit.car.body)this.arena.remove(unit.car)
  }
  // The first car behind `unit`, the second behind that one, and so on.
  hitch(unit,wagons){
    let back=unit.car.s.z*.5
    for(const w of wagons){
      w.leader=unit
      w.behind=back+=w.car.s.z*.5-.1
      back+=w.car.s.z*.5-.1
    }
    unit.tail=wagons
  }
  send(unit,...moves){
    unit.moves.push(...moves)
    if(!unit.way)this.next(unit)
  }
  next(unit){
    const move=unit.moves.shift()
    unit.way=move?.way??null
    if(!move)return
    unit.s=move.from??unit.s
    unit.goal=move.to
    unit.pace=move.top??unit.top
    unit.quiet=!!move.quiet
  }
  idle(unit){return !unit.way&&!unit.moves.length}
  step(dt){
    const {units}=this
    this.tick++
    for(let i=units.length-1;i>=0;i--){
      const u=units[i],{car}=u
      // Hit, burnt, stolen or washed away.
      if(car.active||car.wrecked||!car.body){this.lose(u,i);continue}
      if(u.lift!==u.liftTo)u.lift=u.lift<u.liftTo?Math.min(u.liftTo,u.lift+dt*.42):Math.max(u.liftTo,u.lift-dt*.42)
      if(u.way&&!u.leader)this.advance(u,dt)
    }
  }
  lose(u,i){
    this.units.splice(i,1)
    u.gone=true
    u.way=null
    // The rest of a broken train stays where it is.
    for(const w of u.tail){w.leader=null;w.car.velocity=0;w.car.turn=null}
    if(u.leader){u.leader.way=null;u.leader.moves.length=0;u.leader.car.velocity=0}
    u.car.turn=null
    if(u.car.body)this.strays.push(u)
    this.onLoss?.(u)
  }
  // Once in a while: whoever has left the world is forgotten.
  forget(){for(let i=this.strays.length-1;i>=0;i--)if(!this.strays[i].car.body)this.strays.splice(i,1)}
  halt(u){
    u.v=0
    for(const o of [u,...u.tail]){o.car.velocity=0;o.car.turn=null}
  }
  advance(u,dt){
    // One after the other, if several set off together.
    if(u.hold>0){u.hold-=dt;return}
    const back=u.goal<u.s,sign=back?-1:1,room=Math.abs(u.goal-u.s)
    if(room<.03){
      u.s=u.goal
      this.pose(u)
      if(u.moves.length)this.next(u)
      else{u.way=null;this.halt(u)}
      return
    }
    if((this.tick+u.turn)%TURNS===0)this.look(u,sign)
    if(this.stopped&&!u.urgent){if(u.v){u.v=Math.max(0,u.v-BRAKE*dt);u.s+=sign*u.v*dt;this.pose(u);if(!u.v)this.halt(u)}return}
    const bend=Math.abs(bendAt(u.way,u.s+sign*(u.base+1.2)))
    let want=Math.min(back?Math.min(u.pace,2.4):u.pace,Math.sqrt(2*BRAKE*.6*room)+.12)
    if(bend>.01)want=Math.min(want,Math.sqrt(SIDEWAYS*(u.urgent?2.6:1)/bend))
    if(u.clear<40)want=Math.min(want,Math.sqrt(2*BRAKE*Math.max(0,u.clear-1.2)))
    const before=u.v
    u.v+=clamp(want-u.v,-BRAKE*1.5*dt,GAIN*(u.urgent?1.8:1)*dt)
    if(u.v<.02&&want<.02){
      if(before)this.halt(u)
      u.v=0
      u.wait+=dt
      if(u.wait>PATIENCE&&u.blocker!==this.player){u.passes=this.arena.time+PASSES;u.wait=0}
      return
    }
    u.wait=0
    u.s+=sign*Math.min(room,u.v*dt)
    this.pose(u)
  }
  // Both axles stay on the way, so a long vehicle cuts no corner it could not cut.
  pose(u){
    this.set(u,u.s)
    for(const w of u.tail)this.set(w,u.s-w.behind,u)
  }
  set(u,s,lead=u){
    const {car,base,bend}=u,{way}=lead
    onWay(way,s+base,a);onWay(way,s-base,b)
    car.p.x=(a.x+b.x)*.5
    car.p.z=(a.z+b.z)*.5
    u.yaw=yawTo(b,a)
    car.q.setFromAxisAngle(UP,u.yaw)
    const back=lead.goal<lead.s,k=bendAt(way,s)
    car.velocity=back?-lead.v:lead.v
    if(Math.abs(k)>.012){bend.travel=1;bend.left=k>0;bend.radius=1/Math.abs(k);car.turn=bend}else car.turn=null
    follow(car)
  }
  // Hung to the nose wheel of a plane, which moves on its own.
  hold(u,plane,[x,z]){
    const {q,p}=plane,sin=2*q.y*q.w,cos=1-2*q.y*q.y,{car}=u
    const nx=p.x+x*cos+z*sin,nz=p.z-x*sin+z*cos
    car.velocity=plane.speed??0
    car.p.x=nx
    car.p.z=nz
    car.q.copy(q)
    u.yaw=2*Math.atan2(q.y,q.w)
    car.turn=null
    follow(car)
  }
  // How far the way in front of the bumper is free.
  look(u,sign){
    const {way}=u,front=u.car.s.z*.5,{time}=this.arena
    u.clear=Infinity
    u.blocker=null
    const reach=3+u.v*u.v/(2*BRAKE)*1.4+u.v
    for(const d of LOOK){
      if(d>reach)break
      onWay(way,u.s+sign*(front+(sign<0&&u.tail.length?u.tail.at(-1).behind:0)+d),a)
      const who=this.taken(a.x,a.z,u,u.passes>time)
      if(!who)continue
      u.clear=d
      u.blocker=who
      return
    }
  }
  // Who stands or drives at this place, with room to pass?
  taken(x,z,u,squeezes){
    const wide=u.car.s.x*.5+.35
    if(!squeezes)for(const o of this.units){
      if(o===u||o.leader===u||o.loose)continue
      if(covers(o.car,x,z,wide))return o
    }
    // Wrecks lie there for good, and nobody squeezes through them.
    for(const o of this.strays)if(o.car.body&&covers(o.car,x,z,wide))return o
    const {driven}=this.arena.physics
    if(driven&&covers(driven,x,z,wide))return driven
    const eye=this.player
    if(eye&&eye.y<FLOOR+5&&(x-eye.x)**2+(z-eye.z)**2<(wide+1.1)**2)return eye
    return this.planeAt(x,z,u)
  }
  // Whatever flies has the right of way, with room in front of its nose or tail. Who is
  // in its way already gets out of there.
  planeAt(x,z,u){
    const planes=this.arena.airtraffic?.planes
    if(!planes)return null
    for(const o of planes){
      const {speed=0}=o
      if(Math.abs(speed)<.15||o.p.y>FLOOR+3||Math.abs(o.p.x-x)>70||Math.abs(o.p.z-z)>70)continue
      if(this.under(o,x,z,speed)&&!this.under(o,u.car.p.x,u.car.p.z,speed))return o
    }
    return null
  }
  under(o,x,z,speed){
    const {q,p,type}=o,f=figures(type),sin=2*q.y*q.w,cos=1-2*q.y*q.y,dx=x-p.x,dz=z-p.z,along=dx*sin+dz*cos,across=dx*cos-dz*sin
    return Math.abs(across)<f.span*.5+2&&along>-f.long*.5-(speed>0?8+speed*4:3)&&along<f.long*.5+(speed<0?10-speed*4:3)
  }
}
