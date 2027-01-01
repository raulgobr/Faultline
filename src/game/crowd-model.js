import {vec,quat,UP,MAT} from './common.js'
import {workstation} from './interior.js'
import {outfit} from './crowd-outfit.js'
import {PartPool,Frame,SKIN,HAIR,COAT,CLOTH,SHOE} from './crowd-rig.js'
import {stance,headTurn,turnChest,turnHead,leg,arm,hipJoint,knee,ankle,sole,shoulder,elbow,wrist} from './crowd-pose.js'
import {drawFallen} from './crowd-fallen.js'
import {LEAN,BONE} from './crowd-bones.js'
import {restHand} from './crowd-hands.js'
import * as weapon from './crowd-weapons.js'
import {equip,wearHat} from './crowd-gear.js'
import {UMBRELLA_PARTS,sheltered,umbrella} from './weather-people.js'
import {haul,haulParts,hauls} from './crowd-baggage.js'

export {FallPose,pedestrianHead} from './crowd-pose.js'
export const BLACK=0x202126
const body=new Frame(),chest=new Frame(),skull=new Frame(),seat=new Frame()
const unwind=quat(),offset=vec(),localA=vec(),localB=vec(),localC=vec(),spin=quat()

// Meshes for one level of detail. Limbs give the cap length per width.
const near={thigh:'thigh',shin:'shin',calf:'calf',boot:'boot',left:'handLeft',right:'handRight',head:'face',
  thighCap:.706,shinCap:.833,calfCap:.909}
const mid={thigh:'midLimb',shin:'midLimb',calf:'midLimb',boot:'midShoe',left:'midHand',right:'midHand',head:'midHead',
  thighCap:.706,shinCap:.706,calfCap:.706}

// A pose may serve until the joints are half a pixel from where they should
// be, and that takes longer the further away somebody is.
const PATIENCE=.0072,REST=.12

