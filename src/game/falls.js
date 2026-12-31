import {vec,clamp} from './common.js'
import {Ragdoll,HIP,SHOULDER,CHEST,HEAD,JOINTS,ANKLE,axes} from './ragdoll.js'
import {Ground,ashore} from './fall-ground.js'
import {Reaction,HANDS,strike,spin} from './fall-reactions.js'

// Everybody who goes down near the player has a body of joints. This module
// decides how a cause looks, keeps the number of moving bodies within limits
// and puts them to sleep where they fell.
export const NEAR=90,MOVING=24
// Bits of the joints that make a thud when they reach the ground.
const TRUNK=1<<HIP|1<<HIP+1|1<<SHOULDER|1<<SHOULDER+1|1<<CHEST|1<<HEAD
const {LIMP,CLUTCH,BRACE,FLAIL}=HANDS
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
  equip(a,f){
    f.ground=(this.grounds.pop()??new Ground()).attach(this.crowd,a)
    f.reaction??=this.reactions.pop()??new Reaction()
    f.body.world=f.ground
    f.body.drive=f.reaction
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
    if(impact?.point)point.copy(impact.point)
    else point.set(body.p[CHEST*3],body.p[CHEST*3+1],body.p[CHEST*3+2])
    // The side of the body that was hit gives way first.
    const off=(point.x-a.p.x)*axes[0]+(point.z-a.p.z)*axes[2],r=chance(a,1)
    const side=Math.abs(off)>.03?Math.sign(off):r<.5?-1:1
    f.turn=chance(a,2)<.5?-1:1
    const hit={a,f,body,reaction,dx,dz,side,r,power,impact,ahead:dx*a.face.x+dz*a.face.z}
    const cause=CAUSES[impact?.weapon??(power===0?'height':null)]??thrown
    // Somebody on the ground can neither stagger nor drop to the knees.
    if(cause.stands&&(body.landed||axes[4]<.45))prone(hit)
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
    const f=a.ragdoll,{body,ground}=f,before=body.touched&TRUNK,drop=body.v[CHEST*3+1]
    const speed=Math.hypot(body.v[CHEST*3],drop,body.v[CHEST*3+2])
    ground.look(body,dt,speed)
    const works=f.struggle&&body.drive===f.struggle
    body.advance(dt,works?7:body.landed?3+body.still*9:1.2)
    ashore(body)
    const down=body.touched&TRUNK
    if(!works&&(down||body.landed))body.landed+=dt
    // Rolling down a slope or sliding is not lying still yet.
    body.still=down&&speed<.75&&body.landed>.3?body.still+dt:Math.max(0,body.still-dt*2)
    if(down&&!before&&drop< -1.1)this.thud(a,body,-drop)
    this.root(a,f)
    if(!a.dead){body.still=0;return}
    if(body.landed>1)this.crowd.blood?.pool(a)
    if(body.still>.3&&body.quiet>.12||body.still>1.5||body.landed>7)this.sleep(a)
  }
  thud(a,body,speed){
    const c=CHEST*3
    this.crowd.arena.emit?.('bodyFall',vec(body.p[c],body.p[c+1],body.p[c+2]),speed,null,a)
  }
  // The place of the person follows the hips. Everything else in the game
  // still asks for that single point.
  root(a,f){
    const {p,v,touched}=f.body,x=(p[0]+p[3])*.5,z=(p[2]+p[5])*.5
    a.p.x=x;a.p.z=z
    const floor=f.ground.height(x,(p[1]+p[4])*.5,z),low=f.body.lowest
    a.airborne=!touched&&low>floor+.05
    a.p.y=low>floor+.12?low:floor
    a.v.set((v[0]+v[3])*.5,(v[1]+v[4])*.5,(v[2]+v[5])*.5)
    a.deathGroundAge=a.airborne?0:a.deathGroundAge
  }
  sleep(a){
    const f=a.ragdoll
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

const quick=a=>a.speed>2.1
const CAUSES={auto:bullet,rifle:bullet,shotgun,cutter,impulse:shove,blast,vehicle,masonry,height,
  katana:blade,axe:blade,chainsaw:blade,limb:giveWay,bleeding:fade}
for(const cause of [bullet,shotgun,cutter,blade])cause.stands=true

// A round goes through. It hurts and unbalances, it does not carry anybody off.
function bullet({a,body,reaction,dx,dz,side,r,power,impact,ahead}){
  const push=clamp(power/3.8,.4,1.3)
  if(impact.bodyPart==='head'){
    reaction.begin(body,'drop',dx,dz,side,r)
    strike(body,point,dx,way.y*.4,dz,.3*push,2.4*push,.03)
    return
  }
  if(quick(a)){
    reaction.begin(body,'tumble',a.face.x,a.face.z,side,r).reach(r<.6?[BRACE,BRACE]:side>0?[BRACE,CLUTCH]:[CLUTCH,BRACE])
    strike(body,point,dx,way.y*.3,dz,.2*push,1.2*push)
    return
  }
  const kind=r<.36?'stagger':r<.66?'knees':r<.93?'buckle':'drop'
  // From behind they are pushed on, from the front back onto their heels.
  const fx=kind==='knees'?a.face.x*.7+dx*.3:dx,fz=kind==='knees'?a.face.z*.7+dz*.3:dz
  reaction.begin(body,kind,fx,fz,side,r)
  reaction.reach(kind==='drop'?[LIMP,LIMP]:ahead>.3&&r>.2?[BRACE,BRACE]:side>0?[r*7%1<.5?CLUTCH:FLAIL,CLUTCH]:[CLUTCH,r*7%1<.5?CLUTCH:FLAIL])
  if(kind==='stagger')reaction.stagger(body,r<.15?2:1,.34+r*.5)
  strike(body,point,dx,way.y*.3,dz,.28*push,1.5*push)
}
// A leg folds under its owner, or a hit in the arm turns them round and down.
function giveWay({a,body,reaction,dx,dz,side,r,power,impact}){
  const leg=impact.bodyPart==='leg'
  reaction.begin(body,quick(a)?'tumble':leg?'knees':'buckle',leg?a.face.x*.6+dx*.4:dx,leg?a.face.z*.6+dz*.4:dz,side,r)
  reaction.reach(leg?[BRACE,BRACE]:side>0?[BRACE,CLUTCH]:[CLUTCH,BRACE])
  strike(body,point,dx,way.y*.3,dz,.22,Math.min(2,power*.4))
}
// Consciousness goes, and with it the last hold.
function fade({a,body,reaction,side,r}){
  reaction.begin(body,'limp',a.face.x,a.face.z,side,r)
}
function prone({body,reaction,dx,dz,side,r,power}){
  reaction.begin(body,'limp',dx,dz,side,r)
  strike(body,point,dx,way.y*.4,dz,.1*power/3.8,Math.min(1.8,power*.3))
}
// Close up the whole load lands at once and takes somebody off their feet.
function shotgun(hit){
  const {body,reaction,dx,dz,side,r,power}=hit
  if(power<4.5){bullet(hit);return}
  reaction.begin(body,'thrown',dx,dz,side,r).reach([FLAIL,FLAIL])
  const k=clamp(power/7,.6,1.5)
  strike(body,point,dx,.16,dz,1.7*k,2.1*k,.09)
  for(let i=0;i<JOINTS;i++)body.push(i,0,i<ANKLE+4?.55*k:.95*k,0)
}
// The beam cuts without a push. What it hits lets go.
function cutter({body,reaction,a,dx,dz,side,r}){
  reaction.begin(body,quick(a)?'tumble':r<.55?'knees':'buckle',a.face.x,a.face.z,side,r).reach([CLUTCH,CLUTCH])
  strike(body,point,dx,0,dz,.04,.5)
}
function shove({body,reaction,dx,dz,side,r,power}){
  reaction.begin(body,'flail',dx,dz,side,r).reach([FLAIL,FLAIL])
  strike(body,point,dx,Math.max(.12,way.y*.5),dz,power*.42,power*.2,.12)
  for(let i=0;i<JOINTS;i++)body.push(i,0,1.7,0)
  spin(body,dz*(1.1+r)*-1,(r-.5)*3,dx*(1.1+r))
}
function blade({a,body,reaction,dx,dz,side,r,power}){
  reaction.begin(body,quick(a)?'tumble':r<.5?'buckle':'knees',dx,dz,side,r).reach([CLUTCH,CLUTCH])
  strike(body,point,dx,way.y*.4,dz,.2,.42*power)
}
// The wave lifts and turns people, further out it only knocks them over.
function blast({body,reaction,dx,dz,side,r,power}){
  const push=power*.42,lift=clamp(power*.36,0,4.6)
  reaction.begin(body,push>2.4?'flail':'thrown',dx,dz,side,r).reach([FLAIL,FLAIL])
  const {p}=body,low=Math.min(p[ANKLE*3+1],p[ANKLE*3+4])
  for(let i=0;i<JOINTS;i++){
    // It comes along the street and catches the legs and the trunk unequally.
    const y=p[i*3+1]-low,k=push*(.82+.3*Math.sin(y*2.1+r*6))
    body.push(i,dx*k,lift*(.85+.3*chance({id:i,phase:r},3)),dz*k)
  }
  const turn=(r<.62?-1:1)*(1.2+r*2.4)*clamp(push/4,.3,1.25)
  spin(body,dz*turn,(chance({id:side+2,phase:r},4)-.5)*3.4,-dx*turn)
}
// The bumper takes the legs along, the trunk stays behind and comes down on
// the bonnet. The metal itself does the rest.
function vehicle({a,body,reaction,dx,dz,side,r,power,impact}){
  const speed=power/.58,{p}=body,car=impact.obj
  reaction.begin(body,'limp',dx,dz,side,r).reach([FLAIL,FLAIL])
  reaction.rule=IMPACT
  const edge=a.p.y+(car&&car.s.y>2?1.5:.72)
  for(let i=0;i<JOINTS;i++){
    const y=p[i*3+1],k=speed*clamp((edge+.25-y)/.4,.12,.92)
    body.push(i,dx*k,y<edge?.5+speed*.05:0,dz*k)
  }
}
const IMPACT={give:[0,0],fade:.04,back:[.02,.22],neck:.12,foot:0,arms:.8,sink:0}
// Something heavy from above drives the body into its knees and to the floor.
function masonry({body,reaction,dx,dz,side,r,power}){
  const speed=power/.58,down=way.y< -.45
  reaction.begin(body,down?'limp':'thrown',dx,dz,side,r)
  strike(body,point,way.x*.7,way.y,way.z*.7,Math.min(speed*.5,down?5.5:4.2),speed*.12,.12)
}
// The end of a long fall. There is nothing left that could hold the body up.
function height({body,reaction,dx,dz,side,r}){
  reaction.begin(body,'limp',dx,dz,side,r)
  strike(body,point,dx,0,dz,.5+r*.7,.4)
}
function thrown({a,body,reaction,dx,dz,side,r}){
  const far=Math.hypot(a.v.x,a.v.y,a.v.z)>2.6,{v}=body
  for(let j=0;j<JOINTS*3;j+=3){v[j]=a.v.x;v[j+1]=a.v.y;v[j+2]=a.v.z}
  reaction.begin(body,far?'flail':'buckle',dx,dz,side,r).reach(far?[FLAIL,FLAIL]:[CLUTCH,BRACE])
}
