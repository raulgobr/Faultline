import {vec} from './common.js'
import {Ragdoll,HIP,SHOULDER,CHEST,HEAD,ANKLE,axes} from './ragdoll.js'
import {Ground,ashore} from './fall-ground.js'
import {Reaction,PROPPED,RAISED} from './fall-reactions.js'
import {CAUSES,prone,thrown} from './fall-causes.js'
import {remember,sink} from './fall-rest.js'
import {advance} from './fall-blows.js'

// Everybody who goes down near the player has a body of joints. This module
// decides how a cause looks, keeps the number of moving bodies within limits
// and puts them to sleep where they fell.
export const NEAR=90,MOVING=24
// Bits of the joints on which somebody lies.
const TRUNK=1<<HIP|1<<HIP+1|1<<SHOULDER|1<<SHOULDER+1|1<<CHEST|1<<HEAD
// Height of the chest below which nobody stands or kneels any more.
const LOW=.36
// Hips below this height carry nobody: they sit, squat or kneel.
const SEATED=.66
const way=vec(),point=vec()

// Character of one fall. The routes of the crowd draw from streams that have
// to stay reproducible, so this one is only a hash.
const chance=(a,n)=>{
  const x=Math.sin(a.id*12.9898+n*78.233+a.phase*3.1)*43758.5453
  return x-Math.floor(x)
}

export class Fall{
  constructor(){
    this.body=new Ragdoll()
    this.ground=null
    this.reaction=null
    // The muscles of somebody who lives, see wounded.js.
    this.struggle=null
    this.age=0
    this.turn=1
    this.gaze=null
    // What carries it, and how it sinks down far away, see fall-rest.js.
    this.rest=this.sinking=null
    // What the current blow has taken so far, and for how long. See fall-blows.js.
    this.blow=this.blowing=0
  }
}