export class CrowdRig extends PartPool{
  constructor(){
    super()
    // Set while people are drawn as smooth bodies: joints become bones, and
    // only what people carry is still made of parts.
    this.bodies=null
  }
  limb(frame,a,b,width,cap,color,shape,param){
    if(this.bodies?.open&&shape==='farLimb'&&this.bodyPart)return this.bodies.straight(frame,this.bodyPart,a,b)
    return super.limb(frame,a,b,width,cap,color,shape,param)
  }
  // Clothes on the upper body. Every piece shares the frame of the chest.
  torso(frame,style,look,lod){
    const {bodies}=this
    if(bodies){
      bodies.trunkAt(frame)
      this.luggage(frame,style,look)
      if(bodies.plain&&bodies.fine&&!look.civilian)equip(this,frame,style,look)
      return null
    }
    // A safety vest or body armour covers the trunk and leaves the sleeves.
    const color=look.vest||style.coat,width=style.width/.4,deep=.25*look.waist
    this.bodyPart='torso'
    const coat=this.put(frame,0,.21,0,.4*width,.6,deep,color,lod===0?look.torso:lod===1?'midTorso':'farTorso',COAT)
    if(lod===2)return coat
    const detailed=lod===0
    if(look.shirt){
      this.put(frame,0,.41,.1*look.waist,.1,.22,.05,look.shirt,'shirt',CLOTH)
      if(look.tie&&detailed)this.put(frame,0,.41,.1*look.waist,.036,.2,.05,look.tie,'tie',CLOTH)
    }
    if(look.civilian){
      this.luggage(frame,style,look)
      if(look.vest){
        const loose=detailed?1:1.1
        this.band(frame,.09,.338*width*loose,.249*look.waist*loose,.042,0xd6dadb)
        this.band(frame,.23,.351*width*loose,.262*look.waist*loose,.042,0xd6dadb,.006)
      }
    }else this.gear(frame,width,look,detailed)
    return coat
  }
  luggage(frame,style,look){
    if(!style.bag||look.carries||!look.civilian)return
    // A smooth body wears the straps as a part of its clothes, and its back
    // lies further in front.
    const width=style.width/.4,bare=this.bodies
    look.satchel?this.put(frame,.21*width,-.03,-.02,.1,.22,.28*look.waist,style.bag,bare?'satchelBare':'satchel',CLOTH):
      this.put(frame,0,.27,-.18*look.waist+(bare?.03:0),.29*width,.4,.17*look.waist,style.bag,bare?'packBare':'pack',CLOTH)
  }
  // Belts and reflective tape. The sizes are the girth of the cloth at that
  // height plus the 3.5% by which a ring of twelve flat sides cuts inside it.
  band(frame,y,w,d,h,color,z=0){this.put(frame,0,y,z,w,h,d,color,'drum')}
  gear(frame,width,look,detailed){
    if(look.belt)this.band(frame,.03,.382*width,.302,.045,BLACK)
    if(look.stripes){
      this.band(frame,-.05,.396*width,.324,.045,look.stripes,.006)
      this.band(frame,.25,.363*width,.274,.045,look.stripes,.006)
    }
    if(look.tank)this.put(frame,0,.27,-.19,.16,.44,.16,look.tank,'drum',0,MAT.METAL)
    if(look.pack)this.put(frame,0,.27,-.19,.27,.36,.16,look.pack,detailed?'pack':'trim',CLOTH)
    if(!detailed)return
    if(look.badge)this.put(frame,.075,.37,.142,.045,.055,.014,look.badge,'box',0,MAT.METAL)
    if(look.pouches)for(let k=-1;k<=1;k++)this.put(frame,k*.092,.16,.142,.078,.105,.05,0x5d6040,'trim',CLOTH)
  }
  // Skin, hair, eyes and headwear on the rigid frame of the skull.
  head(frame,style,look,lod){
    const {bodies}=this
    if(bodies){
      bodies.skullAt(frame)
      if(look.hat&&bodies.plain&&bodies.fine)wearHat(this,frame,look)
      return
    }
    this.bodyPart='head'
    this.put(frame,0,0,0,.168,.262,.21,style.skin,lod===0?'face':lod===1?'midHead':'farHead',SKIN)
    const hat=look.hat==='cap'?'cap':look.hat?'helmet':null
    if(look.hair&&hat!=='helmet')
      this.put(frame,0,0,0,.168,.262,.21,style.hair,lod===0?look.hair:lod===1?look.farHair:'farHair',HAIR)
    if(hat)hat==='cap'?this.put(frame,0,.085,.03,.2,.115,.3,look.hatColor,'cap',CLOTH):
      this.put(frame,0,.09,0,.24,.13,.31,look.hatColor,'helmet',0)
    if(lod)return
    this.put(frame,0,0,0,.168,.262,.21,0xb9b1a8,'whites',SKIN)
    this.put(frame,0,0,0,.168,.262,.21,0x2b211f,'features',SKIN)
  }
  foot(frame,color,lod,pitch,side,turn=.11*side){
    // The sole turns with the shin's heading, or stays where it was put down.
    const m=this.bodies?this.bodies.foot(side):
      this.take(lod?'midShoe':'boot',color,.1*frame.size,.12*frame.size,.27*frame.size,SHOE,MAT.PERSON)
    const p=pitch*.5,p2=p*p,s=p*(1-p2*.16667+p2*p2*.0083),c=1-p2*.5+p2*p2*.0417,t=turn*.5*(1+turn*turn*.0833)
    const {x:qx,y:qy,z:qz,w:qw}=frame.q,n=1/Math.sqrt((1+t*t)*(s*s+c*c))
    const x=s*n,y=t*c*n,z=-t*s*n,w=c*n
    m.q.set(qw*x+qx*w+qy*z-qz*y,qw*y-qx*z+qy*w+qz*x,qw*z+qx*y-qy*x+qz*w,qw*w-qx*x-qy*y-qz*z)
    const sin=2*s*c,cos=1-2*s*s,along=.028*sin*-1+.054*cos,down=-.028*cos-.054*sin
    frame.at(m.p,ankle.x+2*t*along,ankle.y+down,ankle.z+along)
    return m
  }
  // Two links and a foot. A skirt or long coat hangs from the thigh.
  legs(frame,style,look,s,lod){
    if(this.bodies)return this.bodies.leg(frame,hipJoint,knee,ankle,s)
    const mesh=lod?mid:near,{pants}=style
    const skirt=look.drape==='skirt'?look.skirt:look.drape?style.coat:0
    const bare=look.bareShins&&!!look.drape,short=look.bareShins&&!bare&&!lod
    this.limb(frame,hipJoint,knee,(short?.15:.166)*look.limbs,mesh.thighCap,bare||short?style.skin:pants,mesh.thigh,bare||short?SKIN:CLOTH)
    if(short)this.cuff(frame,hipJoint,knee,.08,.78,.168*look.limbs,pants)
    const shin=look.bareShins?this.limb(frame,knee,ankle,.112*look.limbs,mesh.calfCap,style.skin,mesh.calf,SKIN):
      this.limb(frame,knee,ankle,.118*look.limbs,mesh.shinCap,pants,mesh.shin,CLOTH)
    if(skirt){
      localA.set(hipJoint.x*.2,hipJoint.y,hipJoint.z*.5)
      localB.set(hipJoint.x*.2+(knee.x-hipJoint.x)*.4,hipJoint.y+(knee.y-hipJoint.y)*.9,localA.z+(knee.z-hipJoint.z)*.82)
      // Coat tails start inside the jacket, a skirt closes over the blouse.
      const fit=look.drape==='skirt'?1:.96,m=this.limb(frame,localA,localB,.42*fit,0,skirt,'drape',CLOTH)
      m.s.y=.6*frame.size;m.s.z=.32*fit*frame.size
      const k=.01*frame.size
      m.p.x-=frame.ux*k;m.p.y-=frame.uy*k;m.p.z-=frame.uz*k
    }
    return shin
  }
  arms(frame,style,look,s,lod){
    if(this.bodies)return this.bodies.arm(frame,shoulder,elbow,wrist,s)
    const mesh=lod?mid:near,bare=look.civilian&&style.short,short=bare&&!lod
    this.limb(frame,shoulder,elbow,(short?.1:.112)*look.limbs,mesh.thighCap,short?style.skin:style.coat,mesh.thigh,short?SKIN:CLOTH)
    if(short)this.cuff(frame,shoulder,elbow,0,.6,.12*look.limbs,style.coat)
    const lower=bare?this.limb(frame,elbow,wrist,.08*look.limbs,mesh.calfCap,style.skin,mesh.calf,SKIN):
      this.limb(frame,elbow,wrist,.08*look.limbs,mesh.shinCap,style.coat,mesh.shin,CLOTH)
    return this.palm(frame,lower,s,look.civilian?style.skin:BLACK,look.civilian?SKIN:CLOTH,mesh)
  }
  // A short sleeve or the leg of shorts ends in an open hem above the joint.
  // A sleeve has to start at the shoulder itself to cover the arm inside it.
  cuff(frame,from,to,start,end,width,color){
    localA.lerpVectors(from,to,end)
    localB.lerpVectors(from,to,start)
    this.limb(frame,localB,localA,width,.8,color,'shin',CLOTH)
  }
  // The hand carries on along the forearm.
  palm(frame,lower,s,color,param,mesh){
    const x=wrist.x-elbow.x,y=wrist.y-elbow.y,z=wrist.z-elbow.z,k=.062/(Math.sqrt(x*x+y*y+z*z)||1)
    const n=frame.size,m=this.take(s===1?mesh.right:mesh.left,color,.072*n,.182*n,.1*n,param,MAT.PERSON)
    frame.at(m.p,wrist.x+x*k,wrist.y+y*k,wrist.z+z*k)
    m.q.copy(lower.q)
    return m
  }
  // A lit wand goes on from the fingers, see ramp-crew.js.
  wand(palm,size){
    const m=this.take('rod',0xff6a1e,.036*size,.4*size,.036*size,0,MAT.GLOW),grip=this.take('rod',0x15181e,.03*size,.14*size,.03*size,0,MAT.PLAIN)
    for(const [part,y] of [[m,-.33],[grip,-.08]]){
      body.at(part.p,wrist.x,wrist.y,wrist.z).add(offset.set(0,y*size,0).applyQuaternion(palm.q))
      part.q.copy(palm.q)
    }
  }
  // It lies in the palm with the screen towards the eyes, or on the ear.
  phone(palm,size){
    const m=this.take('trim',0x15181e,.072*size,.148*size,.012*size,0,MAT.PLAIN)
    body.at(m.p,wrist.x,wrist.y,wrist.z).add(offset.set(0,-.062*size,0).applyQuaternion(palm.q))
    offset.subVectors(skull.p,m.p)
    const d=offset.length()||1,flat=Math.sqrt(offset.x*offset.x+offset.z*offset.z)||1
    m.p.addScaledVector(offset,.03*size/d)
    m.q.copy(seat.heading(offset.x/flat,offset.z/flat,0,-Math.atan2(offset.y,flat)).q)
  }
  office(station,lod){
    seat.size=station.size
    seat.p.copy(station.p)
    seat.q.setFromAxisAngle(UP,station.yaw)
    seat.copyTurn(seat.q)
    this.bodyPart=null
    for(const item of workstation){
      const n=lod<2?item.parts.length:2
      for(let i=0;i<n;i++){
        const r=item.parts[i]
        this.put(seat,r[0],r[1],r[2],r[3],r[4],r[5],r[6],'box',0)
      }
    }
  }
  // For how many seconds a pose of this person may serve. Nobody waits who is
  // close, falls, gets up or works, and a body at rest waits anywhere, unless
  // somebody carries it.
  lasts(a,lod){
    if(a.ragdoll)return a.ragdoll.ground||a.ragdoll.sinking?.t<1||a.carried?0:REST
    if(!lod||a.role!=='civilian'||a.dead||a.airborne||a.recover>0)return 0
    return PATIENCE*Math.sqrt(Math.sqrt(a.figure?.gap||(lod===1?100:1600)))
  }
  waits(a,lod){return this.lasts(a,lod)>0&&this.bodies.serves(a)}
  draw(a,lod,pose=a,sample=null){
    const {bodies}=this,first=this.count,wait=bodies?this.lasts(a,lod):0
    if(bodies){
      if(wait&&bodies.again(a,pose.p))return this.carry(a,pose,lod)
      bodies.start(a)
    }
    if(a.dead||a.ragdoll){
      // A smooth body needs its knees and elbows at any distance.
      drawFallen(this,a,bodies?Math.min(lod,1):lod)
      if(bodies?.posed)weapon.dropped(this,a,outfit(a.style,a.occupation??a.role),bodies.joints[BONE.handR],lod)
      if(a.coverage<1)this.fade(a.coverage,first)
      if(bodies)this.close(a,first,0,a.p,wait)
      return
    }
    // Crew members keep their uniforms when their role changes on retreat.
    const {style}=a,{size}=style,look=outfit(style,a.occupation??a.role)
    const g=stance(a,pose,look,lod===2),{shift,start,weight}=g,armed=weapon.take(a,look)
    if(armed)weapon.shoulderIt(g)
    let {x:sin,z:cos}=pose.face
    if(a.bodyYaw){
      const s=Math.sin(a.bodyYaw),c=Math.cos(a.bodyYaw),x=sin*c+cos*s
      cos=cos*c-sin*s;sin=x
    }
    body.size=chest.size=skull.size=size
    body.heading(sin,cos,0,0)
    body.p.set(pose.p.x+shift*size*body.rx,pose.p.y,pose.p.z+shift*size*body.rz)
    if(start)unwind.copy(body.q).conjugate()
    turnChest(chest,sin,cos)
    body.at(chest.p,0,g.hip,0)
    if(start)chest.copyTurn(spin.copy(chest.q).slerp(start.coat,weight))
    if(sample)sample.coat?.copy(chest.q)
    if(armed)weapon.place(a,chest,pose.p)
    const trunk=this.count,fine=lod<2&&!bodies
    this.torso(chest,style,look,lod)
    if(sheltered(a))umbrella(this,chest,a)
    if(hauls(a))haul(this,a,pose,lod)
    if(fine)this.mark(a,chest,trunk)
    const top=this.count
    this.face(a,g,pose,look,bodies?0:lod,sin,cos,sample)
    if(fine)this.mark(a.p,skull,top)
    this.bodyPart='leg'
    for(let s=-1;s<2;s+=2){
      leg(s,pose,size,lod<2||!!bodies)
      if(start)start.blend(s<0?0:6,hipJoint,knee,ankle,weight,unwind,-shift)
      if(sample)sample.record(s,true,hipJoint,knee,ankle,body.q,body.p)
      if(sample?.pitch)sample.pitch[s<0?0:1]=sole.pitch
      if(lod===2&&!bodies)this.limb(body,hipJoint,ankle,.15,.7,look.bareShins?style.skin:style.pants,'farLimb',CLOTH)
      else{
        this.legs(body,style,look,s,lod)
        this.foot(body,style.shoe,lod,sole.pitch,s,sole.turn)
      }
    }
    this.bodyPart='arm'
    // Far away the arms of a walker are part of the coat.
    if(bodies||lod<2||g.run>.4||g.brace>.2||armed||g.jump||g.raised)for(let s=-1;s<2;s+=2){
      arm(s,a,pose.face,body.p,size,style.width)
      // An injured arm lets go of the weapon, unless there is one to fire.
      const holds=armed&&(s<0||a.aiming||!g.guard)
      if(holds)weapon.reach(s,body,size)
      if(start)start.blend(s<0?3:9,shoulder,elbow,wrist,weight,unwind,-shift)
      if(sample)sample.record(s,false,shoulder,elbow,wrist,body.q,body.p)
      if(lod===2&&!bodies)this.limb(body,shoulder,wrist,.1,.7,style.coat,'farLimb',CLOTH)
      else{
        const palm=this.arms(body,style,look,s,lod)
        if(holds)weapon.grasp(palm,s,body,!bodies)
        else if(bodies&&lod<2)restHand(palm,s,body,g)
        if(g.phone&&s===g.hand&&lod<2)this.phone(palm,size)
        if(a.wands&&a.act)this.wand(palm,size)
      }
    }
    this.bodyPart=null
    if(armed)weapon.show(this,lod)
    if(a.coverage<1)this.fade(a.coverage,first)
    if(bodies){
      bodies.heading=body.q
      this.close(a,first,LEAN,pose.p,wait,lod)
    }
  }
  // The parts drawn since `first` show only this share of their pixels.
  fade(share,first){
    for(let i=first;i<this.count;i++)this.list[i].coverage=share
  }
  // Ends a smooth body. What it carries moves along with its trunk.
  close(a,first,lean,p,wait,lod=0){
    const {bodies}=this,{style}=a,look=outfit(style,a.occupation??a.role),things=this.count-first
    bodies.finish(a,style,look,lean)
    if(things)this.mark(a,bodies.trunk,first,bodies.at)
    // Only a bag and an umbrella are drawn again without the pose, not a hat or
    // a telephone.
    if(wait&&a.figure&&bodies.posed&&things===(style.bag&&!look.carries&&look.civilian?1:0)+(sheltered(a)?UMBRELLA_PARTS:0)+haulParts(a,lod))bodies.keep(a,p,wait)
  }
  // Bag, umbrella and luggage of somebody whose pose serves once more.
  carry(a,pose,lod){
    const {style}=a,{trunk}=this.bodies,first=this.count
    if(!style.bag&&!sheltered(a)&&!hauls(a))return
    chest.size=style.size
    chest.copyTurn(trunk.q)
    chest.p.copy(trunk.p)
    this.luggage(chest,style,outfit(style,a.occupation??a.role))
    if(sheltered(a))umbrella(this,chest,a)
    if(hauls(a))haul(this,a,pose,lod)
    if(this.count>first)this.mark(a,trunk,first,a.figure.row)
    if(a.coverage<1)this.fade(a.coverage,first)
  }
  face(a,g,pose,look,lod,sin,cos,sample){
    if(lod===2)skull.copyTurn(body.q)
    else{
      headTurn(a,look)
      g.cant+=weapon.cheek()
      turnHead(skull,sin,cos)
    }
    body.at(skull.p,g.headX,g.headY,g.headZ)
    if(g.start){
      const {start,weight}=g
      skull.p.lerp(offset.subVectors(start.head.p,start.root).add(pose.p),weight)
      skull.copyTurn(spin.copy(skull.q).slerp(start.gaze,weight))
    }
    if(sample){
      sample.head.p.copy(skull.p)
      sample.gaze.copy(skull.q)
    }
    this.head(skull,a.style,look,lod)
  }
  hose(person){
    const {unit,nozzle}=person,a=localA.copy(unit.p)
    a.y=.77
    this.bodyPart=null
    for(let i=1;i<=7;i++){
      const f=i/7,bend=Math.sin(Math.PI*f)
      const b=localB.lerpVectors(unit.p,nozzle,f)
      b.y=Math.max(.079,b.y-bend*2.7)
      b.x+=Math.sin(f*7)*.51
      b.z+=Math.cos(f*9)*.39
      if(i===7)b.copy(nozzle).addScaledVector(person.aim,-.15)
      this.segment(a,b,.068,0x923321)
      a.copy(b)
    }
  }
}
