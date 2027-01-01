import {vec,clamp} from './common.js'

// Where animals meet somebody: the player who walks into one or into a fence, the
// car that he drives, the traffic on the road, and what flies through the air.
const TALL=1.68,BODY=.34       // eye above the feet of the player, half his width
const step=vec(),way=vec(),ahead=vec(),face=vec()

export class Contact{
  constructor(system){
    this.system=system
    this.was=null
  }
  step(){
    const {arena,groups,visitor:v,strays,harm}=this.system,{driven}=arena.physics
    const wheels=driven&&v.low&&v.speed>2.5?driven:null
    if(wheels&&this.was)way.set(v.x-this.was.x,0,v.z-this.was.z).multiplyScalar(60)
    for(const h of groups)for(const a of h.members){
      if(a.loose||a.dead||a.hidden)continue
      if(wheels&&this.was&&Math.abs(a.p.x-v.x)<9&&Math.abs(a.p.z-v.z)<9&&harm.meet(wheels,a,way,v.speed))continue
      if(!a.out)continue
      strays.push(footprint(a))
      if((a.tick&3)===0)this.traffic(a)
    }
    if(driven){
      (this.was??=vec()).set(v.x,0,v.z)
      if(wheels)this.drive(wheels,v)
    }else{
      this.was=null
      if(v.low&&v.y-v.ground<4)this.push(v)
    }
    if(arena.projectiles?.length)this.shots(arena.projectiles)
    if(arena.physics.steps%6===0)this.debris()
  }
  // ---- the player on foot ----
  push(v){
    const {awake,groups,arena,player}=this.system
    if(!player?.eye||player.vanished)return
    const feet=v.y-TALL
    for(const h of groups)if(h.place.near<=4)for(const a of h.members){
      const x=v.x-a.p.x,z=v.z-a.p.z
      if(a.loose||a.dead||a.hidden||x*x+z*z>9||feet>a.p.y+a.rig.height*.82)continue
      this.beside(a,x,z)
    }
    for(const f of awake)if(f.rails&&f.near<=4)this.rail(f.fence,v,feet)
    if(step.x||step.z){
      arena.physics.move(player.eye,step)
      step.set(0,0,0)
    }
  }
  // An animal is a capsule along its back.
  beside(a,x,z){
    const u=-Math.sin(a.yaw),w=-Math.cos(a.yaw),half=a.rig.long*.3,t=clamp(x*u+z*w,-half,half),dx=x-u*t,dz=z-w*t
    const r=a.rig.wide*.5*a.size+BODY,d=Math.hypot(dx,dz)
    if(d>=r||d<1e-4)return
    const k=(r-d)/d*(a.nature.mass>.03?1:.3)
    step.x+=dx*k
    step.z+=dz*k
  }
  // Over a fence one jumps or flies, or goes round through the gate.
  rail(fence,v,feet){
    for(const side of fence.sides){
      const off=(v.x-side.x0)*-side.uz+(v.z-side.z0)*side.ux
      if(Math.abs(off)>BODY)continue
      const i=side.at(v.x,v.z)
      if(i<0||!side.whole[i]||feet>v.ground+1.02)continue
      const k=(off<0?-1:1)*(BODY-Math.abs(off))
      step.x+=-side.uz*k
      step.z+=side.ux*k
    }
  }
  // ---- wheels ----
  // The car of the player goes through the rails.
  drive(car,v){
    for(const f of this.system.awake)if(f.rails&&f.near<5)for(const side of f.fence.sides){
      const off=(v.x-side.x0)*-side.uz+(v.z-side.z0)*side.ux
      if(Math.abs(off)>car.s.z*.5+.3)continue
      const l=Math.hypot(way.x,way.z)||1
      for(const t of [-.45,0,.45]){
        const x=v.x+side.ux*t*car.s.x,z=v.z+side.uz*t*car.s.x
        f.fence.smash(side,x,z,way.x/l,way.z/l,v.speed*.6)
      }
    }
  }
  // A car of the traffic that could not stop in time.
  traffic(a){
    const {arena,harm}=this.system
    for(const car of arena.cars){
      const x=car.p.x-a.p.x,z=car.p.z-a.p.z
      if(x*x+z*z>30||car.wrecked)continue
      const v=car.active?car.body?.linvel():null,speed=v?Math.hypot(v.x,v.z):car.velocity||0
      if(speed<2)continue
      if(v)ahead.set(v.x,0,v.z)
      else ahead.set(0,0,-1).applyQuaternion(car.q).setY(0).multiplyScalar(speed)
      if(!harm.meet(car,a,ahead,speed))continue
      if(a.nature.mass>.2){
        arena.activate(car)
        car.body?.setLinvel({x:ahead.x,y:0,z:ahead.z},true)
        ahead.normalize()
        arena.damageVehicle(car,face.copy(car.p).addScaledVector(ahead,car.s.z*.48),ahead.clone().negate(),clamp(speed*.035,.08,.5))
      }
      return
    }
  }
  // ---- what flies ----
  // A wheel, a beam, a piece of the barn or a wreck that rolls over the pasture.
  debris(){
    const {arena,groups,harm}=this.system
    for(const o of arena.active){
      if(!(o.mass>.02)||!o.body||o.cosmetic||o.kind==='animal'||o===arena.physics.driven)continue
      let v=null,speed=0
      for(const h of groups){
        if(h.place.distance(o.p)>3)continue
        if(!v){v=o.body.linvel();speed=Math.hypot(v.x,v.y,v.z)}
        if(speed<4)break
        for(const a of h.members){
          const r=Math.max(o.s?.x||0,o.s?.z||0)*.5+a.rig.wide*.5,low=o.p.y-(o.s?.y||0)*.5
          if(a.loose||a.dead||a.hidden||a.away(o.p.x,o.p.z)>r||low>a.p.y+a.rig.height||low+(o.s?.y||0)<a.p.y)continue
          const k=Math.min(1,o.mass/a.nature.mass)
          harm.knock(a,vec(v.x,Math.max(.6,Math.abs(v.y)*.2),v.z).multiplyScalar(k*.5),speed*k)
        }
      }
    }
  }
  shots(list){
    const {groups,harm}=this.system
    for(const o of list){
      if(!o.v||!o.p)continue
      const long=o.v.length()/60,l=long*60||1
      for(const h of groups){
        if(h.place.distance(o.p)>long+4)continue
        for(const a of h.members){
          if(a.loose||a.dead||a.hidden)continue
          const x=a.p.x-o.p.x,y=a.p.y+a.rig.body[1]-o.p.y,z=a.p.z-o.p.z,t=clamp((x*o.v.x+y*o.v.y+z*o.v.z)/l,0,long)
          const u=x-o.v.x/l*t,w=y-o.v.y/l*t,s=z-o.v.z/l*t,r=a.rig.wide*.55
          if(u*u+w*w+s*s>r*r)continue
          const light=Math.min(1,.05/a.nature.mass)
          harm.knock(a,vec(o.v.x/l,.25,o.v.z/l).multiplyScalar(1.4+3*light),o.kind==='auto'?7:12)
          this.system.arena.emit('contact',a.p.clone())
          break
        }
      }
    }
  }
  // A load of shot from close by.
  pellets(p,dir){
    const {groups,harm}=this.system
    if(!dir)return
    for(const h of groups)if(h.place.distance(p)<32)for(const a of h.members){
      if(a.loose||a.dead||a.hidden)continue
      const x=a.p.x-p.x,y=a.p.y+a.rig.body[1]-p.y,z=a.p.z-p.z,d=Math.hypot(x,y,z),t=x*dir.x+y*dir.y+z*dir.z
      if(d>30||t<0||Math.sqrt(Math.max(0,d*d-t*t))>a.rig.wide*.5+d*.035)continue
      harm.knock(a,vec(dir.x,.2,dir.z).multiplyScalar(2+1.5*Math.min(1,.05/a.nature.mass)),15*(1-d/42))
    }
  }
}
const footprint=a=>{
  const f=a.footprint??={p:a.p,rx:0,rz:0,bottom:0}
  f.rx=f.rz=a.rig.long*.42
  f.bottom=a.p.y
  return f
}
