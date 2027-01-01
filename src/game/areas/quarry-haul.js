import {vec,quat,clamp,TAU,UP} from '../common.js'
import {buildUnit,updateUnit} from '../fleet.js'
import {STEP,course} from './quarry-route.js'

// The haul trucks of the quarry on their round: loaded by the excavator, up the ramp,
// backwards to the hopper, down again and home. They run on rails that nobody sees until
// somebody takes one, or something hits it. From then on it is a vehicle like any other.
const ACCEL=1.1,BRAKE=2.6
const TILT=.86,TIP=7.5           // radians of the tray, seconds to empty it
const BUCKETS=4                  // of the excavator that fill the tray
const GAP=24,LOOK=9.5            // metres to the truck in front, and to somebody in the way
const HALF=2.7                   // half of the height of the body
const lean=quat(),X=vec(1),down=vec(0,-1),ray=vec(),dir=vec()

export class Haul{
  constructor(arena,count=2){
    this.arena=arena
    this.road=course()
    this.trucks=Array.from({length:count},(_,i)=>this.build(Math.floor(this.road.length*i/count)))
  }
  build(at){
    const {arena}=this,u=buildUnit('dumper')
    Object.assign(u,{military:true,offDuty:true,dislodged:true,stopped:true,hp:900,maxHp:900,p:vec(),q:quat(),v:vec(),speed:0,age:0,
      fired:0,settle:0,settleAt:0,route:null,crew:null,quarry:true})
    const t={u,at,speed:0,load:0,tilt:0,wait:0,free:false,blocked:0,look:0,travel:0}
    this.pose(t)
    arena.objects.push(u)
    arena.physics.attach(u,true)
    updateUnit(u,0,arena.time,down)
    ;(arena.garage??=[]).push({kind:'dumper',name:'Haul truck',p:u.p,obj:u,taken:false})
    return t
  }
  pose(t){
    const {road}=this,i=Math.floor(t.at),a=road[i],b=road[(i+1)%road.length],k=t.at-i,{u}=t
    let turn=b.yaw-a.yaw
    if(Math.abs(turn)>Math.PI)turn-=Math.round(turn/TAU)*TAU
    u.p.set(a.x+(b.x-a.x)*k,a.y+(b.y-a.y)*k+HALF,a.z+(b.z-a.z)*k)
    u.q.setFromAxisAngle(UP,a.yaw+turn*k).multiply(lean.setFromAxisAngle(X,a.pitch+(b.pitch-a.pitch)*k))
  }
  // The place beside the excavator, with a truck that waits for stones.
  loading(){
    for(let i=0;i<this.trucks.length;i++)if(!this.trucks[i].free&&this.trucks[i].stop==='load')return this.trucks[i]
    return null
  }
  fill(t){t.load=Math.min(1,t.load+1/BUCKETS)}
  step(dt,running,player){
    for(let i=0;i<this.trucks.length;i++){
      const t=this.trucks[i]
      if(!t.free&&this.lost(t,player))this.release(t)
      if(!t.free)this.drive(t,dt,running,player)
      if(t.u.tray)this.tray(t)
    }
  }
  // Taken by the player, thrown over, shot to pieces, or held by the hand of a giant.
  lost({u},player){return !u.body||u.hp<u.maxHp*.72||u.wrecked||u.submerged||u.body.isDynamic()||player?.craft?.obj===u||this.arena.held===u}
  release(t){
    t.free=true
    t.stop=null
    if(t.u.body)this.arena.activate(t.u)
  }
  drive(t,dt,running,player){
    const {road}=this,here=road[Math.floor(t.at)],{u}=t
    if(t.stop){
      if(t.stop==='load'){if(t.load>=.99){t.stop=null;t.passed=Math.floor(t.at)}}
      else{
        t.wait+=dt
        t.tilt=t.wait<TIP*.4?t.wait/(TIP*.4):t.wait<TIP*.7?1:Math.max(0,1-(t.wait-TIP*.7)/(TIP*.3))
        if(t.wait>TIP*.25)t.load=Math.max(0,t.load-dt/(TIP*.4))
        if(!t.poured&&t.wait>TIP*.3){t.poured=true;this.arena.emit('quarryTip',u.p.clone().add(vec(-6,1,0)),5,null,u)}
        if(t.wait>=TIP){t.stop=null;t.wait=t.tilt=0;t.poured=false;t.passed=Math.floor(t.at)}
      }
      u.speed=t.speed=0
      return
    }
    if((t.look-=dt)<=0){t.look=.2;t.blocked=this.inWay(t,here,player)}
    const want=running&&!t.blocked?Math.min(here.pace,this.toStop(t)):0
    t.speed+=clamp(want-t.speed,-BRAKE*dt,ACCEL*dt)
    if(t.speed<.01&&!want){u.speed=0;return}
    t.at+=t.speed*dt/STEP
    if(t.at>=road.length)t.at-=road.length
    const now=Math.floor(t.at),{stop}=road[now]
    if(stop&&t.passed!==now){t.stop=stop;t.speed=0;t.at=now;t.wait=0}
    else if(!stop)t.passed=-1
    u.reversing=here.back
    this.pose(t)
    u.body.setNextKinematicTranslation(u.p)
    u.body.setNextKinematicRotation(u.q)
    u.travel+=(here.back?-1:1)*t.speed*dt
    updateUnit(u,dt,this.arena.time,down)
  }
  // It slows down so that it comes to rest at its place.
  toStop(t){
    const {road}=this,now=Math.floor(t.at)
    for(let i=1;i<40;i++){
      const p=road[(now+i)%road.length]
      if(p.stop&&t.passed!==(now+i)%road.length)return Math.sqrt(2*BRAKE*.5*i*STEP)+.25
    }
    return Infinity
  }
  inWay(t,here,player){
    for(const o of this.trucks){
      if(o===t||o.free)continue
      const ahead=(o.at-t.at+this.road.length)%this.road.length*STEP
      if(ahead<GAP)return true
    }
    const {u}=t,s=here.back?1:-1
    dir.set(0,0,s).applyQuaternion(u.q)
    if(player?.eye){
      const x=player.eye.x-u.p.x,z=player.eye.z-u.p.z,along=x*dir.x+z*dir.z,side=Math.abs(x*dir.z-z*dir.x)
      if(along>0&&along<LOOK+5&&side<3.6&&player.eye.y<u.p.y+3)return true
    }
    // Boulders, cars and what else lies on the road.
    ray.copy(u.p).addScaledVector(dir,5.6).setY(u.p.y-1.4)
    const hit=this.arena.physics.ray(ray,dir,LOOK-3,u,true)
    return !!hit&&hit.obj?.kind!=='ground'&&(hit.obj?.s?.y??9)>.7&&!hit.obj.structure&&Math.abs(here.pitch)<.02
  }
  tray(t){
    const {tray,cargo}=t.u
    tray.rotation.setFromAxisAngle(X,t.tilt*TILT)
    // The load sinks to nothing on the floor of the tray.
    const {a}=cargo.children[0],{x,y,z}=t.u.fullLoad??=a.s.clone(),k=t.load<.03?.001:t.load
    a.s.set(x*(.45+.55*k),y*k,z*(.45+.55*k))
    if(k<.01)a.s.x=a.s.z=.01
    cargo.shift.set(0,-(1-k)*y*.5,0)
  }
}