export class Falls{
  constructor(crowd){
    this.crowd=crowd
    this.moving=new Set()
    // Everybody with a body of joints, moving or not.
    this.down=new Set()
    this.bodies=[]
    this.grounds=[]
    this.reactions=[]
    this.struggles=[]
  }
  get room(){return this.moving.size<MOVING}
  // The body takes over from the pose in `sample`, with the speed that the
  // person had. Returns false when too many are falling already.
  start(a,sample,speed){
    if(!this.room&&!this.hurry())return false
    const f=a.ragdoll??this.bodies.pop()??new Fall()
    f.body.begin(sample,a.face,a.style.width,speed.x,speed.y,speed.z)
    f.gaze=sample.gaze
    this.stride(a,f.body)
    a.ragdoll=f
    this.down.add(a)
    this.equip(a,f)
    return true
  }
  // Somebody whose fall nobody calculates lies there all the same, see sink().
  lay(a,sample,limb,side){
    const f=this.bodies.pop()??new Fall()
    f.body.begin(sample,a.face,a.style.width,0,0,0)
    f.gaze=sample.gaze
    f.rest=null
    a.ragdoll=f
    this.down.add(a)
    sink(this.crowd,a,limb,side)
    a.airborne=false
    a.settled=true
    a.v.set(0,0,0)
  }
  equip(a,f){
    f.ground=(this.grounds.pop()??new Ground()).attach(this.crowd,a)
    f.reaction??=this.reactions.pop()??new Reaction()
    f.body.world=f.ground
    f.body.drive=f.reaction
    if(f.sinking)f.sinking.t=1
    f.blow=f.blowing=0
    this.moving.add(a)
    a.settled=false
    a.due=0
  }
  // Something moves a body that had come to rest. Returns false as long as too
  // many others are falling.
  wake(a){
    const f=a.ragdoll
    if(f.ground)return true
    if(!this.room&&!this.hurry())return false
    this.equip(a,f)
    f.body.stir()
    f.reaction.begin(f.body,'limp',a.face.x,a.face.z,f.turn)
    return true
  }
  // Legs and arms swing on with the step that was cut short.
  stride(a,body){
    if(!(a.speed>.4)||a.airborne)return
    const {p,v}=body,lift=p[ANKLE*3+1]-p[ANKLE*3+4]
    if(Math.abs(lift)<.03)return
    const swing=lift>0?0:1,by=Math.min(1.1,a.speed*.55)
    for(const [i,k] of [[ANKLE,1],[ANKLE-2,.6],[ANKLE+2,1]]){
      body.push(i+swing,a.v.x*k*by/a.speed,0,a.v.z*k*by/a.speed)
      const j=(i+1-swing)*3
      v[j]*=1-k;v[j+2]*=1-k
    }
  }
  // Somebody who has been on the ground for a moment stops where they are, so
  // that the next one can fall.
  hurry(){
    let oldest=null
    for(const a of this.moving)if(a.dead&&a.ragdoll.body.landed>.9&&(!oldest||a.ragdoll.body.landed>oldest.ragdoll.body.landed))oldest=a
    if(!oldest)return false
    this.sleep(oldest)
    return true
  }
  // How the blow looks. `power` keeps its meaning from the scripted falls.
  react(a,direction,power,impact){
    if(!this.wake(a))return
    const f=a.ragdoll,{body,reaction}=f
    way.copy(direction??a.face)
    if(way.lengthSq()<1e-6)way.copy(a.face)
    way.normalize()
    let dx=way.x,dz=way.z,flat=Math.hypot(dx,dz)
    if(flat<.05){dx=a.face.x;dz=a.face.z;flat=1}
    dx/=flat;dz/=flat
    if(f.struggle)this.relax(f)
    body.frame()
    if(impact?.point)point.copy(impact.point)
    else point.set(body.p[CHEST*3],body.p[CHEST*3+1],body.p[CHEST*3+2])
    // The side of the body that was hit gives way first.
    const off=(point.x-a.p.x)*axes[0]+(point.z-a.p.z)*axes[2],r=chance(a,1)
    const side=Math.abs(off)>.03?Math.sign(off):r<.5?-1:1
    f.turn=chance(a,2)<.5?-1:1
    const hit={a,body,reaction,point,way,dx,dz,side,r,q:chance(a,3),power,impact,off,
      high:(point.y-a.p.y)/body.size,ahead:dx*a.face.x+dz*a.face.z}
    const cause=CAUSES[impact?.weapon??(power===0?'height':null)]??thrown
    // Somebody on the ground can neither stagger nor drop to the knees, and
    // neither can somebody on a chair.
    const sits=(body.p[1]+body.p[4])*.5-a.p.y<SEATED*body.size
    if(cause.stands&&(body.landed||axes[4]<.45||sits)||sits&&impact?.weapon==='limb')prone(hit)
    else cause(hit)
    if(impact?.point)reaction.hurt(body,point.x,point.y,point.z)
    else reaction.hurt(body,body.p[CHEST*3],body.p[CHEST*3+1]-.06,body.p[CHEST*3+2])
  }
  // Life or strength has left the body.
  relax(f){
    this.struggles.push(f.struggle)
    f.struggle=null
    f.body.drive=f.reaction
    f.body.stir()
  }
  step(a,dt){
    if(!this.wake(a))return
    const f=a.ragdoll,{body,ground}=f,speed=Math.hypot(body.v[CHEST*3],body.v[CHEST*3+1],body.v[CHEST*3+2])
    ground.hit=null
    ground.look(body,dt,speed)
    const works=f.struggle&&body.drive===f.struggle
    const force=advance(f,dt,works?7:body.landed?3+body.still*9:1.2)
    ashore(body)
    // Whoever lies on their own folded legs is down as well.
    const high=body.p[CHEST*3+1]-body.base[CHEST],down=body.touched&TRUNK||body.touched&&high<LOW*body.size
    if(!works&&(down||body.landed))body.landed+=dt
    // Rolling down a slope or sliding is not lying still yet, and neither is
    // sitting there for a moment.
    const foot=Math.max(body.p[ANKLE*3+1]-body.base[ANKLE],body.p[ANKLE*3+4]-body.base[ANKLE+1])
    const sits=body.landed<2.6&&high>PROPPED*body.size||body.landed<4.5&&foot>RAISED*body.size
    body.still=down&&speed<.75&&body.landed>.3&&!sits?body.still+dt:Math.max(0,body.still-dt*2)
    if(force)this.thud(a,f,force)
    this.root(a,f)
    if(!a.dead){body.still=0;return}
    const rests=body.still>.3&&body.quiet>.12||body.still>1.5||body.landed>7
    if(rests||body.landed>1)this.crowd.blood?.pool(a)
    if(rests)this.sleep(a)
  }
  // Every blow is heard for itself, by its force: the knees, then the trunk, or
  // the bonnet and then the street.
  thud(a,{body:{p},ground},speed){
    const c=CHEST*3,car=ground.hit
    this.crowd.arena.emit?.(car?'bonnet':'bodyFall',vec(p[c],p[c+1],p[c+2]),speed,null,car??a)
  }
  // The place of the person follows the hips. Everything else in the game
  // still asks for that single point.
  root(a,f){
    const {p,v,touched}=f.body,x=(p[0]+p[3])*.5,z=(p[2]+p[5])*.5
    a.p.x=x;a.p.z=z
    // Out of a window or over a broken edge: from there on it is the street.
    if(a.indoor)this.crowd.support(a)
    const floor=f.ground.height(x,(p[1]+p[4])*.5,z),low=f.body.lowest
    a.airborne=!touched&&low>floor+.05
    a.p.y=low>floor+.12?low:floor
    a.v.set((v[0]+v[3])*.5,(v[1]+v[4])*.5,(v[2]+v[5])*.5)
    a.deathGroundAge=a.airborne?0:a.deathGroundAge
  }
  sleep(a){
    const f=a.ragdoll
    if(f.ground)remember(this.crowd,a)
    f.body.rest()
    f.body.world=f.body.drive=null
    if(f.ground){f.ground.reset();this.grounds.push(f.ground);f.ground=null}
    if(f.reaction){this.reactions.push(f.reaction);f.reaction=null}
    this.moving.delete(a)
    a.airborne=false
    a.settled=true
    a.v.set(0,0,0)
  }
  release(a){
    const f=a.ragdoll
    if(!f)return
    if(this.moving.has(a))this.sleep(a)
    this.down.delete(a)
    a.ragdoll=null
    f.gaze=null
    if(f.struggle){this.struggles.push(f.struggle);f.struggle=null}
    this.bodies.push(f)
  }
}
